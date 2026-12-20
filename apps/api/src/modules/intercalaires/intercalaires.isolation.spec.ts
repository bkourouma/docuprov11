import { requireTenantContext, runAsTenant } from '@archivage/db';
import { BadRequestException } from '@nestjs/common';
import { IntercalairesService } from './intercalaires.service';

const composeMock = jest.fn(async (_sheets: unknown[]) => new Uint8Array([37, 80, 68, 70]));
jest.mock('@archivage/pdf', () => ({
  composeIntercalairesPdf: (sheets: unknown[]) => composeMock(sheets),
}));

type Row = Record<string, unknown>;

const CATEGORIES: Row[] = [
  { intercalaireCategoryId: 1, categoryCode: 'DOSSIER', label: 'Dossier', isBlank: false, targetTable: 'dossier', targetColumn: 'dossier_id' },
  { intercalaireCategoryId: 2, categoryCode: 'TYPE_DOCUMENT', label: 'Type', isBlank: false, targetTable: 'document_type', targetColumn: 'document_type_id' },
];

/** Faux client : tables tenant filtrées par le tenant du contexte, catégories communes lisibles par tous. */
function makeClient(tables: Record<string, Row[]>) {
  const scoped = (model: string, pk: string) => {
    const read = (where: Row = {}) => {
      const { tenantId } = requireTenantContext();
      return tables[model].filter(
        (r) =>
          r.tenantId === tenantId &&
          Object.entries(where).every(([k, v]) =>
            v && typeof v === 'object' && 'in' in (v as Row)
              ? ((v as { in: unknown[] }).in).includes(r[k])
              : r[k] === v,
          ),
      );
    };
    return {
      findMany: async (a: { where?: Row } = {}) => read(a.where),
      findUnique: async (a: { where: Row }) => read(a.where)[0] ?? null,
      pk,
    };
  };
  return {
    intercalaireCategory: {
      findMany: async () => CATEGORIES,
      findUnique: async (a: { where: { categoryCode: string } }) =>
        CATEGORIES.find((c) => c.categoryCode === a.where.categoryCode) ?? null,
    },
    dossier: scoped('dossier', 'dossierId'),
    documentType: scoped('documentType', 'documentTypeId'),
    classificationPlan: scoped('classificationPlan', 'planId'),
    location: scoped('location', 'locationId'),
  };
}

describe('IntercalairesService : cloisonnement par tenant', () => {
  let service: IntercalairesService;

  beforeEach(() => {
    composeMock.mockClear();
    const tables = {
      dossier: [
        { dossierId: 1, tenantId: 1, label: 'Dossier A', code: null, parentId: null, depth: 0, isActive: true, path: '/1/' },
        { dossierId: 2, tenantId: 2, label: 'Dossier B', code: null, parentId: null, depth: 0, isActive: true, path: '/2/' },
      ],
      documentType: [
        { documentTypeId: 1, tenantId: 1, label: 'Type A', code: 'A', isActive: true },
        { documentTypeId: 2, tenantId: 2, label: 'Type B', code: 'B', isActive: true },
      ],
      classificationPlan: [],
      location: [],
    };
    service = new IntercalairesService(makeClient(tables as never) as never);
  });

  it('les catégories sont communes : lisibles par chaque tenant', async () => {
    const a = await runAsTenant(1, () => service.listCategories());
    const b = await runAsTenant(2, () => service.listCategories());
    expect(a).toEqual(b);
    expect(a.map((c) => c.code)).toEqual(['DOSSIER', 'TYPE_DOCUMENT']);
  });

  it('la liste des éléments ne contient que ceux du tenant', async () => {
    const a = await runAsTenant(1, () => service.listItems('DOSSIER'));
    expect(a.map((i) => i.label)).toEqual(['Dossier A']);
    const b = await runAsTenant(2, () => service.listItems('TYPE_DOCUMENT'));
    expect(b.map((i) => i.label)).toEqual(['Type B']);
  });

  it('un élément d un autre tenant ne produit aucune feuille, comme un id inexistant', async () => {
    const crossed = () => runAsTenant(1, () => service.generate('DOSSIER', [2]));
    const missing = () => runAsTenant(1, () => service.generate('DOSSIER', [999]));
    await expect(crossed()).rejects.toThrow(BadRequestException);
    await expect(missing()).rejects.toThrow(BadRequestException);
    const e1 = await crossed().catch((e: Error) => e.message);
    const e2 = await missing().catch((e: Error) => e.message);
    expect(e1).toBe(e2);
    expect(composeMock).not.toHaveBeenCalled();
  });

  it('seuls les éléments du tenant figurent dans le PDF généré', async () => {
    await runAsTenant(1, () => service.generate('DOSSIER', [1, 2]));
    const sheets = composeMock.mock.calls[0][0] as Array<{ itemLabel: string }>;
    expect(sheets.map((s) => s.itemLabel)).toEqual(['Dossier A']);
  });
});
