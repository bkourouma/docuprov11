import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TenantContextMissingError, currentTenantId, runAsTenant } from '@archivage/db';
import { MailType } from '@archivage/types';
import { MailsService } from './mails.service';
import type { AuthUser } from '../auth/auth.types';
import { fakeSystemTypes } from './system-inputation-types.fake';

// `@archivage/mailer` n'est pas compilé ici : le service de notifications est remplacé par un double.
jest.mock('../notifications/notifications.service', () => ({ NotificationsService: class {} }));

const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };

type Mock = jest.Mock;

/** Isolation des tenants : création, décharge, numérotation. */
describe('MailsService : isolation des tenants', () => {
  let seen: Array<number | undefined>;
  let locks: Array<{ strings: readonly string[]; values: unknown[] }>;
  let counts: Record<string, Mock>;
  let tx: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  let prisma: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  let notifications: { create: Mock; createMany: Mock };
  let scanned: { discardPromoted: jest.Mock; emitDocumentDeposited: jest.Mock; promoteToDocument: Mock };
  let canAccess: jest.Mock;
  let service: MailsService;

  /** Mock qui consigne le tenant courant au moment de l'exécution. */
  const spy = <T>(value: T): Mock =>
    jest.fn(async () => {
      seen.push(currentTenantId());
      return value;
    });

  const created = {
    mailId: 42,
    title: 'Courrier',
    mailType: 0,
    status: 0,
    destinataireRoleId: 5,
    destinataireExpediteur: null,
    dateButoire: null,
    mailParent: null,
  };

  beforeEach(() => {
    seen = [];
    locks = [];
    counts = {};
    for (const m of [
      'mailNature',
      'mailConfidentialite',
      'externalEntity',
      'mailObjet',
      'mailDepartType',
      'document',
      'mailScannedDocument',
      'mail',
      'appUserGroup',
    ]) {
      counts[m] = spy(1);
    }
    tx = {
      mail: {
        create: spy(created),
        findMany: spy([{ nReference: 'ARR-0007' }]),
        update: spy({ ...created, mailParent: 3 }),
      },
      mailDocument: { create: spy({}), upsert: spy({}) },
      mailScannedDocument: { updateMany: spy({ count: 1 }) },
      mailInputation: { createMany: spy({ count: 0 }) },
      $executeRaw: jest.fn(async (strings: readonly string[], ...values: unknown[]) => {
        seen.push(currentTenantId());
        locks.push({ strings, values });
        return 1;
      }),
    };
    prisma = {
      mail: {
        count: counts.mail,
        findFirst: spy({ title: 'Courrier', mailType: MailType.Depart }),
        findUnique: spy(null),
        findMany: spy([]),
        update: spy(created),
        updateManyAndReturn: spy([{ mailId: 42 }]),
      },
      mailInputation: { updateMany: spy({ count: 0 }) },
      mailNature: { count: counts.mailNature },
      mailConfidentialite: { count: counts.mailConfidentialite },
      externalEntity: { count: counts.externalEntity },
      mailObjet: { count: counts.mailObjet },
      mailDepartType: { count: counts.mailDepartType },
      document: { count: counts.document },
      mailScannedDocument: { count: counts.mailScannedDocument },
      appUserGroup: {
        count: counts.appUserGroup,
        findMany: spy([]),
        findUnique: spy(null),
      },
      role: { findFirst: spy({ organigrammeId: 2 }) },
      mailActionLog: { create: spy({}) },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    notifications = {
      create: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    };
    scanned = { discardPromoted: jest.fn(), emitDocumentDeposited: jest.fn(), promoteToDocument: jest.fn().mockResolvedValue(7) };
    canAccess = jest.fn().mockResolvedValue(true);
    service = new MailsService(
      prisma as never,
      notifications as never,
      scanned as never,
      undefined,
      fakeSystemTypes(),
      { canAccess } as never,
    );
  });

  const arrivee = {
    title: 'Courrier',
    date: new Date(),
    destinataireRoleId: 5,
    nReference: 'ARR-1',
  };
  const depart = { title: 'Réponse', date: new Date(), nReference: 'DEP-1' };

  describe('document désigné par l’appelant : droit d’ouverture requis', () => {
    const entrees: Array<[string, (extra: Record<string, unknown>) => Promise<unknown>]> = [
      ['arrivée', (extra) => service.createArrivee({ ...arrivee, ...extra } as never, user)],
      ['départ', (extra) => service.createDepart({ ...depart, ...extra } as never, user)],
      ['décharge', (extra) => service.integrateDecharge(5, extra as never, user)],
    ];

    it.each(entrees)('%s : permis => le document est rattaché', async (_nom, appel) => {
      await runAsTenant(1, () => appel({ documentId: 15 }));
      expect(canAccess).toHaveBeenCalledWith(15, user);
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it.each(entrees)('%s : refusé => 404 « Document introuvable », aucune écriture', async (_nom, appel) => {
      canAccess.mockResolvedValue(false);
      await expect(runAsTenant(1, () => appel({ documentId: 15 }))).rejects.toThrow(
        new NotFoundException('Document introuvable'),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(scanned.promoteToDocument).not.toHaveBeenCalled();
      expect(notifications.createMany).not.toHaveBeenCalled();
    });

    it.each(entrees)('%s : un scan déposé, promu par le serveur, n’est pas soumis à ce contrôle', async (_nom, appel) => {
      canAccess.mockResolvedValue(false);
      await runAsTenant(1, () => appel({ scannedDocumentId: 16 }));
      expect(canAccess).not.toHaveBeenCalled();
      expect(scanned.promoteToDocument).toHaveBeenCalled();
    });
  });

  describe('identifiants externes relus dans le tenant courant', () => {
    const cas: Array<[string, string, Record<string, unknown>]> = [
      ['mailNature', 'mailNatureId', { mailNatureId: 11 }],
      ['mailConfidentialite', 'confidentialiteId', { confidentialiteId: 12 }],
      ['externalEntity', 'externalEntityId', { externalEntityId: 13 }],
      ['mailObjet', 'mailObjetId', { mailObjetId: 14 }],
      ['document', 'documentId', { documentId: 15 }],
      ['mailScannedDocument', 'scannedDocumentId', { scannedDocumentId: 16 }],
      ['appUserGroup', 'enCopieUserGroupIds', { enCopieUserGroupIds: [17] }],
    ];

    it.each(cas)(
      'arrivée : %s hors tenant (%s) => introuvable, aucune écriture',
      async (model, _champ, extra) => {
        counts[model].mockResolvedValue(0);
        await expect(
          runAsTenant(1, () => service.createArrivee({ ...arrivee, ...extra } as never, user)),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(scanned.promoteToDocument).not.toHaveBeenCalled();
        expect(notifications.createMany).not.toHaveBeenCalled();
      },
    );

    it('même réponse pour un identifiant d’un autre tenant et pour un identifiant inexistant', async () => {
      // Dans les deux cas la relecture bornée au tenant ne renvoie rien : le résultat est identique.
      counts.externalEntity.mockResolvedValue(0);
      const appel = () =>
        runAsTenant(1, () =>
          service.createArrivee({ ...arrivee, externalEntityId: 13 } as never, user),
        );
      await expect(appel()).rejects.toThrow(new BadRequestException('Correspondant introuvable'));
      await expect(appel()).rejects.toThrow(new BadRequestException('Correspondant introuvable'));
    });

    it('arrivée : un acteur en copie d’un autre tenant fait échouer l’enregistrement', async () => {
      counts.appUserGroup.mockResolvedValue(1); // 1 trouvé sur 2 demandés
      await expect(
        runAsTenant(1, () =>
          service.createArrivee({ ...arrivee, enCopieUserGroupIds: [17, 18] } as never, user),
        ),
      ).rejects.toThrow('Acteur introuvable');
      expect(notifications.createMany).not.toHaveBeenCalled();
    });

    it('arrivée : un rôle destinataire absent du tenant donne le 400 existant', async () => {
      prisma.role.findFirst.mockResolvedValue(null);
      await expect(
        runAsTenant(1, () => service.createArrivee(arrivee as never, user)),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    const casDepart: Array<[string, Record<string, unknown>]> = [
      ['mailDepartType', { mailDepartTypeId: 21 }],
      ['mailConfidentialite', { confidentialiteId: 22 }],
      ['externalEntity', { externalEntityId: 23 }],
      ['document', { documentId: 24 }],
      ['mailScannedDocument', { scannedDocumentId: 25 }],
      ['mail', { parentMailId: 26 }],
      ['appUserGroup', { destinataireUserGroupId: 27 }],
    ];

    it.each(casDepart)(
      'départ : %s hors tenant => introuvable, aucune écriture',
      async (model, extra) => {
        counts[model].mockResolvedValue(0);
        await expect(
          runAsTenant(1, () => service.createDepart({ ...depart, ...extra } as never, user)),
        ).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(scanned.promoteToDocument).not.toHaveBeenCalled();
        expect(notifications.createMany).not.toHaveBeenCalled();
      },
    );

    it('décharge : un document hors tenant => introuvable, aucune écriture', async () => {
      counts.document.mockResolvedValue(0);
      await expect(
        runAsTenant(1, () => service.integrateDecharge(5, { documentId: 99 }, user)),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('décharge : un scan hors tenant => introuvable, pas de promotion', async () => {
      counts.mailScannedDocument.mockResolvedValue(0);
      await expect(
        runAsTenant(1, () => service.integrateDecharge(5, { scannedDocumentId: 99 }, user)),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(scanned.promoteToDocument).not.toHaveBeenCalled();
    });
  });

  describe('numérotation : verrou propre au tenant', () => {
    const cle = (l: { values: unknown[] }) => l.values.join('|');

    it('arrivée : la clé de verrou inclut le tenant', async () => {
      const { nReference: _omis, ...sansNumero } = arrivee;
      await runAsTenant(1, () => service.createArrivee(sansNumero as never, user));
      await runAsTenant(2, () => service.createArrivee(sansNumero as never, user));
      expect(locks).toHaveLength(2);
      expect(locks[0].strings.join('?')).toContain('pg_advisory_xact_lock');
      expect(cle(locks[0])).toMatch(/:1$/);
      expect(cle(locks[1])).toMatch(/:2$/);
      expect(cle(locks[0])).not.toBe(cle(locks[1]));
    });

    it('départ : la clé de verrou inclut le tenant et le type', async () => {
      const { nReference: _omis, ...sansNumero } = depart;
      await runAsTenant(1, () =>
        service.createDepart({ ...sansNumero, mailDepartTypeId: 4 } as never, user),
      );
      await runAsTenant(2, () =>
        service.createDepart({ ...sansNumero, mailDepartTypeId: 4 } as never, user),
      );
      await runAsTenant(1, () =>
        service.createDepart({ ...sansNumero, mailDepartTypeId: 5 } as never, user),
      );
      expect(new Set(locks.map(cle)).size).toBe(3);
      expect(cle(locks[0])).toMatch(/:1:4$/);
      expect(cle(locks[1])).toMatch(/:2:4$/);
    });

    it('sans contexte tenant, la numérotation est refusée', async () => {
      const { nReference: _omis, ...sansNumero } = arrivee;
      await expect(service.createArrivee(sansNumero as never, user)).rejects.toBeInstanceOf(
        TenantContextMissingError,
      );
    });
  });

  describe('deux tenants : aucune requête hors du tenant courant', () => {
    it.each([1, 2])('création arrivée et départ dans le tenant %i', async (tenantId) => {
      await runAsTenant(tenantId, async () => {
        await service.createArrivee(
          {
            ...arrivee,
            mailNatureId: 1,
            externalEntityId: 2,
            documentId: 3,
            enCopieUserGroupIds: [4],
          } as never,
          user,
        );
        await service.createDepart({ ...depart, parentMailId: 3, documentId: 3 } as never, user);
        await service.valider(42, user);
        await service.validationDirection([42], user);
      });
      expect(seen.length).toBeGreaterThan(0);
      expect(new Set(seen)).toEqual(new Set([tenantId]));
    });
  });
});
