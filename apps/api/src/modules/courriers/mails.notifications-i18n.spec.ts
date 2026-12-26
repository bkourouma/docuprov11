import { MailType } from '@archivage/types';
import type { Locale } from '../../i18n';
import type { AuthUser } from '../auth/auth.types';
import { MailInputationsService } from './mail-inputations.service';
import { MailsService } from './mails.service';
import { resolveNotifyText, type NotifyText } from '../notifications/notifications.service';
import { fakeSystemTypes } from './system-inputation-types.fake';

/**
 * Notifications du module courrier : chaque texte est résolu dans la langue du DESTINATAIRE.
 * Le français reste identique à l'ancien texte ; les autres langues ne laissent aucune variable
 * `{…}` non résolue.
 */

const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];
const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };

interface Opts {
  subject?: NotifyText;
  emailBody?: NotifyText;
  extraDetails?: { label: NotifyText; value: NotifyText; strong?: boolean }[];
}
type Call = [unknown, NotifyText, unknown, Opts | undefined];

/** Tout ce que le destinataire lira, résolu dans sa langue (valeurs de détail jamais traduites). */
function rendu(locale: Locale, call: Call) {
  const [, message, , opts] = call;
  return {
    message: resolveNotifyText(locale, message),
    subject: opts?.subject != null ? resolveNotifyText(locale, opts.subject) : undefined,
    emailBody: opts?.emailBody != null ? resolveNotifyText(locale, opts.emailBody) : undefined,
    details: (opts?.extraDetails ?? []).map((d) => [
      resolveNotifyText(locale, d.label),
      resolveNotifyText(locale, d.value, { translateString: false }),
    ]),
  };
}

function aucuneVariable(locale: Locale, call: Call) {
  expect(JSON.stringify(rendu(locale, call))).not.toMatch(/\{\w+\}/);
}

describe('notifications du courrier : texte par langue du destinataire', () => {
  let notifications: { create: jest.Mock; createMany: jest.Mock };
  let prisma: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  let service: MailsService;

  beforeEach(() => {
    prisma = {
      mail: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        updateManyAndReturn: jest.fn().mockResolvedValue([{ mailId: 1 }]),
        count: jest.fn().mockResolvedValue(1),
      },
      mailInputation: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      mailActionLog: { create: jest.fn().mockResolvedValue({}) },
      // Aucune identité : `actorName` retombe sur le repli « le service courrier ».
      appUserGroup: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(1),
      },
      role: { findFirst: jest.fn().mockResolvedValue({ organigrammeId: 2 }) },
      // Relectures des identifiants externes (R1) : présents dans le tenant courant.
      document: { count: jest.fn().mockResolvedValue(1) },
      mailScannedDocument: { count: jest.fn().mockResolvedValue(1) },
    };
    notifications = {
      create: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({ count: 0 }),
    };
    service = new MailsService(
      prisma as never,
      notifications as never,
      {} as never,
      undefined,
      fakeSystemTypes(),
      { canAccess: jest.fn().mockResolvedValue(true) } as never,
    );
  });

  describe('enregistrement d’un courrier arrivée (destinataire, puis copie)', () => {
    beforeEach(() => {
      const created = {
        mailId: 42,
        title: 'Demande de subvention',
        mailType: 0,
        status: 0,
        destinataireRoleId: 5,
        destinataireExpediteur: null,
        dateButoire: null,
      };
      const tx = {
        mail: { create: jest.fn().mockResolvedValue(created) },
        mailDocument: { create: jest.fn() },
        mailScannedDocument: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
        mailInputation: { createMany: jest.fn() },
      };
      prisma.$transaction = jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx));
    });

    it('rend le texte attendu dans les 4 langues', async () => {
      await service.createArrivee(
        {
          title: 'Demande de subvention',
          date: new Date(),
          destinataireRoleId: 5,
          nReference: 'ARR-1',
          enCopieUserGroupIds: [3],
        } as never,
        user,
      );
      const [enregistrement, copie] = notifications.createMany.mock.calls as Call[];

      expect(rendu('fr', enregistrement)).toMatchObject({
        message: 'Nouveau courrier enregistré : Demande de subvention',
        subject: 'Enregistrement de courrier',
      });
      expect(rendu('fr', copie)).toMatchObject({
        message: 'Courrier enregistré, vous êtes en copie : Demande de subvention',
        subject: 'Enregistrement en copie',
      });
      expect(rendu('en', enregistrement)).toMatchObject({
        message: 'New mail registered: Demande de subvention',
        subject: 'Mail registration',
      });
      expect(rendu('es', copie)).toMatchObject({
        message: 'Correspondencia registrada, usted está en copia: Demande de subvention',
        subject: 'Registro en copia',
      });
      expect(rendu('ar', enregistrement)).toMatchObject({
        message: 'تم تسجيل مراسلة جديدة: Demande de subvention',
        subject: 'تسجيل مراسلة',
      });
      for (const l of LOCALES) {
        aucuneVariable(l, enregistrement);
        aucuneVariable(l, copie);
      }
    });
  });

  describe('réponse envoyée (Départ lié à un courrier)', () => {
    it('rend le texte attendu dans les 4 langues, repli d’acteur traduit', async () => {
      const tx = {
        mail: {
          create: jest
            .fn()
            .mockResolvedValue({ mailId: 50, title: 'Réponse au courrier', nReference: 'DEP-1' }),
          update: jest.fn(),
        },
        mailDocument: { create: jest.fn(), upsert: jest.fn() },
        mailScannedDocument: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      };
      prisma.$transaction = jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx));
      prisma.mail.findUnique
        .mockResolvedValueOnce({ title: 'Demande initiale', nReference: 'ARR-1' }) // parent
        .mockResolvedValueOnce({
          destinataireExpediteur: 5,
          destinataireRoleId: null,
          inputations: [],
        }); // audience

      await service.createDepart(
        { title: 'Réponse au courrier', date: new Date(), nReference: 'DEP-1', parentMailId: 7 } as never,
        user,
      );
      const call = notifications.createMany.mock.calls[0] as Call;
      const date = ((call[3]!.extraDetails![3].value) as { date: Date }).date;

      expect(rendu('fr', call)).toEqual({
        message: 'Courrier traité et archivé — réponse envoyée : Demande initiale',
        subject: 'Courrier traité et archivé',
        emailBody:
          'Une réponse a été enregistrée pour ce courrier. Il est désormais traité définitivement et archivé.',
        details: [
          ['Réponse (Départ)', 'Réponse au courrier'],
          ['N° de la réponse', 'DEP-1'],
          ['Rédigée par', 'le service courrier'],
          ["Date d'archivage", date.toLocaleString('fr-FR')],
        ],
      });
      const en = rendu('en', call);
      expect(en.message).toBe('Mail processed and archived — reply sent: Demande initiale');
      expect(en.details[2]).toEqual(['Drafted by', 'the mail department']);
      expect(en.details[3][1]).toBe(date.toLocaleString('en-GB'));
      const es = rendu('es', call);
      expect(es.details[2]).toEqual(['Redactada por', 'el servicio de correspondencia']);
      const ar = rendu('ar', call);
      expect(ar.subject).toBe('تمت معالجة المراسلة وأرشفتها');
      expect(ar.details[2]).toEqual(['حُرّر بواسطة', 'قسم المراسلات']);
      for (const l of LOCALES) aucuneVariable(l, call);
    });
  });

  describe('validation Direction', () => {
    it('rend le texte attendu dans les 4 langues, validateur de repli traduit', async () => {
      prisma.mail.findMany.mockResolvedValue([
        { mailId: 1, title: 'Objet', destinataireExpediteur: 5, destinataireRoleId: null, inputations: [] },
      ]);
      await service.validationDirection([1], user);
      const call = notifications.createMany.mock.calls[0] as Call;
      const date = ((call[3]!.extraDetails![1].value) as { date: Date }).date;

      expect(rendu('fr', call)).toEqual({
        message: 'Validation Direction : Objet',
        subject: 'Validation Direction',
        emailBody:
          'Le courrier auquel vous êtes associé en tant que destinataire principal a été validé par la Direction.',
        details: [
          ['Validé par', 'le service courrier'],
          ['Date de validation', date.toLocaleString('fr-FR')],
        ],
      });
      expect(rendu('en', call)).toMatchObject({
        message: 'Management validation: Objet',
        emailBody:
          'The mail you are associated with as main recipient has been validated by Management.',
        details: [
          ['Validated by', 'the mail department'],
          ['Validation date', date.toLocaleString('en-GB')],
        ],
      });
      expect(rendu('es', call).message).toBe('Validación de la Dirección: Objet');
      expect(rendu('ar', call)).toMatchObject({
        message: 'مصادقة المديرية: Objet',
        emailBody: 'تمت مصادقة المديرية على المراسلة المرتبطة بكم بصفتكم المستلم الرئيسي.',
      });
      for (const l of LOCALES) aucuneVariable(l, call);
    });
  });

  describe('décharge', () => {
    it('décharge reçue (courrier parent) : 4 langues', async () => {
      const tx = {
        mailDocument: { upsert: jest.fn().mockResolvedValue({}) },
        mail: {
          update: jest.fn().mockResolvedValue({
            mailId: 50,
            title: 'Réponse au courrier',
            mailParent: 7,
            destinataireExpediteur: 3,
            destinataireRoleId: null,
          }),
        },
        mailScannedDocument: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      };
      prisma.$transaction = jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx));
      prisma.mail.findFirst.mockResolvedValue({
        title: 'Réponse au courrier',
        mailType: MailType.Depart,
        destinataireExpediteur: 3,
        destinataireRoleId: null,
      });
      prisma.mail.findUnique
        .mockResolvedValueOnce({ title: 'Demande initiale' })
        .mockResolvedValueOnce({ destinataireExpediteur: 5, destinataireRoleId: null, inputations: [] });

      await service.integrateDecharge(50, { documentId: 12 }, user);
      const calls = notifications.createMany.mock.calls as Call[];
      const direct = calls.find((c) => (c[3]?.subject as string) === 'Décharge intégrée')!;
      const parent = calls.find((c) => (c[3]?.subject as string) === 'Décharge reçue')!;
      const date = ((parent[3]!.extraDetails![2].value) as { date: Date }).date;

      expect(rendu('fr', direct).message).toBe('Décharge intégrée : Réponse au courrier');
      expect(rendu('fr', parent)).toEqual({
        message: 'Décharge reçue — échange clos : Demande initiale',
        subject: 'Décharge reçue',
        emailBody:
          'La preuve de remise de la réponse a été intégrée : cet échange est désormais clos.',
        details: [
          ['Réponse (Départ)', 'Réponse au courrier'],
          ['Décharge intégrée par', 'le service courrier'],
          ["Date d'intégration", date.toLocaleString('fr-FR')],
        ],
      });
      expect(rendu('en', parent).message).toBe('Receipt received — exchange closed: Demande initiale');
      expect(rendu('es', parent).details[1]).toEqual([
        'Acuse de recibo integrado por',
        'el servicio de correspondencia',
      ]);
      expect(rendu('ar', parent).subject).toBe('ورد وصل الاستلام');
      for (const l of LOCALES) {
        aucuneVariable(l, direct);
        aucuneVariable(l, parent);
      }
    });
  });

  describe('imputations', () => {
    let inputations: MailInputationsService;
    const now = new Date('2026-12-09T10:00:00.000Z');

    beforeEach(() => {
      const ip = {
        mailInputation: {
          findMany: jest.fn().mockResolvedValue([
            { createdBy: 5, type: { label: 'Pour attribution' } },
          ]),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        mail: { findFirst: jest.fn().mockResolvedValue({ title: 'Demande de subvention' }) },
        appUserGroup: { findUnique: jest.fn().mockResolvedValue(null) },
      };
      inputations = new MailInputationsService(
        ip as never,
        notifications as never,
        {} as never,
        fakeSystemTypes(),
      );
    });

    it('imputation traitée : 4 langues, repli « Acteur {id} » traduit', async () => {
      await inputations.markRecipientTreated(1, 9, now);
      const call = notifications.createMany.mock.calls[0] as Call;

      expect(rendu('fr', call)).toEqual({
        message: 'Imputation traitée par Acteur 9 : Demande de subvention',
        subject: 'Imputation traitée',
        emailBody: undefined,
        details: [
          ["Type d'imputation", 'Pour attribution'],
          ['Traitée par', 'Acteur 9'],
          ['Date de traitement', now.toLocaleString('fr-FR')],
        ],
      });
      expect(rendu('en', call)).toMatchObject({
        message: 'Assignment processed by Actor 9: Demande de subvention',
        details: [
          ['Assignment type', 'Pour attribution'],
          ['Processed by', 'Actor 9'],
          ['Processing date', now.toLocaleString('en-GB')],
        ],
      });
      expect(rendu('es', call).message).toBe('Asignación tramitada por Actor 9: Demande de subvention');
      expect(rendu('ar', call).message).toBe(
        'تمت معالجة الإسناد من قِبل «الفاعل 9» بخصوص: «Demande de subvention»',
      );
      for (const l of LOCALES) aucuneVariable(l, call);
    });

    it('nom d’utilisateur : donnée brute, jamais traduite', async () => {
      const ip = {
        mailInputation: {
          findMany: jest.fn().mockResolvedValue([{ createdBy: 5, type: null }]),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        mail: { findFirst: jest.fn().mockResolvedValue({ title: 'Objet' }) },
        // « Objet » est aussi une clé du dictionnaire : le nom doit rester tel quel.
        appUserGroup: { findUnique: jest.fn().mockResolvedValue({ user: { fullName: 'Objet' } }) },
      };
      await new MailInputationsService(ip as never, notifications as never, {} as never, fakeSystemTypes())
        .markRecipientTreated(1, 9, now);
      const call = notifications.createMany.mock.calls[0] as Call;
      expect(rendu('en', call).message).toBe('Assignment processed by Objet: Objet');
      expect(rendu('en', call).details).toContainEqual(['Processed by', 'Objet']);
    });

    it('imputation d’un courrier : échéance et message dans la langue du destinataire', async () => {
      const deadline = new Date('2026-12-20T09:30:00.000Z');
      const ip = {
        mailInputation: { create: jest.fn().mockResolvedValue({}) },
        mail: { findFirst: jest.fn().mockResolvedValue({ title: 'Demande de subvention' }) },
        mailInputationType: { findFirst: jest.fn().mockResolvedValue({ label: 'Pour attribution' }) },
        appUserGroup: {
          findFirst: jest.fn().mockResolvedValue({ userGroupId: 7 }),
          findUnique: jest.fn().mockResolvedValue({ user: { fullName: 'Awa Ouattara' } }),
        },
      };
      const svc = new MailInputationsService(ip as never, notifications as never, {
        autoValiderOnImputation: jest.fn().mockResolvedValue(false),
      } as never, fakeSystemTypes());
      await svc.create({ mailId: 1, userGroupId: 7, mailInputationTypeId: 10, deadline }, user);
      const arg = notifications.create.mock.calls[0][0] as {
        message: NotifyText;
        subject: NotifyText;
        extraDetails: Opts['extraDetails'];
      };
      const asCall: Call = [7, arg.message, null, arg];

      expect(rendu('fr', asCall)).toMatchObject({
        message: 'Courrier imputé : Demande de subvention',
        subject: 'Courrier imputé',
        details: [
          ["Type d'imputation", 'Pour attribution'],
          ['Imputé par', 'Awa Ouattara'],
          ['Échéance', deadline.toLocaleString('fr-FR')],
        ],
      });
      expect(rendu('es', asCall).message).toBe('Correspondencia asignada: Demande de subvention');
      expect(rendu('ar', asCall).details[2][1]).toBe(deadline.toLocaleString('ar-EG-u-nu-latn'));
      for (const l of LOCALES) aucuneVariable(l, asCall);
    });
  });
});
