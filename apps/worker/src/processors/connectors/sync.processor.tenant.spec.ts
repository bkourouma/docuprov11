// Cloisonnement des connecteurs côté worker : deux tenants A et B. Les traitements s'exécutent dans
// `runAsTenant` (rôle de l'enveloppe `tenantProcessor` de index.ts). Doublure de Prisma : chaque
// lecture imite l'extension du socle (filtre sur le tenant courant, toutes les lignes en contexte
// plateforme pour `connectorRoot`, refus hors contexte).
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import {
  ConnectorRegistry,
  type ConnectorDefinition,
  type SourceConnector,
} from '@archivage/connectors';
import {
  currentTenantId,
  isPlatformContext,
  runAsTenant,
  TenantContextMissingError,
} from '@archivage/db';

jest.mock('../../db', () => ({ prisma: {} }));
jest.mock('../seal-document', () => ({ sealFreshDocument: jest.fn() }));

import { FOLDER_NOT_ALLOWED_MESSAGE } from './connector-roots';
import {
  defaultTenantFileStore,
  runConnectorTick,
  runSyncJob,
  type ConnectorSyncProcessorDeps,
} from './sync.processor';
import { runWhatsappInbound, runWhatsappRefuse } from './whatsapp.processor';

const A = 2;
const B = 3;
const NOW = new Date('2026-12-18T12:00:00Z');
const abs = (p: string): string => path.resolve(p);

function connector(id: number, tenantId: number, partial: Record<string, unknown> = {}) {
  return {
    gedSourceConnectorId: id,
    tenantId,
    label: 'Marchés 2026',
    connectorType: 'fake',
    mode: 0,
    status: 1,
    config: null as unknown,
    credentialsEnc: null,
    credentialsKeyId: null,
    credentialsRef: null,
    changeToken: null,
    targetDossierId: null as number | null,
    isActive: true,
    lastSyncAt: null as Date | null,
    syncIntervalMinutes: 5 as number | null,
    ...partial,
  };
}

interface RootRow {
  tenantId: number;
  kind: string;
  value: string;
}

function world(opts: { roots?: RootRow[]; connectors?: ReturnType<typeof connector>[] } = {}) {
  const connectors = opts.connectors ?? [connector(1, A), connector(2, B)];
  const roots = opts.roots ?? [];
  const dossiers = [
    { dossierId: 12, tenantId: A },
    { dossierId: 13, tenantId: B },
  ];
  const groups = [
    { userGroupId: 5, tenantId: A },
    { userGroupId: 6, tenantId: B },
  ];
  const mine = <T extends { tenantId: number }>(rows: T[]): T[] =>
    rows.filter((r) => r.tenantId === currentTenantId());
  const prisma = {
    gedSourceConnector: {
      findUnique: jest.fn(async ({ where }: { where: { gedSourceConnectorId: number } }) =>
        mine(connectors).find((c) => c.gedSourceConnectorId === where.gedSourceConnectorId) ?? null,
      ),
      findMany: jest.fn(async () =>
        mine(connectors).map((c) => ({
          gedSourceConnectorId: c.gedSourceConnectorId,
          lastSyncAt: c.lastSyncAt,
          syncIntervalMinutes: c.syncIntervalMinutes,
        })),
      ),
      update: jest.fn(async () => ({})),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    gedSourceSyncRun: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async () => ({ gedSourceSyncRunId: 77n })),
      update: jest.fn(async () => ({})),
    },
    gedSourceItem: {
      findUnique: jest.fn(async () => null),
      update: jest.fn(async () => ({})),
    },
    gedAiSetting: { findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null) },
    connectorRoot: {
      findMany: jest.fn(async (args: { where?: { kind?: string } }) =>
        (isPlatformContext() ? roots : mine(roots)).filter(
          (r) => args.where?.kind === undefined || r.kind === args.where.kind,
        ),
      ),
    },
    dossier: {
      findFirst: jest.fn(async ({ where }: { where: { dossierId: number } }) => {
        const d = mine(dossiers).find((x) => x.dossierId === where.dossierId);
        return d ? { dossierId: d.dossierId } : null;
      }),
    },
    appUserGroup: {
      findMany: jest.fn(async ({ where }: { where: { userGroupId: { in: number[] } } }) =>
        mine(groups)
          .filter((g) => where.userGroupId.in.includes(g.userGroupId))
          .map((g) => ({ userGroupId: g.userGroupId })),
      ),
    },
  };
  return { prisma, connectors };
}

function registryFor(type: string, seen: { ctx?: any; built?: number } = {}) {
  const registry = new ConnectorRegistry();
  const def: ConnectorDefinition = {
    type,
    label: type,
    description: 'test',
    supportedModes: [0, 1, 2],
    configFields: [],
    credentialFields: [],
    configSchema: z.object({}).passthrough(),
    credentialsSchema: z.record(z.string()),
    assertConfigSafe: async () => undefined,
    create: (ctx) => {
      seen.ctx = ctx;
      seen.built = (seen.built ?? 0) + 1;
      return {
        type,
        authenticate: async () => undefined,
        listChanges: async () => ({ items: [], deletedExternalIds: [], nextToken: 'n', hasMore: false }),
        fetchFile: async () => ({ bytes: Buffer.alloc(0) }),
        readOriginAcl: async () => null,
        close: async () => undefined,
      } as SourceConnector;
    },
  };
  registry.register(def);
  return registry;
}

function deps(
  prisma: unknown,
  registry: ConnectorRegistry,
  env: NodeJS.ProcessEnv = {},
): ConnectorSyncProcessorDeps & { createFileStore: jest.Mock; syncQueue: { add: jest.Mock } } {
  return {
    prisma: prisma as never,
    createFileStore: jest.fn(() => ({ write: jest.fn() })),
    archivesPath: abs('/coffre'),
    aiQueue: null,
    syncQueue: { add: jest.fn(async () => undefined) },
    registry,
    env,
    now: () => NOW,
    log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  };
}

describe('tick : un tenant à la fois', () => {
  it('n’enfile que les connecteurs échus du tenant courant', async () => {
    const { prisma } = world();
    const d = deps(prisma, registryFor('fake'));
    await expect(runAsTenant(A, () => runConnectorTick(d))).resolves.toEqual({ enqueued: 1 });
    expect(d.syncQueue.add.mock.calls.map((c) => c[1].connectorId)).toEqual([1]);
    d.syncQueue.add.mockClear();
    await expect(runAsTenant(B, () => runConnectorTick(d))).resolves.toEqual({ enqueued: 1 });
    expect(d.syncQueue.add.mock.calls.map((c) => c[1].connectorId)).toEqual([2]);
  });

  it('hors contexte tenant : refusé, rien n’est lu', async () => {
    const { prisma } = world();
    const d = deps(prisma, registryFor('fake'));
    await expect(runConnectorTick(d)).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(prisma.gedSourceConnector.findMany).not.toHaveBeenCalled();
  });
});

describe('sync : connecteur, fichiers et racines du tenant du job', () => {
  it('connecteur d’un autre tenant : ignoré comme inconnu, rien n’est écrit', async () => {
    const { prisma } = world();
    const seen: { built?: number } = {};
    const d = deps(prisma, registryFor('fake', seen));
    await expect(
      runAsTenant(A, () => runSyncJob({ connectorId: 2, trigger: 'manual' }, d)),
    ).resolves.toEqual({ skipped: 'unknown_connector' });
    expect(prisma.gedSourceConnector.update).not.toHaveBeenCalled();
    expect(prisma.gedSourceSyncRun.create).not.toHaveBeenCalled();
    expect(seen.built).toBeUndefined();
  });

  it('coffre par défaut : le tenant 1 et le tenant 2 écrivent dans des dossiers distincts', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'coffre-tenants-'));
    try {
      const one = await defaultTenantFileStore(root, 1).write(10, '.pdf', Buffer.from('a'));
      const two = await defaultTenantFileStore(root, 2).write(10, '.pdf', Buffer.from('b'));
      expect(one).toBe(path.join(root, '1', '10.pdf'));
      expect(two).toBe(path.join(root, '2', '10.pdf'));
      expect((await readdir(root)).sort()).toEqual(['1', '2']);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it('coffre du tenant : ARCHIVES_PATH/<tenantId>', async () => {
    const { prisma } = world();
    const d = deps(prisma, registryFor('fake'));
    await runAsTenant(B, () => runSyncJob({ connectorId: 2, trigger: 'manual' }, d));
    expect(d.createFileStore).toHaveBeenCalledWith(abs('/coffre'), B);
  });

  it('env du connecteur : racines et hôtes du tenant, jamais la liste du processus (hors tenant 1)', async () => {
    const { prisma } = world({
      roots: [
        { tenantId: A, kind: 'folder', value: abs('/srv/a') },
        { tenantId: A, kind: 'host', value: '10.20.0.5' },
        { tenantId: B, kind: 'folder', value: abs('/srv/b') },
      ],
    });
    const env = {
      GED_CONNECTOR_FS_ROOTS: abs('/srv/historique'),
      GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS: '10.99.0.1',
    };
    const seenA: { ctx?: any } = {};
    await runAsTenant(A, () =>
      runSyncJob({ connectorId: 1, trigger: 'manual' }, deps(prisma, registryFor('fake', seenA), env)),
    );
    expect(seenA.ctx.deps.env.GED_CONNECTOR_FS_ROOTS).toBe(abs('/srv/a'));
    expect(seenA.ctx.deps.env.GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).toBe('10.20.0.5');
    expect(seenA.ctx.deps.env.ARCHIVES_PATH).toBe(abs('/coffre'));

    const seenB: { ctx?: any } = {};
    await runAsTenant(B, () =>
      runSyncJob({ connectorId: 2, trigger: 'manual' }, deps(prisma, registryFor('fake', seenB), env)),
    );
    expect(seenB.ctx.deps.env.GED_CONNECTOR_FS_ROOTS).toBe(abs('/srv/b'));
    expect(seenB.ctx.deps.env.GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).toBe('');
  });

  it('IMAP : la liste d’hôtes internes transmise au paquet est celle du tenant du job', async () => {
    const { prisma } = world({ roots: [{ tenantId: A, kind: 'host', value: '10.20.0.5' }] });
    const seenA: { ctx?: any } = {};
    await runAsTenant(A, () =>
      runSyncJob({ connectorId: 1, trigger: 'manual' }, deps(prisma, registryFor('fake', seenA))),
    );
    const seenB: { ctx?: any } = {};
    await runAsTenant(B, () =>
      runSyncJob({ connectorId: 2, trigger: 'manual' }, deps(prisma, registryFor('fake', seenB))),
    );
    // Plus de fabrique IMAP injectée : le paquet lit la liste dans l'env du tenant.
    expect(seenA.ctx.deps.imap).toBeUndefined();
    expect(seenB.ctx.deps.imap).toBeUndefined();
    expect(seenA.ctx.deps.env.GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).toBe('10.20.0.5');
    expect(seenB.ctx.deps.env.GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).toBe('');
  });

  it('dossier partagé qui recouvre la racine d’un autre tenant : refusé au démarrage, message neutre', async () => {
    const { prisma } = world({
      roots: [
        { tenantId: A, kind: 'folder', value: abs('/srv/commun') },
        { tenantId: B, kind: 'folder', value: abs('/srv/commun/b') },
      ],
      connectors: [
        connector(1, A, { connectorType: 'filesystem', config: { rootPath: abs('/srv/commun') } }),
      ],
    });
    const seen: { built?: number } = {};
    const d = deps(prisma, registryFor('filesystem', seen));
    await expect(
      runAsTenant(A, () => runSyncJob({ connectorId: 1, trigger: 'manual' }, d)),
    ).resolves.toEqual({ skipped: 'setup_error', message: FOLDER_NOT_ALLOWED_MESSAGE });
    expect(seen.built).toBeUndefined();
    expect(prisma.gedSourceSyncRun.create).not.toHaveBeenCalled();
  });

  it('R1 : dossier cible ou groupe de droits d’un autre tenant => non démarré', async () => {
    for (const patch of [
      { targetDossierId: 13 },
      { config: { rights: { principalMap: {}, fallbackUserGroupIds: [6] } } },
    ]) {
      const { prisma } = world({ connectors: [connector(1, A, patch)] });
      const seen: { built?: number } = {};
      const res = await runAsTenant(A, () =>
        runSyncJob({ connectorId: 1, trigger: 'manual' }, deps(prisma, registryFor('fake', seen))),
      );
      expect(res).toMatchObject({ skipped: 'setup_error' });
      expect(seen.built).toBeUndefined();
      expect(prisma.gedSourceSyncRun.create).not.toHaveBeenCalled();
    }
    // Les mêmes références, dans leur tenant : acceptées.
    const { prisma } = world({
      connectors: [
        connector(1, A, {
          targetDossierId: 12,
          config: { rights: { principalMap: {}, fallbackUserGroupIds: [5] } },
        }),
      ],
    });
    const res = await runAsTenant(A, () =>
      runSyncJob({ connectorId: 1, trigger: 'manual' }, deps(prisma, registryFor('fake'))),
    );
    expect(res).not.toMatchObject({ skipped: expect.anything() });
  });
});

describe('WhatsApp : job d’un connecteur d’un autre tenant', () => {
  it('inbound et refus : ignorés comme connecteur inconnu, rien n’est lu ni écrit au-delà', async () => {
    const { prisma } = world({ connectors: [connector(9, B, { connectorType: 'whatsapp' })] });
    const d = {
      prisma: prisma as never,
      createFileStore: jest.fn(),
      archivesPath: abs('/coffre'),
      aiQueue: null,
      env: {},
      now: () => NOW,
      log: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
    };
    await expect(
      runAsTenant(A, () => runWhatsappInbound({ connectorId: 9, itemId: '1' }, d)),
    ).resolves.toEqual({ skipped: 'unknown_connector' });
    await expect(
      runAsTenant(A, () =>
        runWhatsappRefuse({ connectorId: 9, to: '221771234567', reason: 'unknown_sender' }, d),
      ),
    ).resolves.toEqual({ skipped: 'unknown_connector' });
    expect(prisma.gedSourceItem.findUnique).not.toHaveBeenCalled();
    expect(prisma.gedSourceItem.update).not.toHaveBeenCalled();
    expect(d.createFileStore).not.toHaveBeenCalled();
  });

  it('hors contexte tenant : refusé', async () => {
    const { prisma } = world();
    await expect(
      runWhatsappInbound(
        { connectorId: 9, itemId: '1' },
        { prisma: prisma as never, archivesPath: abs('/coffre'), aiQueue: null },
      ),
    ).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(prisma.gedSourceConnector.findUnique).not.toHaveBeenCalled();
  });
});
