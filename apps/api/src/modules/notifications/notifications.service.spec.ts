import { runAsTenant } from '@archivage/db';
import { NotificationsService, resolveNotifyText } from './notifications.service';

/** Exécute chaque méthode du service dans le contexte du tenant 1 (le service lit le contexte). */
function inTenant<T extends object>(svc: T, tenantId = 1): T {
  return new Proxy(svc, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      return typeof value === 'function'
        ? (...args: unknown[]) => runAsTenant(tenantId, () => value.apply(target, args))
        : value;
    },
  });
}

/**
 * Faux `appUserGroup.findMany` sensible à la forme de la requête : relecture des destinataires
 * (select `userGroupId`) ou résolution des adresses e-mail (select `user` seul).
 */
function actorsMock(
  rows: Array<{ id: number; email?: string | null; name?: string; locale?: string | null }>,
) {
  return jest.fn().mockImplementation(
    async (args: { select: Record<string, unknown>; where: { userGroupId: { in: number[] } } }) => {
      const wanted = new Set(args.where.userGroupId.in);
      const found = rows.filter((r) => wanted.has(r.id));
      return 'userGroupId' in args.select
        ? found.map((r) => ({ userGroupId: r.id, user: { locale: r.locale ?? null } }))
        : found.map((r) => ({
            user: {
              email: r.email ?? null,
              fullName: r.name ?? null,
              username: r.name ?? 'u',
              locale: r.locale ?? null,
            },
          }));
    },
  );
}

describe('NotificationsService', () => {
  let prisma: {
    notification: {
      count: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      createMany: jest.Mock;
      updateMany: jest.Mock;
    };
    appUserGroup: { findMany: jest.Mock };
    mail: { findFirst: jest.Mock };
  };
  let email: { enabled: boolean; send: jest.Mock };
  let service: NotificationsService;
  const now = new Date('2026-07-15T10:00:00.000Z');

  beforeEach(() => {
    prisma = {
      notification: {
        count: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        createMany: jest.fn(),
        updateMany: jest.fn(),
      },
      appUserGroup: { findMany: actorsMock([{ id: 5 }, { id: 8 }, { id: 7 }]) },
      // Détails du courrier joints à l'e-mail (§03.5).
      mail: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    // Canal e-mail désactivé par défaut : les cas nominaux testent l'in-app seul.
    email = { enabled: false, send: jest.fn().mockResolvedValue(true) };
    service = inTenant(new NotificationsService(prisma as never, email as never));
  });

  it('unreadCount ne compte que les non lues de l’acteur', async () => {
    prisma.notification.count.mockResolvedValue(3);
    await expect(service.unreadCount(7)).resolves.toBe(3);
    expect(prisma.notification.count).toHaveBeenCalledWith({
      where: { tenantId: 1, recipientUserGroupId: 7, isRead: false },
    });
  });

  it('createMany dédoublonne et n’appelle pas la base si la liste est vide', async () => {
    await expect(service.createMany([null, undefined], 'msg')).resolves.toEqual({ count: 0 });
    expect(prisma.notification.createMany).not.toHaveBeenCalled();
  });

  it('createMany crée une notification par destinataire distinct', async () => {
    prisma.notification.createMany.mockResolvedValue({ count: 2 });
    await service.createMany([5, 5, 8], 'msg', { type: 'mail', id: 42 });
    expect(prisma.notification.createMany).toHaveBeenCalledWith({
      data: [
        { recipientUserGroupId: 5, message: 'msg', targetType: 'mail', targetId: 42 },
        { recipientUserGroupId: 8, message: 'msg', targetType: 'mail', targetId: 42 },
      ],
    });
  });

  it('markRead ne marque que la notification du propriétaire', async () => {
    prisma.notification.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.markRead(99, 7, now)).resolves.toEqual({ updated: 1 });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { tenantId: 1, notificationId: 99, recipientUserGroupId: 7, isRead: false },
      data: { isRead: true, readAt: now },
    });
  });

  it('list renvoie total, non-lus et lignes paginées', async () => {
    prisma.notification.count.mockResolvedValueOnce(10).mockResolvedValueOnce(4);
    prisma.notification.findMany.mockResolvedValue([{ notificationId: 1 }]);
    const res = await service.list(7, { page: 1, pageSize: 20 });
    expect(res).toMatchObject({ total: 10, unread: 4, page: 1, pageSize: 20 });
    expect(res.rows).toHaveLength(1);
  });

  // §03.5 : double canal. L'in-app fait foi, l'e-mail est un doublon de confort qui ne doit ni
  // ralentir ni faire échouer l'action métier.
  describe('canal e-mail', () => {
    /** Laisse tourner la micro-tâche de `dispatchEmails`, volontairement non attendue. */
    const flush = () => new Promise((r) => setImmediate(r));

    it('ne résout aucune adresse quand le canal est désactivé (seule la langue est lue)', async () => {
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      await service.createMany([5], 'msg', { type: 'mail', id: 42 });
      await flush();
      // Une seule lecture : la langue des destinataires, pour écrire la notification in-app.
      expect(prisma.appUserGroup.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.appUserGroup.findMany.mock.calls[0][0].select).toEqual({
        userGroupId: true,
        user: { select: { locale: true } },
      });
      expect(prisma.mail.findFirst).not.toHaveBeenCalled();
      expect(email.send).not.toHaveBeenCalled();
    });

    it('dédoublonne par ADRESSE : une personne multi-groupes reçoit un seul e-mail', async () => {
      email.enabled = true;
      prisma.notification.createMany.mockResolvedValue({ count: 2 });
      // Même personne (awa) portant deux groupes d'acteurs.
      prisma.appUserGroup.findMany = actorsMock([
        { id: 5, email: 'awa@example.ci' },
        { id: 6, email: 'awa@example.ci' },
        { id: 8, email: 'bertin@example.ci' },
      ]);

      await service.createMany([5, 6, 8], 'msg', { type: 'mail', id: 42 });
      await flush();

      expect(email.send).toHaveBeenCalledTimes(2);
      expect(email.send.mock.calls.map((c) => c[0].to).sort()).toEqual([
        'awa@example.ci',
        'bertin@example.ci',
      ]);
    });

    it('joint le lien vers le courrier concerné', async () => {
      email.enabled = true;
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.appUserGroup.findMany = actorsMock([{ id: 5, email: 'awa@example.ci' }]);

      await service.createMany([5], 'msg', { type: 'mail', id: 42 });
      await flush();

      expect(email.send.mock.calls[0][0].link).toBe('/courriers/suivi/42');
    });

    it('joint le lien vers le document de l’éditeur', async () => {
      email.enabled = true;
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.appUserGroup.findMany = actorsMock([{ id: 5, email: 'awa@example.ci' }]);

      await service.createMany([5], 'msg', { type: 'document', id: 7 });
      await flush();

      expect(email.send.mock.calls[0][0].link).toBe('/editeur/7');
    });

    it('ignore les acteurs sans adresse e-mail', async () => {
      email.enabled = true;
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.appUserGroup.findMany = actorsMock([
        { id: 5, email: null },
        { id: 8, email: '   ' },
      ]);

      await service.createMany([5, 8], 'msg');
      await flush();

      expect(email.send).not.toHaveBeenCalled();
    });

    // Les détails du courrier ne sont qu'un enrichissement du gabarit : leur échec ne doit pas
    // priver le destinataire de l'e-mail lui-même.
    it('envoie quand même l’e-mail si les détails du courrier sont introuvables', async () => {
      email.enabled = true;
      prisma.notification.createMany.mockResolvedValue({ count: 1 });
      prisma.appUserGroup.findMany = actorsMock([{ id: 5, email: 'awa@example.ci' }]);
      prisma.mail.findFirst.mockRejectedValue(new Error('table injoignable'));

      await service.createMany([5], 'msg', { type: 'mail', id: 42 });
      await flush();

      expect(email.send).toHaveBeenCalledTimes(1);
      expect(email.send.mock.calls[0][0].details).toEqual([]);
    });

    // Le point le plus important : une messagerie en panne ne doit pas remonter jusqu'à l'appelant
    // métier (ni rejet, ni unhandledRejection).
    it('n’échoue pas quand la résolution des destinataires plante : repli sur le français', async () => {
      email.enabled = true;
      prisma.appUserGroup.findMany.mockRejectedValue(new Error('base injoignable'));

      await service.createMany([5], 'msg');
      expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
      await flush();
    });
  });
});

describe('resolveNotifyText', () => {
  const date = new Date('2026-12-09T14:30:00.000Z');

  it('chaîne simple : traduite si c’est une clé du dictionnaire, sinon inchangée', () => {
    expect(resolveNotifyText('en', 'Notification')).toBe('Notification');
    expect(resolveNotifyText('es', 'Notification')).toBe('Notificación');
    expect(resolveNotifyText('ar', 'Objet')).toBe('الموضوع');
    expect(resolveNotifyText('ar', 'Texte libre inconnu')).toBe('Texte libre inconnu');
    expect(resolveNotifyText('fr', 'Objet')).toBe('Objet');
  });

  it('valeur de détail : une chaîne n’est jamais traduite', () => {
    expect(resolveNotifyText('en', 'Objet', { translateString: false })).toBe('Objet');
  });

  it('descripteur { key, vars } : traduit et interpolé', () => {
    expect(resolveNotifyText('en', { key: "À l'attention de {name}", vars: { name: 'Awa' } })).toBe(
      'For the attention of Awa',
    );
    expect(resolveNotifyText('fr', { key: "À l'attention de {name}", vars: { name: 'Awa' } })).toBe(
      "À l'attention de Awa",
    );
    // Une clé inconnue retombe sur le français interpolé.
    expect(resolveNotifyText('ar', { key: 'Nouveau {n}', vars: { n: 2 } })).toBe('Nouveau 2');
  });

  it('variable descripteur : résolue dans la langue ; variable chaîne : jamais traduite', () => {
    const text = {
      key: 'Valeur {a} et {b}',
      vars: { a: { key: 'Objet' }, b: 'Objet' },
    };
    // Descripteur { key } traduit ; chaîne brute (donnée) laissée telle quelle.
    expect(resolveNotifyText('fr', text)).toBe('Valeur Objet et Objet');
    expect(resolveNotifyText('en', text)).toBe('Valeur Subject et Objet');
    expect(resolveNotifyText('en', { key: 'Fait le {d}', vars: { d: { date } } })).toBe(
      `Fait le ${date.toLocaleDateString('en-GB')}`,
    );
  });

  it('descripteur { date } : format de la langue ; fr identique à fr-FR', () => {
    expect(resolveNotifyText('fr', { date })).toBe(date.toLocaleDateString('fr-FR'));
    expect(resolveNotifyText('fr', { date, time: true })).toBe(date.toLocaleString('fr-FR'));
    expect(resolveNotifyText('en', { date })).toBe(date.toLocaleDateString('en-GB'));
    expect(resolveNotifyText('es', { date, time: true })).toBe(date.toLocaleString('es-ES'));
    expect(resolveNotifyText('ar', { date })).toBe(date.toLocaleDateString('ar-EG-u-nu-latn'));
  });
});

describe('NotificationsService : langue du destinataire', () => {
  const flush = () => new Promise((r) => setImmediate(r));
  let prisma: {
    notification: { create: jest.Mock; createMany: jest.Mock };
    appUserGroup: { findMany: jest.Mock };
    mail: { findFirst: jest.Mock };
  };
  let email: { enabled: boolean; send: jest.Mock };
  let service: NotificationsService;

  const mailRow = {
    title: 'Demande de subvention',
    nReference: 'REF-1',
    reference: null,
    date: new Date('2026-12-09T10:00:00.000Z'),
    dateButoire: new Date('2026-12-20T10:00:00.000Z'),
    description: null,
    externalEntity: { label: 'Mairie' },
    destinataireRole: null,
    destinataire: { user: { fullName: 'Awa Diallo', username: 'awa' } },
  };

  /** Réponse du mock selon la forme de la requête : relecture des destinataires ou adresses. */
  const actors = actorsMock;

  beforeEach(() => {
    prisma = {
      notification: {
        create: jest.fn().mockImplementation(async ({ data }) => ({ notificationId: 1, ...data })),
        createMany: jest.fn().mockResolvedValue({ count: 3 }),
      },
      appUserGroup: {
        findMany: actors([
          { id: 1, email: 'fr@x.ci', name: 'Fanta', locale: 'fr' },
          { id: 2, email: 'en@x.ci', name: 'Emma', locale: 'en' },
          { id: 3, email: 'ar@x.ci', name: 'Amal', locale: 'ar' },
        ]),
      },
      mail: { findFirst: jest.fn().mockResolvedValue(mailRow) },
    };
    email = { enabled: true, send: jest.fn().mockResolvedValue(true) };
    service = inTenant(new NotificationsService(prisma as never, email as never));
  });

  const sentTo = (addr: string) =>
    email.send.mock.calls.map((c) => c[0]).find((m: { to: string }) => m.to === addr);

  it('persiste chaque notification dans la langue de son destinataire', async () => {
    await service.createMany([1, 2, 3], 'Notification', { type: 'mail', id: 42 });
    await flush();
    const data = prisma.notification.createMany.mock.calls[0][0].data;
    expect(data.map((d: { message: string }) => d.message)).toEqual([
      'Notification',
      'Notification',
      'إشعار',
    ]);
  });

  it('descripteur avec variables : une phrase par langue', async () => {
    await service.createMany([1, 2, 3], { key: "À l'attention de {name}", vars: { name: 'X' } });
    const data = prisma.notification.createMany.mock.calls[0][0].data;
    expect(data.map((d: { message: string }) => d.message)).toEqual([
      "À l'attention de X",
      'For the attention of X',
      'إلى عناية X',
    ]);
  });

  it('create : message dans la langue du destinataire', async () => {
    await service.create({ recipientUserGroupId: 2, message: 'Objet' });
    expect(prisma.notification.create.mock.calls[0][0].data.message).toBe('Subject');
  });

  it('e-mails : locale, objet, titre, corps et libellés dans la langue de chacun', async () => {
    await service.createMany([1, 2, 3], 'Notification', { type: 'mail', id: 42 }, {
      emailBody: 'Objet',
      extraDetails: [
        { label: 'Échéance', value: { date: new Date('2026-12-25T10:00:00.000Z') }, strong: true },
        { label: 'Destinataire', value: 'Objet' },
      ],
    });
    await flush();
    expect(email.send).toHaveBeenCalledTimes(3);

    const fr = sentTo('fr@x.ci');
    expect(fr.locale).toBe('fr');
    expect(fr.title).toBe('Notification');
    expect(fr.subject).toBe('Notification — Demande de subvention');
    expect(fr.body).toBe('Objet');
    expect(fr.details[0]).toEqual({ label: 'Objet', value: 'Demande de subvention', strong: undefined });
    expect(fr.details[2].value).toBe(mailRow.date.toLocaleDateString('fr-FR'));

    const en = sentTo('en@x.ci');
    expect(en.locale).toBe('en');
    expect(en.body).toBe('Subject');
    expect(en.details.map((d: { label: string }) => d.label)).toEqual([
      'Subject',
      'Reference',
      'Mail date',
      'Correspondent',
      'Recipient',
      'Due date',
      'Due date', // ligne de l'appelant (échéance) après celles du courrier
      'Recipient',
    ]);
    expect(en.details[2].value).toBe(mailRow.date.toLocaleDateString('en-GB'));
    // Valeur chaîne de l'appelant : jamais traduite.
    expect(en.details.at(-1).value).toBe('Objet');
    // Valeurs du courrier (données) : jamais traduites.
    expect(en.details[0].value).toBe('Demande de subvention');

    const ar = sentTo('ar@x.ci');
    expect(ar.locale).toBe('ar');
    expect(ar.title).toBe('إشعار');
    expect(ar.subject).toBe('إشعار — Demande de subvention');
    expect(ar.details[0].label).toBe('الموضوع');
    expect(ar.details[4].label).toBe('المستلم');
  });

  it('langue inconnue ou absente : français', async () => {
    prisma.appUserGroup.findMany = actors([
      { id: 1, email: 'a@x.ci', name: 'A', locale: 'de' },
      { id: 2, email: 'b@x.ci', name: 'B', locale: null },
    ]);
    await service.createMany([1, 2], 'Objet');
    await flush();
    expect(prisma.notification.createMany.mock.calls[0][0].data.map((d: { message: string }) => d.message)).toEqual([
      'Objet',
      'Objet',
    ]);
    expect(sentTo('a@x.ci').locale).toBe('fr');
    expect(sentTo('b@x.ci').locale).toBe('fr');
  });

  it('relecture des destinataires en échec : repli sur le français, écriture comme avant', async () => {
    prisma.appUserGroup.findMany = jest.fn().mockRejectedValue(new Error('base injoignable'));
    await service.createMany([1, 2], 'Objet');
    expect(prisma.notification.createMany).toHaveBeenCalledTimes(1);
    const data = (prisma.notification.createMany as jest.Mock).mock.calls[0][0].data;
    expect(data.map((d: { recipientUserGroupId: number }) => d.recipientUserGroupId)).toEqual([1, 2]);
    expect(data.map((d: { message: string }) => d.message)).toEqual(['Objet', 'Objet']);
    await flush();
  });

  it('create : relecture en échec, écriture en français et aucune exception', async () => {
    prisma.appUserGroup.findMany = jest.fn().mockRejectedValue(new Error('x'));
    await expect(service.create({ recipientUserGroupId: 1, message: 'Objet' })).resolves.not.toBeNull();
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
    await flush();
  });
});
