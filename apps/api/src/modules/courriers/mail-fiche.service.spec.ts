import { NotFoundException } from '@nestjs/common';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MailActionCode, MailStatus, MailType } from '@archivage/types';
import { runWithLocale } from '../../i18n';
import { MailFicheService } from './mail-fiche.service';

const mailsService = { mailScope: async () => 'all' };
const admin = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 1 };

const actor = (fullName: string | null, username = 'u') => ({ user: { fullName, username } });

describe('MailFicheService — données de la Fiche d’Imputation (§09)', () => {
  let prisma: { mail: { findFirst: jest.Mock } };
  let service: MailFicheService;

  beforeEach(() => {
    prisma = { mail: { findFirst: jest.fn() } };
    service = new MailFicheService(prisma as never, mailsService as never);
  });

  const baseMail = {
    mailId: 7,
    title: 'Demande de subvention',
    reference: 'REF-88',
    nReference: '00042',
    date: new Date('2026-07-10T00:00:00.000Z'),
    dateButoire: new Date('2026-07-23T00:00:00.000Z'),
    dateDecharge: null,
    dateEnregistrementCourrier: new Date('2026-07-16T08:00:00.000Z'),
    createdAt: new Date('2026-07-16T08:05:00.000Z'),
    mailType: MailType.Arrivee,
    status: MailStatus.Traite,
    destinataireExpediteur: 3,
    externalEntity: { label: 'Ministère des Finances' },
    nature: { label: 'Officiel' },
    confidentialite: { label: 'Restreint' },
    objet: { label: 'Demande' },
    organigramme: { label: 'Direction Générale' },
    parent: null,
    destinataire: actor('Admin Système'),
    createdByUser: actor('Agent BO'),
    description: 'Corps du courrier',
    inputations: [],
  };

  it('projette les champs du GetMailForViewDto documenté', async () => {
    prisma.mail.findFirst.mockResolvedValue(baseMail);

    const f = await service.getFicheData(7);

    expect(f).toMatchObject({
      mailId: 7,
      title: 'Demande de subvention',
      reference: 'REF-88',
      nReference: '00042',
      confidentialitesName: 'Restreint',
      externalEntityName: 'Ministère des Finances',
      mailNature: 'Officiel',
      mailObjet: 'Demande',
      direction: 'Direction Générale', // `Direction` du source = organigramme
      destinataireFullName: 'Admin Système',
      destinataireExpediteurId: 3,
      userCreated: 'Agent BO',
      mailDisplayProperty: null,
    });
    expect(f.statut).toBe('Traité');
    expect(f.mailTypeName).toBe('Arrivée');
  });

  it('ne lit que les courriers non supprimés', async () => {
    prisma.mail.findFirst.mockResolvedValue(baseMail);
    await service.getFicheData(7);
    expect(prisma.mail.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mailId: 7, isDeleted: false } }),
    );
  });

  it('lève NotFound sur un courrier inexistant', async () => {
    prisma.mail.findFirst.mockResolvedValue(null);
    await expect(service.getFicheData(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('LastImputation* = la DERNIÈRE imputation NON TRAITÉE (projection §08)', async () => {
    prisma.mail.findFirst.mockResolvedValue({
      ...baseMail,
      inputations: [
        {
          mailInputationId: 1,
          type: { label: 'En Copie' },
          user: actor('Copie Agent'),
          instructions: null,
          deadline: null,
          dateTreated: new Date('2026-07-16T09:00:00.000Z'),
        },
        {
          mailInputationId: 2,
          type: { label: 'Pour Suivi' },
          user: actor('Suivi Agent'),
          instructions: 'À traiter',
          deadline: new Date('2026-07-18T09:00:00.000Z'),
          dateTreated: null,
        },
        {
          mailInputationId: 3,
          type: { label: 'Validation DG' },
          user: actor('DG'),
          instructions: null,
          deadline: new Date('2026-07-19T09:00:00.000Z'),
          dateTreated: null,
        },
      ],
    });

    const f = await service.getFicheData(7);

    // La dernière NON traitée est l'imputation 3, pas l'imputation 2 ni la 1 (traitée).
    expect(f.lastImputationFullName).toBe('DG');
    expect(f.inputationTypeName).toBe('Validation DG');
    expect(f.deadline).toEqual(new Date('2026-07-19T09:00:00.000Z'));
    // Le détail complet reste disponible pour un tableau du gabarit.
    expect(f.imputations).toHaveLength(3);
    expect(f.imputations[1]).toMatchObject({ typeName: 'Pour Suivi', instructions: 'À traiter' });
  });

  it('sans imputation ouverte, les champs « dernière imputation » sont nuls', async () => {
    prisma.mail.findFirst.mockResolvedValue({
      ...baseMail,
      inputations: [
        {
          mailInputationId: 1,
          type: { label: 'En Copie' },
          user: actor('Copie'),
          instructions: null,
          deadline: null,
          dateTreated: new Date('2026-07-16T09:00:00.000Z'),
        },
      ],
    });

    const f = await service.getFicheData(7);

    expect(f.lastImputationFullName).toBeNull();
    expect(f.inputationTypeName).toBeNull();
    expect(f.deadline).toBeNull();
  });

  it('retombe sur le username quand le nom complet manque', async () => {
    prisma.mail.findFirst.mockResolvedValue({
      ...baseMail,
      destinataire: actor(null, 'agent.bo'),
      createdByUser: actor('   ', 'sys'),
    });

    const f = await service.getFicheData(7);

    expect(f.destinataireFullName).toBe('agent.bo');
    expect(f.userCreated).toBe('sys'); // un nom blanc ne doit pas produire une fiche vide
  });

  it('reprend le libellé du courrier parent (MailDisplayProperty)', async () => {
    prisma.mail.findFirst.mockResolvedValue({ ...baseMail, parent: { title: 'Courrier initial' } });
    const f = await service.getFicheData(7);
    expect(f.mailDisplayProperty).toBe('Courrier initial');
  });

  describe('rendu de la fiche dans la langue de l’appelant', () => {
    const now = new Date(2026, 6, 16, 8, 5, 3);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let full: Record<string, any>;
    let svc: MailFicheService;

    const withImputation = {
      ...baseMail,
      inputations: [
        {
          mailInputationId: 1,
          type: { label: 'Pour Suivi' },
          user: actor('Jean Agent'),
          instructions: 'À traiter',
          deadline: new Date(2026, 6, 18),
          dateTreated: null,
        },
      ],
    };

    beforeEach(() => {
      full = {
        mail: { findFirst: jest.fn().mockResolvedValue(withImputation) },
        mailDocument: { findFirst: jest.fn().mockResolvedValue(null) },
        mailActionLog: {
          findMany: jest.fn().mockResolvedValue([
            {
              createdAt: new Date(2026, 6, 16, 9, 0),
              actionCode: MailActionCode.ValidationDG,
              details: 'ok',
              userGroup: actor('Agent BO'),
            },
            { createdAt: new Date(2026, 6, 16, 9, 5), actionCode: 99, details: null, userGroup: null },
          ]),
        },
        role: { findMany: jest.fn().mockResolvedValue([{ name: 'Directeur' }]) },
        mailInputationType: { findMany: jest.fn().mockResolvedValue([{ label: 'Pour Suivi' }]) },
      };
      svc = new MailFicheService(full as never, mailsService as never);
    });

    it('français : libellés d’action et nom de fichier inchangés', async () => {
      const inputs = await svc.getFicheInputs(7, now, 'fr');
      expect(inputs.historique.map((h) => h.actionName)).toEqual(['Validation DG', 'Action 99']);
      const docx = await svc.renderDocx(7, now, admin, 'fr');
      expect(docx.filename).toBe('FICHE_IMPUTATION_7_20260716080503.docx');
      expect(docx.buffer.subarray(0, 2).toString()).toBe('PK');
      const pdf = await svc.renderPdf(7, now, admin, 'fr');
      expect(pdf.filename).toBe('FICHE_IMPUTATION_7_20260716080503.pdf');
      expect(pdf.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    });

    it.each([
      ['en', 'DG approval', 'Action 99', 'ASSIGNMENT_SHEET_'],
      ['es', 'Validación DG', 'Acción 99', 'FICHA_IMPUTACION_'],
      ['ar', 'اعتماد المدير العام', 'الإجراء 99', 'بطاقة_الإسناد_'],
    ] as const)('%s : actions de l’historique, code inconnu et nom de fichier traduits', async (loc, action, unknown, prefix) => {
      const inputs = await svc.getFicheInputs(7, now, loc);
      expect(inputs.historique.map((h) => h.actionName)).toEqual([action, unknown]);
      const docx = await svc.renderDocx(7, now, admin, loc);
      expect(docx.filename).toBe(`${prefix}7_20260716080503.docx`);
      expect(docx.buffer.subarray(0, 2).toString()).toBe('PK');
      const pdf = await svc.renderPdf(7, now, admin, loc);
      expect(pdf.filename).toBe(`${prefix}7_20260716080503.pdf`);
      expect(pdf.buffer.subarray(0, 5).toString()).toBe('%PDF-');
    });

    it('sans paramètre, la langue de la requête (runWithLocale) est utilisée', async () => {
      const { filename } = await runWithLocale('es', () => svc.renderPdf(7, now, admin));
      expect(filename).toBe('FICHA_IMPUTACION_7_20260716080503.pdf');
      // Hors requête : français.
      expect((await svc.renderPdf(7, now, admin)).filename).toBe('FICHE_IMPUTATION_7_20260716080503.pdf');
    });

    it('modèle introuvable : message dans la langue demandée', async () => {
      const config = { get: () => join(tmpdir(), 'dossier-sans-modeles-xyz') };
      const lost = new MailFicheService(full as never, mailsService as never, config as never);
      await expect(lost.renderDocx(7, now, admin, 'fr')).rejects.toThrow(
        'Modèle de document non trouvé : FICHE_IMPUTATION.docx',
      );
      await expect(lost.renderDocx(7, now, admin, 'en')).rejects.toThrow(
        'Document template not found: FICHE_IMPUTATION.docx',
      );
      await expect(lost.renderDocx(7, now, admin, 'es')).rejects.toThrow(
        'Plantilla de documento no encontrada: FICHE_IMPUTATION.docx',
      );
      await expect(lost.renderDocx(7, now, admin, 'ar')).rejects.toThrow(
        'قالب الوثيقة غير موجود: FICHE_IMPUTATION.docx',
      );
    });

    it('courrier introuvable : NotFound avec la clé française (le filtre global la traduit)', async () => {
      full['mail'].findFirst.mockResolvedValue(null);
      await expect(svc.renderPdf(99, now, admin, 'ar')).rejects.toThrow('Courrier introuvable');
    });
  });
});
