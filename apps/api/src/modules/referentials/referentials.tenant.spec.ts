import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { currentTenantId, getTenantContext, runAsTenant } from '@archivage/db';
import { HierarchyService } from '../../common/hierarchy.service';
import { ReferentialsService } from './referentials.service';

type Row = Record<string, any>;
const COMMON = new Set(['permissionLevel']);

/**
 * Faux client sensible au tenant : les modèles tenant ne voient que les lignes du tenant du
 * contexte courant (comme l'extension réelle) ; les catalogues communs sont partagés.
 * Chaque requête émise est consignée avec le tenant du contexte.
 */
function makePrisma(initial: Record<string, Row[]>) {
  const tables = new Map<string, Row[]>(Object.entries(initial).map(([k, v]) => [k, v.map((r) => ({ ...r }))]));
  const seq = { n: 1000 };
  const calls: Array<{ model: string; op: string; tenantId: number | undefined; args: any }> = [];
  const idKey = (model: string) => `${model}Id`;
  const flat = (where: Row = {}): Row => {
    const out: Row = {};
    for (const [k, v] of Object.entries(where)) {
      if (k.includes('_') && v && typeof v === 'object' && !('in' in v) && !('not' in v) && !('startsWith' in v)) Object.assign(out, v);
      else out[k] = v;
    }
    return out;
  };
  const match = (row: Row, where: Row = {}) =>
    Object.entries(flat(where)).every(([k, v]) => {
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        if ('in' in v) return (v.in as unknown[]).includes(row[k]);
        if ('not' in v) return row[k] !== v.not;
        if ('startsWith' in v) return String(row[k]).startsWith(v.startsWith);
      }
      return row[k] === v;
    });
  const visible = (model: string, where: Row = {}) => {
    const all = tables.get(model) ?? [];
    const tenantId = currentTenantId();
    return all.filter((r) => (COMMON.has(model) || r.tenantId === tenantId) && match(r, where));
  };
  const delegate = (model: string) => {
    const note = (op: string, args: any) => calls.push({ model, op, tenantId: getTenantContext()?.tenantId, args });
    const d: Record<string, (args?: any) => Promise<any>> = {
      findMany: async (a = {}) => (note('findMany', a), visible(model, a.where)),
      findFirst: async (a = {}) => (note('findFirst', a), visible(model, a.where)[0] ?? null),
      findUnique: async (a = {}) => (note('findUnique', a), visible(model, a.where)[0] ?? null),
      count: async (a = {}) => (note('count', a), visible(model, a.where).length),
      aggregate: async (a = {}) => {
        note('aggregate', a);
        const ranks = visible(model, a.where).map((r) => r.rank as number);
        return { _max: { rank: ranks.length ? Math.max(...ranks) : null } };
      },
      create: async (a) => {
        note('create', a);
        const row = { [idKey(model)]: ++seq.n, tenantId: currentTenantId(), isActive: true, ...a.data };
        tables.set(model, [...(tables.get(model) ?? []), row]);
        return { ...row };
      },
      update: async (a) => {
        note('update', a);
        const row = visible(model, a.where)[0];
        if (!row) throw Object.assign(new Error('P2025'), { code: 'P2025' });
        Object.assign(row, a.data);
        return { ...row };
      },
      updateMany: async (a) => {
        note('updateMany', a);
        const rows = visible(model, a.where);
        rows.forEach((r) => Object.assign(r, a.data));
        return { count: rows.length };
      },
      deleteMany: async (a) => {
        note('deleteMany', a);
        const rows = visible(model, a.where);
        tables.set(model, (tables.get(model) ?? []).filter((r) => !rows.includes(r)));
        return { count: rows.length };
      },
      upsert: async (a) => {
        note('upsert', a);
        return visible(model, a.where)[0] ?? (await d.create({ data: a.create }));
      },
    };
    return d;
  };
  const models = [
    'documentType', 'confidentialite', 'fileType', 'classificationPlan', 'location', 'dossier', 'document',
    'appUserGroup', 'role', 'permissionLevel', 'documentPermission', 'documentTypePermission', 'documentTypeSetting',
  ];
  const prisma: Record<string, unknown> = {};
  for (const m of models) prisma[m] = delegate(m);
  return { prisma, calls, tables };
}

const A = 1;
const B = 2;

describe('ReferentialsService : isolation des tenants', () => {
  let ctx: ReturnType<typeof makePrisma>;
  let service: ReferentialsService;
  const as = <T>(tenantId: number, fn: () => Promise<T>): Promise<T> => runAsTenant(tenantId, fn);

  beforeEach(() => {
    ctx = makePrisma({
      permissionLevel: [{ permissionLevelId: 2, name: 'Lecture' }],
      document: [{ documentId: 10, tenantId: A }, { documentId: 20, tenantId: B }],
      appUserGroup: [{ userGroupId: 11, tenantId: A }, { userGroupId: 21, tenantId: B }],
      role: [{ roleId: 12, tenantId: A }, { roleId: 22, tenantId: B }],
      documentType: [
        { documentTypeId: 13, tenantId: A, label: 'Facture', isActive: true },
        { documentTypeId: 23, tenantId: B, label: 'Facture', isActive: true },
      ],
      confidentialite: [
        { confidentialiteId: 14, tenantId: A, label: 'Public', rank: 0, isActive: true },
        { confidentialiteId: 24, tenantId: B, label: 'Public', rank: 30, isActive: true },
      ],
      classificationPlan: [
        { planId: 15, tenantId: A, label: 'RH', path: '/15/', depth: 0, parentId: null, isActive: true },
        { planId: 25, tenantId: B, label: 'Compta', path: '/25/', depth: 0, parentId: null, isActive: true },
      ],
      location: [
        { locationId: 16, tenantId: A, label: 'Siège', path: '/16/', depth: 0, isActive: true },
        { locationId: 26, tenantId: B, label: 'Dépôt', path: '/26/', depth: 0, isActive: true },
      ],
      dossier: [
        { dossierId: 17, tenantId: A, label: 'Dossier A', path: '/17/', depth: 0, parentId: null, isActive: true },
        { dossierId: 27, tenantId: B, label: 'Dossier B', path: '/27/', depth: 0, parentId: null, isActive: true },
      ],
      fileType: [{ fileTypeId: 18, tenantId: B, extension: '.pdf', isActive: true }],
    });
    service = new ReferentialsService(ctx.prisma as never, new HierarchyService());
  });

  describe('identifiant d’un autre tenant : même réponse que pour un inexistant', () => {
    it.each<[string, (id: number) => Promise<unknown>, new (...a: any[]) => Error, number]>([
      ['createPlan (parent)', (id: number) => service.createPlan({ label: 'x', parentId: id } as never), BadRequestException, 25],
      ['createLocation (parent)', (id: number) => service.createLocation({ label: 'x', parentId: id } as never), BadRequestException, 26],
      ['createDossier (parent)', (id: number) => service.createDossier({ label: 'nouveau', parentId: id } as never), BadRequestException, 27],
      ['reparentDossier (parent)', (id: number) => service.reparentDossier(17, id), BadRequestException, 27],
      ['reparentDossier (noeud)', (id: number) => service.reparentDossier(id, null), NotFoundException, 27],
      ['updatePlan', (id: number) => service.updatePlan(id, { label: 'y' }), NotFoundException, 25],
      ['deactivatePlan', (id: number) => service.deactivatePlan(id), NotFoundException, 25],
      ['updateLocation', (id: number) => service.updateLocation(id, { label: 'y' }), NotFoundException, 26],
      ['deactivateLocation', (id: number) => service.deactivateLocation(id), NotFoundException, 26],
      ['updateDossier', (id: number) => service.updateDossier(id, { label: 'y' }), NotFoundException, 27],
      ['deactivateDossier', (id: number) => service.deactivateDossier(id), NotFoundException, 27],
      ['updateDocumentType', (id: number) => service.updateDocumentType(id, { label: 'y' }), NotFoundException, 23],
      ['deactivateDocumentType', (id: number) => service.deactivateDocumentType(id), NotFoundException, 23],
      ['updateConfidentialite', (id: number) => service.updateConfidentialite(id, { label: 'y' }), NotFoundException, 24],
      ['deactivateConfidentialite', (id: number) => service.deactivateConfidentialite(id), NotFoundException, 24],
    ])('%s', async (_name, call, exception, foreignId) => {
      const cross: any = await as(A, () => call(foreignId)).catch((e) => e);
      const missing: any = await as(A, () => call(999_999)).catch((e) => e);
      expect(cross).toBeInstanceOf(exception);
      expect(missing).toBeInstanceOf(exception);
      expect(cross.message).toBe(missing.message);
      // Aucune ligne de B modifiée.
      for (const row of [...(ctx.tables.get('dossier') ?? []), ...(ctx.tables.get('classificationPlan') ?? [])])
        if (row.tenantId === B) expect(row.isActive).toBe(true);
    });

    it('grantDocumentPermission : document, acteur ou niveau étranger refusés, rien d’écrit', async () => {
      const grant = (documentId: number, userGroupId: number, permissionLevelId = 2) =>
        as(A, () => service.grantDocumentPermission({ documentId, userGroupId, permissionLevelId }));
      await expect(grant(20, 11)).rejects.toThrow(NotFoundException);
      await expect(grant(10, 21)).rejects.toThrow(NotFoundException);
      await expect(grant(999, 11)).rejects.toThrow('Document introuvable');
      await expect(grant(10, 11, 99)).rejects.toThrow(NotFoundException);
      expect(ctx.calls.some((c) => c.model === 'documentPermission')).toBe(false);
      await expect(grant(10, 11)).resolves.toBeDefined();
    });

    it('grantTypePermission : type, rôle, acteur étrangers refusés, rien d’écrit', async () => {
      const grant = (extra: Row) =>
        as(A, () => service.grantTypePermission({ documentTypeId: 13, permissionLevelId: 2, ...extra } as never));
      await expect(grant({ documentTypeId: 23, roleId: 12 })).rejects.toThrow('Type de document introuvable');
      await expect(grant({ roleId: 22 })).rejects.toThrow(NotFoundException);
      await expect(grant({ userGroupId: 21 })).rejects.toThrow(NotFoundException);
      await expect(grant({ roleId: 999 })).rejects.toThrow('Rôle introuvable');
      expect(ctx.calls.some((c) => c.model === 'documentTypePermission')).toBe(false);
      await expect(grant({ roleId: 12 })).resolves.toBeDefined();
      await expect(grant({ userGroupId: 11 })).resolves.toBeDefined();
    });
  });

  describe('unicités par tenant', () => {
    it('le même libellé / la même extension existent dans deux tenants', async () => {
      await expect(as(A, () => service.createDocumentType({ label: 'Contrat' } as never))).resolves.toBeDefined();
      await expect(as(B, () => service.createDocumentType({ label: 'Contrat' } as never))).resolves.toBeDefined();
      // « Facture » existe chez A et B : conflit chez chacun, pas de fuite de l'un vers l'autre.
      await expect(as(A, () => service.createDocumentType({ label: 'Facture' } as never))).rejects.toThrow(ConflictException);
      // .pdf n'existe que chez B : libre chez A, pris chez B.
      await expect(as(A, () => service.createFileType({ extension: 'pdf', friendlyName: 'PDF' } as never))).resolves.toBeDefined();
      await expect(as(B, () => service.createFileType({ extension: 'pdf', friendlyName: 'PDF' } as never))).rejects.toThrow(ConflictException);
    });

    it('un conflit P2002 en base est traduit en conflit existant', async () => {
      const p2002 = Object.assign(new Error('Unique constraint'), { code: 'P2002' });
      (ctx.prisma.documentType as any).create = jest.fn().mockRejectedValue(p2002);
      (ctx.prisma.confidentialite as any).create = jest.fn().mockRejectedValue(p2002);
      (ctx.prisma.fileType as any).create = jest.fn().mockRejectedValue(p2002);
      const r1 = await as(A, () => service.createDocumentType({ label: 'Nouveau' } as never)).catch((e) => e);
      const r2 = await as(A, () => service.createConfidentialite({ label: 'Nouveau' } as never)).catch((e) => e);
      const r3 = await as(A, () => service.createFileType({ extension: 'zip', friendlyName: 'Zip' } as never)).catch((e) => e);
      expect(r1).toBeInstanceOf(ConflictException);
      expect(r2).toBeInstanceOf(ConflictException);
      expect(r3).toBeInstanceOf(ConflictException);
      expect(r1.message).not.toMatch(/tenant/i);
    });

    it('createFileType lit la clé composite tenantId_extension du tenant courant', async () => {
      (ctx.prisma.fileType as any).findUnique = jest.fn().mockResolvedValue(null);
      await as(A, () => service.createFileType({ extension: 'zip', friendlyName: 'Zip' } as never));
      expect((ctx.prisma.fileType as any).findUnique).toHaveBeenCalledWith({
        where: { tenantId_extension: { tenantId: A, extension: '.zip' } },
      });
    });

    it('le rang de confidentialité part du maximum du tenant courant', async () => {
      const created = await as(A, () => service.createConfidentialite({ label: 'Interne' } as never));
      expect((created as Row).rank).toBe(10);
    });
  });

  describe('lectures et exports limités au tenant', () => {
    it('listes, exports et droits par type ne contiennent que le tenant courant', async () => {
      const plans = await as(A, () => service.listPlans());
      expect(plans.map((p: Row) => p.planId)).toEqual([15]);
      const types = await as(B, () => service.listDocumentTypes());
      expect(types.map((p: Row) => p.documentTypeId)).toEqual([23]);
      await as(A, () => service.exportPlans('csv' as never));
      await as(A, () => service.exportDossiers('csv' as never));
      await as(A, () => service.exportLocations('csv' as never));
      await as(A, () => service.exportDocumentTypes('csv' as never));
    });

    it('un tenant n’émet aucune requête avec le contexte de l’autre', async () => {
      await as(A, () => service.listPlans());
      await as(A, () => service.createDossier({ label: 'Z' } as never));
      await as(A, () => service.deactivatePlan(15));
      expect(ctx.calls.length).toBeGreaterThan(0);
      expect(ctx.calls.every((c) => c.tenantId === A)).toBe(true);
      // Désactivation du sous-arbre : aucune ligne de B touchée.
      expect(ctx.tables.get('classificationPlan')?.find((p) => p.planId === 25)?.isActive).toBe(true);
    });

    it('refuse toute lecture sans contexte tenant', async () => {
      await expect(service.listPlans()).rejects.toThrow();
      await expect(service.createFileType({ extension: 'x', friendlyName: 'X' } as never)).rejects.toThrow();
    });

    it('les niveaux de droit (catalogue commun) restent partagés', async () => {
      (ctx.tables.get('permissionLevel') as Row[]).push({ permissionLevelId: 3, name: 'Écriture' });
      const a = await as(A, () => service.listPermissionLevels());
      const b = await as(B, () => service.listPermissionLevels());
      expect(a).toEqual(b);
    });
  });
});
