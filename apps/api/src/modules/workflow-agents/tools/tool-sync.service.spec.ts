import {
  Prisma,
  isPlatformContext,
  runAsTenant,
  TenantViolationError,
  type DmmfDatamodelLike,
} from '@archivage/db';
import { createFakeClient, InMemoryDb } from '../../../common/tenant/in-memory-prisma.fake';
import type { PrismaService } from '../../prisma/prisma.service';
import { createBaseTools } from './base-tools';
import { toolRegistryProvider } from './tools.provider';
import { WfToolSyncService } from './tool-sync.service';
import { WfToolRegistry } from './tool-registry';

/** Faux `wf_tool` en mémoire : reproduit la sémantique de l'upsert (create vs update) et note le contexte. */
function fakePrisma() {
  const table = new Map<string, Record<string, unknown>>();
  const platformAtCall: boolean[] = [];
  const upsert = jest.fn(async (args: { where: { toolKey: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
    platformAtCall.push(isPlatformContext());
    const existing = table.get(args.where.toolKey);
    if (existing) Object.assign(existing, args.update);
    else table.set(args.where.toolKey, { isEnabled: true, ...args.create });
    return table.get(args.where.toolKey);
  });
  return { table, upsert, platformAtCall, prisma: { wfTool: { upsert } } as unknown as PrismaService };
}

function registry() {
  const r = new WfToolRegistry();
  createBaseTools({} as never).forEach((t) => r.register(t));
  return r;
}

describe('WfToolSyncService', () => {
  it('crée les cinq outils activés, avec leurs métadonnées', async () => {
    const { table, prisma } = fakePrisma();
    const svc = new WfToolSyncService(prisma, registry());
    await svc.onApplicationBootstrap();
    expect(table.size).toBe(5);
    expect(table.get('proposer_imputation')).toMatchObject({
      toolKey: 'proposer_imputation', sideEffect: 1, requiresValidation: true, isEnabled: true,
    });
    expect(table.get('lire_document')?.inputSchema).toMatchObject({ additionalProperties: false });
  });

  it('idempotent : deux synchronisations donnent le même état', async () => {
    const { table, prisma } = fakePrisma();
    const svc = new WfToolSyncService(prisma, registry());
    await svc.sync();
    const first = JSON.stringify([...table.entries()]);
    await svc.sync();
    expect(JSON.stringify([...table.entries()])).toBe(first);
    expect(table.size).toBe(5);
  });

  it('ne réactive JAMAIS un outil désactivé et n’envoie pas is_enabled', async () => {
    const { table, upsert, prisma } = fakePrisma();
    const svc = new WfToolSyncService(prisma, registry());
    await svc.sync();
    (table.get('lire_courrier') as Record<string, unknown>).isEnabled = false;
    (table.get('lire_courrier') as Record<string, unknown>).label = 'ancien libellé';
    await svc.sync();
    expect(table.get('lire_courrier')?.isEnabled).toBe(false);
    expect(table.get('lire_courrier')?.label).toBe('Lire un courrier');
    for (const [args] of upsert.mock.calls) expect(args.update).not.toHaveProperty('isEnabled');
  });

  it('une erreur est journalisée sans bloquer le démarrage', async () => {
    const upsert = jest.fn().mockRejectedValue(new Error('base indisponible : secret'));
    const svc = new WfToolSyncService({ wfTool: { upsert } } as unknown as PrismaService, registry());
    const errors: string[] = [];
    (svc as unknown as { logger: { error: (m: string) => void } }).logger = { error: (m) => errors.push(m) };
    await expect(svc.onApplicationBootstrap()).resolves.toBeUndefined();
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.join(' ')).not.toContain('secret');
  });

  it('continue avec les autres outils si un seul échoue', async () => {
    const { upsert, prisma, table } = fakePrisma();
    upsert.mockImplementationOnce(async () => {
      throw new Error('boom');
    });
    const svc = new WfToolSyncService(prisma, registry());
    (svc as unknown as { logger: { error: () => void } }).logger = { error: () => undefined };
    await expect(svc.sync()).resolves.toBe(4);
    expect(table.size).toBe(4);
  });
});

describe('WfToolSyncService : catalogue commun, contexte plateforme', () => {
  it('la synchronisation appelle le client en contexte plateforme explicite (démarrage, sans contexte)', async () => {
    const { platformAtCall, prisma } = fakePrisma();
    const svc = new WfToolSyncService(prisma, registry());
    expect(isPlatformContext()).toBe(false);
    await svc.onApplicationBootstrap();
    expect(platformAtCall).toHaveLength(5);
    expect(platformAtCall.every(Boolean)).toBe(true);
    expect(isPlatformContext()).toBe(false); // le contexte ne fuit pas après la synchronisation
  });

  it('refusée depuis un contexte tenant : aucune écriture, démarrage non bloqué', async () => {
    const { upsert, prisma } = fakePrisma();
    const svc = new WfToolSyncService(prisma, registry());
    await expect(runAsTenant(1, () => svc.sync())).rejects.toBeInstanceOf(TenantViolationError);
    const errors: string[] = [];
    (svc as unknown as { logger: { error: (m: string) => void } }).logger = { error: (m) => errors.push(m) };
    await expect(runAsTenant(1, () => svc.onApplicationBootstrap())).resolves.toBeUndefined();
    expect(upsert).not.toHaveBeenCalled();
    expect(errors).toHaveLength(1);
  });

  it('réussit sur une base sans aucun tenant (extension réelle, catalogue commun)', async () => {
    const datamodel = Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike;
    const db = new InMemoryDb(datamodel as never);
    const client = createFakeClient(db, datamodel as never);
    expect(db.rows('Tenant')).toHaveLength(0);
    const svc = new WfToolSyncService(client as unknown as PrismaService, registry());
    await expect(svc.sync()).resolves.toBe(5);
    expect(db.rows('WfTool')).toHaveLength(5);
    expect(db.rows('WfTool').every((r) => !('tenantId' in r))).toBe(true);
    await expect(svc.sync()).resolves.toBe(5); // idempotent
    expect(db.rows('WfTool')).toHaveLength(5);
  });

  it('extension réelle : en contexte tenant, l’écriture du catalogue commun serait refusée', async () => {
    const datamodel = Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike;
    const db = new InMemoryDb(datamodel as never);
    const client = createFakeClient(db, datamodel as never) as unknown as PrismaService;
    await expect(
      runAsTenant(1, () =>
        client.wfTool.upsert({ where: { toolKey: 'x' }, create: { toolKey: 'x', label: 'x' }, update: {} }),
      ),
    ).rejects.toBeInstanceOf(TenantViolationError);
    expect(db.rows('WfTool')).toHaveLength(0);
  });
});

describe('toolRegistryProvider', () => {
  it('construit le registre avec les cinq outils à partir du port de données', () => {
    const factory = (toolRegistryProvider as { useFactory: (d: unknown) => WfToolRegistry }).useFactory;
    const reg = factory({});
    expect(reg.list().map((t) => t.key)).toHaveLength(5);
  });
});
