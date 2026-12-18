// Cloisonnement des connecteurs GED par tenant : deux tenants A et B aux données semblables.
// Doublure de Prisma : chaque lecture/écriture imite l'extension du socle (filtre sur le tenant
// courant, refus hors contexte ; racines de tous les tenants en contexte plateforme). Le filtrage
// réel est celui de l'extension (`@archivage/db`), testé dans son paquet.
import path from 'node:path';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import {
  ConnectorRegistry,
  filesystemConnector,
  type ConnectorDefinition,
  type FsProvider,
  type SourceConnector,
} from '@archivage/connectors';
import { currentTenantId, isPlatformContext, runAsTenant } from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import { ConnectorsService } from './connectors.service';

const A = 1;
const B = 2;
const SANS_RACINE = 9;
const abs = (p: string): string => path.resolve(p);

const adminA: AuthUser = { userId: 10, username: 'admin-a', isAdmin: true, userGroupId: 5 };
const adminB: AuthUser = { userId: 20, username: 'admin-b', isAdmin: true, userGroupId: 6 };

/** Chaque méthode du service s'exécute dans le contexte du tenant (rôle du middleware en API). */
function inTenant<T extends object>(target: T, tenantId: number): T {
  return new Proxy(target, {
    get(t, p, r) {
      const v = Reflect.get(t, p, r) as unknown;
      return typeof v === 'function'
        ? (...args: unknown[]) =>
            runAsTenant(tenantId, () => (v as (...a: unknown[]) => unknown).apply(t, args))
        : v;
    },
  });
}

const fakeConnector: SourceConnector = {
  type: 'fake',
  authenticate: async () => undefined,
  listChanges: async () => ({ items: [], deletedExternalIds: [], nextToken: null, hasMore: false }),
  fetchFile: jest.fn(),
  readOriginAcl: jest.fn(),
  close: async () => undefined,
};

const fakeDef: ConnectorDefinition = {
  type: 'fake',
  label: 'Factice',
  description: 'test',
  supportedModes: [0, 1, 2],
  configFields: [],
  credentialFields: [],
  configSchema: z.object({}).passthrough(),
  credentialsSchema: z.record(z.string()),
  assertConfigSafe: async () => undefined,
  create: () => fakeConnector,
};

/** Type `imap` simulé : seule la garde propre au tenant est en jeu (aucun réseau). */
const imapDef: ConnectorDefinition = {
  ...fakeDef,
  type: 'imap',
  label: 'IMAP factice',
  configSchema: z.object({ host: z.string() }).strict(),
};

/** Système de fichiers simulé : chemins réels identiques aux chemins saisis. */
const fsProvider: FsProvider = {
  walk: async () => [],
  readFile: async () => Buffer.alloc(0),
  realpath: async (p: string) => path.resolve(p),
};

const iso = new Date('2026-12-01T00:00:00Z');

function connectorRow(id: number, tenantId: number, partial: Record<string, unknown> = {}) {
  return {
    gedSourceConnectorId: id,
    tenantId,
    label: 'Marchés 2026',
    connectorType: 'fake',
    mode: 0,
    status: 1,
    config: { rights: { principalMap: {}, fallbackUserGroupIds: [tenantId === A ? 5 : 6] } },
    credentialsEnc: null,
    credentialsKeyId: null,
    credentialsRef: null,
    credentialsExpiresAt: null,
    changeToken: null,
    syncIntervalMinutes: null,
    targetDossierId: null,
    lastSyncAt: null,
    lastSuccessAt: null,
    lastError: null,
    isActive: true,
    createdBy: 5,
    createdAt: iso,
    updatedAt: iso,
    ...partial,
  };
}

interface Roots {
  tenantId: number;
  kind: string;
  value: string;
}

function world(roots: Roots[] = []) {
  const connectors = [connectorRow(1, A), connectorRow(2, B)];
  const groups = [
    { userGroupId: 5, tenantId: A },
    { userGroupId: 6, tenantId: B },
  ];
  const dossiers = [
    { dossierId: 12, tenantId: A },
    { dossierId: 13, tenantId: B },
  ];
  const items = [
    {
      gedSourceItemId: 100n,
      tenantId: A,
      connectorId: 1,
      externalId: 'x.pdf',
      originUrl: null,
      originPath: 'x.pdf',
      name: 'x.pdf',
      mimeType: null,
      byteLength: null,
      originAuthor: null,
      originCreatedAt: null,
      originModifiedAt: null,
      contentHash: null,
      originAcl: null,
      state: 6,
      documentId: null,
      duplicateOfId: 200n,
      errorMessage: null,
      firstSeenAt: iso,
      lastSeenAt: iso,
      // Original rattaché à un élément d'un autre tenant : l'`include` n'est pas filtré par l'extension.
      duplicateOf: { gedSourceItemId: 200n, name: 'b.pdf', connectorId: 2, tenantId: B },
    },
  ];
  const mine = <T extends { tenantId: number }>(rows: T[]): T[] =>
    rows.filter((r) => r.tenantId === currentTenantId());
  let nextId = 50;
  const prisma = {
    gedSourceConnector: {
      findUnique: jest.fn(async ({ where }: { where: { gedSourceConnectorId: number } }) =>
        mine(connectors).find((c) => c.gedSourceConnectorId === where.gedSourceConnectorId) ?? null,
      ),
      findMany: jest.fn(async () => mine(connectors)),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = connectorRow(nextId++, currentTenantId(), data);
        connectors.push(row);
        return row;
      }),
      update: jest.fn(
        async ({ where, data }: { where: { gedSourceConnectorId: number }; data: object }) => {
          const row = mine(connectors).find((c) => c.gedSourceConnectorId === where.gedSourceConnectorId);
          if (!row) throw Object.assign(new Error('introuvable'), { code: 'P2025' });
          return Object.assign(row, data);
        },
      ),
      updateMany: jest.fn(async () => ({ count: 0 })),
    },
    appUserGroup: {
      findMany: jest.fn(async ({ where }: { where: { userGroupId: { in: number[] } } }) =>
        mine(groups)
          .filter((g) => where.userGroupId.in.includes(g.userGroupId))
          .map((g) => ({ userGroupId: g.userGroupId })),
      ),
    },
    dossier: {
      findUnique: jest.fn(async ({ where }: { where: { dossierId: number } }) => {
        const d = mine(dossiers).find((x) => x.dossierId === where.dossierId);
        return d ? { dossierId: d.dossierId } : null;
      }),
    },
    gedSourceSyncRun: {
      findFirst: jest.fn(async () => null),
      findMany: jest.fn(async () => []),
    },
    gedSourceItem: {
      findMany: jest.fn(async () => mine(items)),
      count: jest.fn(async () => mine(items).length),
      findFirst: jest.fn(
        async ({ where }: { where: { gedSourceItemId: bigint; connectorId: number } }) =>
          mine(items).find(
            (i) => i.gedSourceItemId === where.gedSourceItemId && i.connectorId === where.connectorId,
          ) ?? null,
      ),
    },
    connectorRoot: {
      findMany: jest.fn(async (args: { where?: { kind?: string } }) =>
        (isPlatformContext() ? roots : mine(roots)).filter(
          (r) => args.where?.kind === undefined || r.kind === args.where.kind,
        ),
      ),
    },
  };
  const audit = { dataChange: jest.fn(async () => undefined) };
  const queue = { add: jest.fn(async () => ({ id: 'j' })), getJob: jest.fn(async () => undefined) };
  const registry = new ConnectorRegistry();
  registry.register(fakeDef);
  registry.register(imapDef);
  registry.register(filesystemConnector);
  const raw = new ConnectorsService(prisma as never, audit as never, registry, queue as never, {
    env: { ARCHIVES_PATH: abs('/coffre') },
    deps: { fs: fsProvider },
  });
  return {
    prisma,
    queue,
    connectors,
    a: inTenant(raw, A),
    b: inTenant(raw, B),
    none: inTenant(raw, SANS_RACINE),
  };
}

/** Message d'une erreur attendue (la réponse doit être identique à celle d'un élément inexistant). */
async function failure(p: Promise<unknown>): Promise<{ type: unknown; message: string }> {
  const err = await p.then(
    () => {
      throw new Error('aucune erreur');
    },
    (e: unknown) => e,
  );
  return { type: (err as object).constructor, message: (err as Error).message };
}

describe('ConnectorsService — cloisonnement par tenant', () => {
  it('liste : chaque tenant ne voit que ses connecteurs', async () => {
    const w = world();
    expect((await w.a.list()).map((c) => c.gedSourceConnectorId)).toEqual([1]);
    expect((await w.b.list()).map((c) => c.gedSourceConnectorId)).toEqual([2]);
  });

  it('lecture, mise à jour, (dés)activation d’un connecteur de B depuis A : « introuvable » identique', async () => {
    const w = world();
    const inexistant = await failure(w.a.get(999));
    expect(inexistant.type).toBe(NotFoundException);
    for (const p of [
      w.a.get(2),
      w.a.update(2, { label: 'piraté' }, adminA),
      w.a.deactivate(2, adminA),
      w.a.activate(2, adminA),
      w.a.listRuns(2, {}),
      w.a.listItems(2, {}),
      w.a.getItem(2, 200),
    ]) {
      expect(await failure(p)).toEqual(inexistant);
    }
    expect(w.prisma.gedSourceConnector.update).not.toHaveBeenCalled();
    expect(w.connectors.find((c) => c.gedSourceConnectorId === 2)?.label).toBe('Marchés 2026');
  });

  it('test de connexion et synchronisation d’un connecteur de B depuis A : introuvables, rien d’enfilé', async () => {
    const w = world();
    const inexistant = await failure(w.a.testConnection(999));
    expect(await failure(w.a.testConnection(2))).toEqual(inexistant);
    expect(await failure(w.a.requestSync(2, adminA))).toEqual(await failure(w.a.requestSync(999, adminA)));
    expect(w.queue.add).not.toHaveBeenCalled();

    await expect(w.a.requestSync(1, adminA)).resolves.toEqual({ queued: true });
    expect(w.queue.add).toHaveBeenCalledTimes(1);
  });

  it('même libellé dans deux tenants : les deux créations réussissent', async () => {
    const w = world();
    const create = { label: 'Marchés 2026', connectorType: 'fake', mode: 0 as const, config: {} };
    await expect(w.a.create(create, adminA)).resolves.toMatchObject({ label: 'Marchés 2026' });
    await expect(w.b.create(create, adminB)).resolves.toMatchObject({ label: 'Marchés 2026' });
  });

  it('R1 : dossier cible ou groupe de droits de B refusés comme inexistants', async () => {
    const w = world();
    const base = { label: 'x', connectorType: 'fake', mode: 0 as const, config: {} };
    const dossierB = await failure(w.a.create({ ...base, targetDossierId: 13 }, adminA));
    expect(dossierB).toEqual(await failure(w.a.create({ ...base, targetDossierId: 999 }, adminA)));
    expect(dossierB.type).toBe(BadRequestException);

    const groupB = await failure(
      w.a.create(
        { ...base, config: { rights: { principalMap: {}, fallbackUserGroupIds: [6] } } },
        adminA,
      ),
    );
    expect(groupB.type).toBe(BadRequestException);
    expect(groupB.message).toContain('6');
    await expect(w.a.update(1, { targetDossierId: 13 }, adminA)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(w.prisma.gedSourceConnector.create).not.toHaveBeenCalled();
    expect(w.prisma.gedSourceConnector.update).not.toHaveBeenCalled();
  });

  it('élément : l’original d’un doublon appartenant à un autre tenant n’est jamais montré', async () => {
    const w = world();
    await expect(w.a.getItem(1, 100)).resolves.toMatchObject({ duplicateOf: null });
  });
});

describe('ConnectorsService — racines de dossiers partagés par tenant (FR-058)', () => {
  const fs = (rootPath: string) => ({
    label: 'Partage',
    connectorType: 'filesystem',
    mode: 0 as const,
    config: { rootPath },
  });

  it('dossier dans les racines du tenant : accepté ; dans celles d’un autre : refusé (même message qu’hors racine)', async () => {
    const w = world([
      { tenantId: A, kind: 'folder', value: abs('/srv/a') },
      { tenantId: B, kind: 'folder', value: abs('/srv/b') },
    ]);
    await expect(w.a.create(fs(abs('/srv/a/scans')), adminA)).resolves.toBeDefined();
    const chezB = await failure(w.a.create(fs(abs('/srv/b/x')), adminA));
    const ailleurs = await failure(w.a.create(fs(abs('/srv/autre')), adminA));
    expect(chezB.type).toBe(BadRequestException);
    expect(chezB).toEqual(ailleurs);
  });

  it('racine d’un autre tenant imbriquée dans la sienne : ni dedans, ni autour', async () => {
    const w = world([
      { tenantId: A, kind: 'folder', value: abs('/srv/commun') },
      { tenantId: B, kind: 'folder', value: abs('/srv/commun/b') },
    ]);
    const ailleurs = await failure(w.a.create(fs(abs('/srv/autre')), adminA));
    expect(await failure(w.a.create(fs(abs('/srv/commun/b/x')), adminA))).toEqual(ailleurs);
    expect(await failure(w.a.create(fs(abs('/srv/commun')), adminA))).toEqual(ailleurs);
    await expect(w.a.create(fs(abs('/srv/commun/a')), adminA)).resolves.toBeDefined();
  });

  it('tenant sans racine : tout dossier partagé refusé', async () => {
    const w = world([{ tenantId: A, kind: 'folder', value: abs('/srv/a') }]);
    const err = await failure(w.none.create(fs(abs('/srv/a/x')), adminA));
    expect(err.type).toBe(BadRequestException);
  });

  it('le coffre reste refusé même s’il est sous une racine du tenant', async () => {
    const w = world([{ tenantId: A, kind: 'folder', value: abs('/') }]);
    const err = await failure(w.a.create(fs(abs('/coffre/1')), adminA));
    expect(err.type).toBe(BadRequestException);
    expect(err.message).toContain('ARCHIVES_PATH');
  });
});

describe('ConnectorsService — hôtes internes autorisés par tenant (SSRF)', () => {
  const imap = (host: string) => ({
    label: 'Courriel',
    connectorType: 'imap',
    mode: 0 as const,
    config: { host },
  });
  const roots: Roots[] = [{ tenantId: A, kind: 'host', value: '10.20.0.5' }];

  it('hôte interne : accepté pour le tenant qui le déclare, refusé pour un autre et sans autorisation', async () => {
    const w = world(roots);
    await expect(w.a.create(imap('10.20.0.5'), adminA)).resolves.toBeDefined();
    const chezB = await failure(w.b.create(imap('10.20.0.5'), adminB));
    expect(chezB.type).toBe(BadRequestException);
    const sansAutorisation = await failure(w.none.create(imap('10.20.0.5'), adminA));
    expect(sansAutorisation.type).toBe(BadRequestException);
    expect(w.prisma.gedSourceConnector.create).toHaveBeenCalledTimes(1);
  });

  it('test de connexion : la garde est relue pour le tenant (hôte retiré => refus)', async () => {
    const w = world([]);
    w.connectors.push(
      connectorRow(70, A, {
        connectorType: 'imap',
        config: { host: '10.20.0.5', rights: { principalMap: {}, fallbackUserGroupIds: [5] } },
      }),
    );
    const res = await w.a.testConnection(70);
    expect(res.ok).toBe(false);
  });
});
