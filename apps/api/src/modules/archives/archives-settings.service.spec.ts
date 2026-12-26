import { BadRequestException, NotFoundException } from '@nestjs/common';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';
import { ArchivesSettingsService, MAX_LIFESPAN_MONTHS } from './archives-settings.service';
import { ScopedFake } from './testing/scoped.fake';

const A = 1;
const B = 2;
const ABSENT = 999_999;

describe('ArchivesSettingsService : cloisonnement par tenant', () => {
  let fake: ScopedFake;
  let service: ArchivesSettingsService;
  const seeded: Record<string, Record<string, number>> = { [A]: {}, [B]: {} };

  beforeEach(() => {
    fake = new ScopedFake();
    service = new ArchivesSettingsService(fake.client() as unknown as PrismaService);
    for (const t of [A, B]) {
      const id = (model: string, pk: string, row: Record<string, unknown>) =>
        (fake.seed(model, t, row)[pk] as number);
      seeded[t] = {
        mode: id('destructionMode', 'destructionModeId', { label: 'Broyage', isActive: true }),
        fate: id('finalFate', 'finalFateId', { label: 'Versement', isActive: true }),
        motive: id('lendingMotive', 'lendingMotiveId', { label: 'Consultation', isActive: true }),
        type: id('documentType', 'documentTypeId', { label: 'Contrat' }),
        dossier: id('dossier', 'dossierId', { label: 'Dossier' }),
        plan: id('classificationPlan', 'planId', { label: 'Plan' }),
        conf: id('confidentialite', 'confidentialiteId', { label: 'Interne' }),
        meta: id('metaData', 'metaDataId', { label: 'Auteur', dataType: 1, isActive: true }),
        item: id('metaDataListItem', 'metaDataListItemId', { label: 'Oui', isActive: true, metaDataId: 0 }),
        document: id('document', 'documentId', { label: 'Pièce' }),
      };
      const link = fake.seed('metaDataDocumentType', t, {
        documentTypeId: seeded[t].type,
        metaDataId: seeded[t].meta,
      });
      seeded[t].link = link.metaDataDocumentTypeId as number;
    }
  });

  const asA = <T>(fn: () => T): T => runAsTenant(A, fn);

  it('hors contexte tenant : toute lecture est refusée', async () => {
    await expect(service.listDestructionModes()).rejects.toBeInstanceOf(TenantContextMissingError);
  });

  it('les référentiels listés ne montrent que le tenant courant', async () => {
    const modes = await asA(() => service.listDestructionModes());
    expect(modes.map((m: { destructionModeId: number }) => m.destructionModeId)).toEqual([
      seeded[A].mode,
    ]);
    const motives = await runAsTenant(B, () => service.listLendingMotives());
    expect(motives.map((m: { lendingMotiveId: number }) => m.lendingMotiveId)).toEqual([
      seeded[B].motive,
    ]);
  });

  it('un libellé porté par un autre tenant ne bloque pas la création', async () => {
    const res = await asA(() => service.createDestructionModes(['Broyage', 'Incinération']));
    expect(res.created).toBe(1);
    expect(res.skipped).toEqual(['Broyage']);
    const fromB = await runAsTenant(B, () => service.createDestructionModes(['Incinération']));
    expect(fromB.created).toBe(1);
  });

  it('modifier un référentiel d’un autre tenant : même erreur qu’un inexistant', async () => {
    const cross = asA(() => service.updateDestructionMode(seeded[B].mode, 'X'));
    const missing = asA(() => service.updateDestructionMode(ABSENT, 'X'));
    await expect(cross).rejects.toBeInstanceOf(NotFoundException);
    await expect(missing).rejects.toBeInstanceOf(NotFoundException);
    await expect(cross).rejects.toThrow('Mode de destruction introuvable');
    await expect(missing).rejects.toThrow('Mode de destruction introuvable');
    expect(fake.rowsOf('destructionMode').find((r) => r.tenantId === B)?.label).toBe('Broyage');
  });

  it('désactivation et suppression par lot : les identifiants d’un autre tenant sont ignorés', async () => {
    expect(await asA(() => service.deactivateFinalFates([seeded[B].fate]))).toEqual({ deactivated: 0 });
    expect(await asA(() => service.deactivateMetaDatas([seeded[B].meta]))).toEqual({ deactivated: 0 });
    expect(await asA(() => service.unlinkMetaDataDocumentTypes([seeded[B].link]))).toEqual({ deleted: 0 });
    expect(fake.rowsOf('finalFate').find((r) => r.tenantId === B)?.isActive).toBe(true);
    expect(fake.rowsOf('metaDataDocumentType').filter((r) => r.tenantId === B)).toHaveLength(1);
  });

  describe('identifiants reçus du client (paramétrage de type)', () => {
    const base = () => ({ documentTypeId: seeded[A].type });

    it('dossier, plan, confidentialité d’un autre tenant : introuvable', async () => {
      for (const [field, key, message] of [
        ['dossierId', 'dossier', 'Dossier introuvable'],
        ['planId', 'plan', 'Plan de classement introuvable'],
        ['confidentialiteId', 'conf', 'Confidentialité introuvable'],
      ] as const) {
        const cross = asA(() => service.saveDocumentTypeSetting({ ...base(), [field]: seeded[B][key] }));
        const missing = asA(() => service.saveDocumentTypeSetting({ ...base(), [field]: ABSENT }));
        await expect(cross).rejects.toThrow(message);
        await expect(missing).rejects.toThrow(message);
      }
      expect(fake.rowsOf('documentTypeSetting')).toHaveLength(0);
    });

    it('type d’un autre tenant : introuvable ; ses propres identifiants : accepté', async () => {
      await expect(
        asA(() => service.saveDocumentTypeSetting({ documentTypeId: seeded[B].type })),
      ).rejects.toThrow('Type de document introuvable');
      const saved = await asA(() =>
        service.saveDocumentTypeSetting({
          documentTypeId: seeded[A].type,
          dossierId: seeded[A].dossier,
          planId: seeded[A].plan,
          confidentialiteId: seeded[A].conf,
        }),
      );
      expect(saved.tenantId).toBe(A);
    });

    it('lecture des défauts d’un type d’un autre tenant : rien', async () => {
      await asA(() => service.saveDocumentTypeSetting({ documentTypeId: seeded[A].type }));
      expect(await runAsTenant(B, () => service.getDefaultsForDocumentType(seeded[A].type))).toBeNull();
    });
  });

  describe('cycles de vie', () => {
    it('sort final ou mode de destruction d’un autre tenant : introuvable', async () => {
      const rule = { documentTypeId: seeded[A].type, usefulnessLifespan: 12, complianceLifespan: 24 };
      await expect(
        asA(() => service.saveDocumentTypeLifeCycle({ ...rule, finalFateId: seeded[B].fate })),
      ).rejects.toThrow('Sort final introuvable');
      await expect(
        asA(() => service.saveDocumentTypeLifeCycle({ ...rule, destructionModeId: seeded[B].mode })),
      ).rejects.toThrow('Mode de destruction introuvable');
      await expect(
        asA(() => service.saveDocumentTypeLifeCycle({ ...rule, documentTypeId: seeded[B].type })),
      ).rejects.toThrow('Type de document introuvable');
      expect(fake.rowsOf('documentTypeLifeCycle')).toHaveLength(0);
    });

    it('cycle de vie de document : document d’un autre tenant introuvable', async () => {
      const input = {
        documentId: seeded[B].document,
        usefulnessLifespan: '2030-01-01',
        complianceLifespan: '2031-01-01',
      };
      await expect(asA(() => service.saveDocumentLifeCycle(input, 1))).rejects.toThrow(
        'Document introuvable',
      );
      await expect(
        asA(() => service.saveDocumentLifeCycle({ ...input, documentId: ABSENT }, 1)),
      ).rejects.toThrow('Document introuvable');
      expect(await runAsTenant(B, () => service.getDocumentLifeCycle(seeded[B].document))).toBeNull();
      expect(fake.rowsOf('documentLifeCycle')).toHaveLength(0);
    });
  });

  describe('métadonnées', () => {
    it('association : types ou métadonnées d’un autre tenant introuvables, rien d’écrit', async () => {
      const before = fake.rowsOf('metaDataDocumentType').length;
      await expect(
        asA(() =>
          service.linkMetaDataDocumentTypes({
            documentTypeIds: [seeded[A].type, seeded[B].type],
            metaDataIds: [seeded[A].meta],
          }),
        ),
      ).rejects.toThrow('Type de document introuvable');
      await expect(
        asA(() =>
          service.linkMetaDataDocumentTypes({
            documentTypeIds: [seeded[A].type],
            metaDataIds: [seeded[A].meta, seeded[B].meta],
          }),
        ),
      ).rejects.toThrow('Métadonnée introuvable');
      expect(fake.rowsOf('metaDataDocumentType')).toHaveLength(before);
    });

    it('remplacement des métadonnées d’un type : métadonnée d’un autre tenant refusée avant toute suppression', async () => {
      await expect(
        asA(() =>
          service.setMetaDatasForType({
            documentTypeId: seeded[A].type,
            metaDataIds: [seeded[B].meta],
          }),
        ),
      ).rejects.toThrow('Métadonnée introuvable');
      expect(fake.rowsOf('metaDataDocumentType').filter((r) => r.tenantId === A)).toHaveLength(1);
      const ok = await asA(() =>
        service.setMetaDatasForType({ documentTypeId: seeded[A].type, metaDataIds: [seeded[A].meta] }),
      );
      expect(ok.linked).toBe(1);
    });

    it('élément de liste : rattachement à une métadonnée d’un autre tenant refusé', async () => {
      await expect(
        asA(() => service.createMetaDataListItems({ metaDataId: seeded[B].meta, labels: ['x'] })),
      ).rejects.toThrow('Métadonnée introuvable');
      await expect(
        asA(() => service.updateMetaDataListItem(seeded[A].item, { metaDataId: seeded[B].meta })),
      ).rejects.toThrow('Métadonnée introuvable');
      await expect(
        asA(() => service.updateMetaDataListItem(seeded[B].item, { label: 'y' })),
      ).rejects.toThrow('Élément de liste introuvable');
    });

    const metaOf = (dataType: number, isActive = true) =>
      fake.seed('metaData', A, { label: `m${dataType}${isActive}`, dataType, isActive }).metaDataId as number;

    it('valeurs réservées aux métadonnées « Liste » actives (ANO-ARC-T4-02)', async () => {
      for (const metaDataId of [metaOf(1), metaOf(6, false)]) {
        await expect(
          asA(() => service.createMetaDataListItems({ metaDataId, labels: ['x'] })),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
          asA(() => service.updateMetaDataListItem(seeded[A].item, { metaDataId })),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
      const list = metaOf(6);
      const res = await asA(() => service.createMetaDataListItems({ metaDataId: list, labels: ['x'] }));
      expect(res.created).toBe(1);
    });

    it('durée de conservation démesurée : 400, rien d’écrit (ANO-ARC-T4-03)', async () => {
      const save = (usefulnessLifespan: number, complianceLifespan: number) =>
        asA(() =>
          service.saveDocumentTypeLifeCycle({
            documentTypeId: seeded[A].type,
            usefulnessLifespan,
            complianceLifespan,
          }),
        );
      await expect(save(MAX_LIFESPAN_MONTHS + 1, 1)).rejects.toBeInstanceOf(BadRequestException);
      await expect(save(1, 3_000_000_000)).rejects.toBeInstanceOf(BadRequestException);
      expect(fake.rowsOf('documentTypeLifeCycle')).toHaveLength(0);
      await save(MAX_LIFESPAN_MONTHS, MAX_LIFESPAN_MONTHS);
      expect(fake.rowsOf('documentTypeLifeCycle')).toHaveLength(1);
    });

    it('listes et créations : unicité de libellé par tenant', async () => {
      const res = await asA(() => service.createMetaDatas({ metaDatas: [{ label: 'Auteur', dataType: 1 }] }));
      expect(res.skipped).toEqual(['Auteur']);
      const other = await runAsTenant(B, () => service.listMetaDatas());
      expect(other.map((m: { metaDataId: number }) => m.metaDataId)).toEqual([seeded[B].meta]);
      expect(await asA(() => service.formFieldsForDocumentType(seeded[B].type))).toEqual([]);
    });
  });
});
