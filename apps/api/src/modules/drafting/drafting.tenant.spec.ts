import { HttpException, NotFoundException, type ExecutionContext } from '@nestjs/common';
import { GED_DRAFT_RATE_LIMIT_PER_MINUTE } from '@archivage/types';
import { getTenantContext, runAsTenant } from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import type { DocumentsService } from '../documents/documents.service';
import type { PrismaService } from '../prisma/prisma.service';
import { DraftingContextService } from './drafting-context.service';
import { DraftingRateLimitGuard } from './drafting-rate-limit.guard';

const A = 1;
const B = 2;
const userA: AuthUser = { userId: 7, username: 'a', isAdmin: false, userGroupId: 70, tenantId: A };

type Row = { documentId: number; tenantId: number; dossierId: number | null; label: string };

/** Faux client : ne voit que les lignes du tenant du contexte, et consigne le tenant de chaque requête. */
function setup() {
  const docs: Row[] = [
    { documentId: 10, tenantId: A, dossierId: 100, label: 'Doc A' },
    { documentId: 20, tenantId: B, dossierId: 200, label: 'Doc B' },
  ];
  const dossiers = [
    { dossierId: 100, tenantId: A },
    { dossierId: 200, tenantId: B },
  ];
  const seen: Array<{ model: string; tenantId: number | undefined }> = [];
  const tid = (model: string) => {
    const tenantId = getTenantContext()?.tenantId;
    seen.push({ model, tenantId });
    if (tenantId === undefined) throw new Error('contexte tenant requis');
    return tenantId;
  };
  const prisma = {
    document: {
      findMany: jest.fn(async (args: { where: { documentId?: { in: number[] }; dossierId?: number } }) => {
        const t = tid('document');
        return docs
          .filter((d) => d.tenantId === t)
          .filter((d) => !args.where.documentId || args.where.documentId.in.includes(d.documentId))
          .filter((d) => args.where.dossierId === undefined || d.dossierId === args.where.dossierId)
          .map((d) => ({ documentId: d.documentId, label: d.label, documentDate: null, cote: null, overview: null, documentType: null, dossier: null }));
      }),
    },
    dossier: {
      findFirst: jest.fn(async (args: { where: { dossierId: number } }) => {
        const t = tid('dossier');
        return dossiers.find((d) => d.tenantId === t && d.dossierId === args.where.dossierId) ?? null;
      }),
    },
    gedDocumentChunk: {
      findMany: jest.fn(async () => {
        tid('gedDocumentChunk');
        return [];
      }),
    },
  } as unknown as PrismaService;
  // Droit d'accès : document du tenant courant seulement (comme la lecture réelle, cloisonnée).
  const canAccess = jest.fn(async (id: number) => {
    const t = tid('canAccess');
    return docs.some((d) => d.documentId === id && d.tenantId === t);
  });
  const service = new DraftingContextService(prisma, { canAccess } as unknown as DocumentsService);
  return { service, seen, prisma };
}

describe('DraftingContextService : isolation des tenants', () => {
  it('un document d’un autre tenant : même 404 qu’un document inexistant', async () => {
    const { service } = setup();
    const cross = await runAsTenant(A, () => service.load({ contextDocumentIds: [20] }, userA)).catch((e) => e);
    const missing = await runAsTenant(A, () => service.load({ contextDocumentIds: [999] }, userA)).catch((e) => e);
    expect(cross).toBeInstanceOf(NotFoundException);
    expect(missing).toBeInstanceOf(NotFoundException);
    expect(cross.message).toBe(missing.message);
  });

  it('un dossier d’un autre tenant : même 404 qu’un dossier inexistant', async () => {
    const { service } = setup();
    const cross = await runAsTenant(A, () => service.load({ dossierId: 200 }, userA)).catch((e) => e);
    const missing = await runAsTenant(A, () => service.load({ dossierId: 999 }, userA)).catch((e) => e);
    expect(cross).toBeInstanceOf(NotFoundException);
    expect(cross.message).toBe(missing.message);
  });

  it('documents et dossier du tenant courant : contexte chargé, sans requête vers l’autre tenant', async () => {
    const { service, seen } = setup();
    const out = await runAsTenant(A, () => service.load({ contextDocumentIds: [10], dossierId: 100 }, userA));
    expect(out.map((d) => d.label)).toEqual(['Doc A']);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((s) => s.tenantId === A)).toBe(true);
    // Le tenant B lit son propre document, jamais celui de A.
    const userB = { ...userA, tenantId: B };
    const outB = await runAsTenant(B, () => service.load({ contextDocumentIds: [20] }, userB));
    expect(outB.map((d) => d.label)).toEqual(['Doc B']);
    await expect(runAsTenant(B, () => service.load({ contextDocumentIds: [10] }, userB))).rejects.toThrow(NotFoundException);
  });

  it('sans contexte tenant : aucune lecture ne passe', async () => {
    const { service } = setup();
    await expect(service.load({ contextDocumentIds: [10] }, userA)).rejects.toThrow();
  });
});

describe('DraftingRateLimitGuard : clé par tenant et appartenance', () => {
  const ctx = (user: AuthUser): ExecutionContext =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user }), getResponse: () => ({ setHeader: jest.fn() }) }),
    }) as unknown as ExecutionContext;

  it('deux tenants avec le même identifiant d’appartenance ont des compteurs distincts', () => {
    const guard = new DraftingRateLimitGuard();
    guard.clock = () => 1_000_000;
    const a: AuthUser = { ...userA, userId: 1, tenantId: A };
    const b: AuthUser = { ...userA, userId: 1, tenantId: B };
    for (let i = 0; i < GED_DRAFT_RATE_LIMIT_PER_MINUTE; i++) guard.canActivate(ctx(a));
    expect(() => guard.canActivate(ctx(a))).toThrow(HttpException);
    // B n'est pas pénalisé par la consommation de A.
    expect(guard.canActivate(ctx(b))).toBe(true);
    expect(guard.trackedKeys).toBe(2);
  });

  it('à défaut de tenant dans le jeton, le tenant du contexte sert de clé', () => {
    const guard = new DraftingRateLimitGuard();
    guard.clock = () => 1_000_000;
    const noTenant: AuthUser = { userId: 1, username: 'u', isAdmin: false, userGroupId: 1 };
    for (let i = 0; i < GED_DRAFT_RATE_LIMIT_PER_MINUTE; i++) runAsTenant(A, () => guard.canActivate(ctx(noTenant)));
    expect(() => runAsTenant(A, () => guard.canActivate(ctx(noTenant)))).toThrow(HttpException);
    expect(runAsTenant(B, () => guard.canActivate(ctx(noTenant)))).toBe(true);
  });
});
