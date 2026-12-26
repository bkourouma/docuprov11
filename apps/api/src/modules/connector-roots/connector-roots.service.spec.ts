import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import * as path from 'node:path';
import { runAsTenant } from '@archivage/db';
import { normalizeFolderRoot } from './connector-root-path';
import { ConnectorRootsService, CONNECTOR_ROOT_LOCK } from './connector-roots.service';
import type { OperatorActor } from '../platform/platform-actor';

/** Coffre résolu comme le service le fait (dépend de la plateforme : lettre de volume sous Windows). */
const VAULT = path.resolve('/srv/archives');
const VAULT_N = normalizeFolderRoot(VAULT);
const actor: OperatorActor = { accountId: 9, label: 'Exploitant' };

interface Row {
  connectorRootId: number;
  tenantId: number;
  kind: string;
  value: string;
  label: string | null;
  createdAt: Date;
}

function setup(opts: { vault?: string | undefined; realpath?: (p: string) => string; tenants?: number[] } = {}) {
  const rows: Row[] = [];
  let seq = 0;
  const tenants = opts.tenants ?? [1, 2];
  const events: string[] = [];
  const matches = (r: Row, where: Record<string, unknown> | undefined): boolean => {
    if (!where) return true;
    return Object.entries(where).every(([k, v]) => {
      const cur = r[k as keyof Row];
      if (v && typeof v === 'object' && 'not' in (v as object)) return cur !== (v as { not: unknown }).not;
      return cur === v;
    });
  };
  const connectorRoot = {
    findMany: jest.fn(({ where }: { where?: Record<string, unknown> }) =>
      Promise.resolve(rows.filter((r) => matches(r, where)).map((r) => ({ ...r }))),
    ),
    findUnique: jest.fn(({ where }: { where: { connectorRootId?: number; kind_value?: { kind: string; value: string } } }) =>
      Promise.resolve(
        rows.find((r) =>
          where.connectorRootId !== undefined
            ? r.connectorRootId === where.connectorRootId
            : r.kind === where.kind_value?.kind && r.value === where.kind_value?.value,
        ) ?? null,
      ),
    ),
    create: jest.fn(({ data }: { data: Omit<Row, 'connectorRootId' | 'createdAt'> }) => {
      const row: Row = { ...data, connectorRootId: ++seq, createdAt: new Date('2026-12-18T00:00:00Z') };
      rows.push(row);
      events.push('create');
      return Promise.resolve({ ...row });
    }),
    deleteMany: jest.fn(({ where }: { where: { connectorRootId: number } }) => {
      const index = rows.findIndex((r) => r.connectorRootId === where.connectorRootId);
      if (index >= 0) rows.splice(index, 1);
      return Promise.resolve({ count: index >= 0 ? 1 : 0 });
    }),
  };
  const prisma: Record<string, unknown> = {
    connectorRoot,
    tenant: {
      findUnique: jest.fn(({ where }: { where: { tenantId: number } }) =>
        Promise.resolve(tenants.includes(where.tenantId) ? { tenantId: where.tenantId } : null),
      ),
    },
    $executeRaw: jest.fn((query: { values?: unknown[] }) => {
      events.push(`lock:${String(query.values?.[0])}`);
      return Promise.resolve([]);
    }),
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(prisma)),
  };
  const audit = { record: jest.fn(() => Promise.resolve()) };
  const config = { get: jest.fn((k: string) => (k === 'ARCHIVES_PATH' ? opts.vault : undefined)) };
  const service = new ConnectorRootsService(prisma as never, config as never, audit as never, opts.realpath);
  return { service, prisma, audit, rows, events };
}

const folder = (tenantId: number, value: string) => ({ tenantId, kind: 'folder' as const, value });
const host = (tenantId: number, value: string) => ({ tenantId, kind: 'host' as const, value });

describe('ConnectorRootsService.create', () => {
  it('crée une racine normalisée et la trace dans la transaction', async () => {
    const { service, audit, prisma } = setup({ vault: VAULT });
    const created = await service.create({ ...folder(1, '/data//a/'), label: ' Compta ' }, actor);
    expect(created).toMatchObject({ tenantId: 1, kind: 'folder', value: '/data/a', label: 'Compta' });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorAccountId: 9,
        action: 'connector_root.create',
        objectType: 'connector_root',
        objectId: created.connectorRootId,
        tenantId: 1,
        details: { kind: 'folder', value: '/data/a' },
      }),
      prisma,
    );
  });

  it('prend le verrou consultatif avant toute lecture ou écriture', async () => {
    const { service, events, prisma } = setup({ vault: VAULT });
    await service.create(folder(1, '/data/a'), actor);
    expect(events[0]).toBe(`lock:${CONNECTOR_ROOT_LOCK}`);
    expect(events.indexOf('create')).toBeGreaterThan(0);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('refuse une organisation inconnue (404) sans rien écrire', async () => {
    const { service, rows } = setup({ vault: VAULT });
    await expect(service.create(folder(99, '/data/a'), actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(rows).toHaveLength(0);
  });

  it('refuse une valeur invalide (400)', async () => {
    const { service } = setup({ vault: VAULT });
    await expect(service.create(folder(1, '/data/../x'), actor)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create(host(1, 'http://nas'), actor)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('doublon exact : 409 CONNECTOR_ROOT_TAKEN', async () => {
    const { service } = setup({ vault: VAULT });
    await service.create(folder(1, '/data/a'), actor);
    const err = await service.create(folder(1, '/data/a/'), actor).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_TAKEN' });
    const other = await service.create(folder(2, '/data/a'), actor).catch((e: unknown) => e);
    expect((other as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_TAKEN' });
  });

  it.each([
    ['égale (autre casse)', '/DATA/a'],
    ['descendante', '/data/a/sous'],
    ['ancêtre', '/data'],
  ])('refuse une racine %s d’un autre tenant (409 CONNECTOR_ROOT_OVERLAP)', async (_n, value) => {
    const { service, rows } = setup({ vault: VAULT });
    await service.create(folder(1, '/data/a'), actor);
    const err = await service.create(folder(2, value), actor).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
    expect(rows).toHaveLength(1);
  });

  it('admet un voisin de préfixe d’un autre tenant et des racines imbriquées du même tenant', async () => {
    const { service, rows } = setup({ vault: VAULT });
    await service.create(folder(1, '/data/a'), actor);
    await service.create(folder(2, '/data/ab'), actor);
    await service.create(folder(1, '/data/a/sous'), actor);
    expect(rows).toHaveLength(3);
  });

  it('un hôte n’est pas soumis au contrôle de recouvrement et peut être partagé en nom différent', async () => {
    const { service, rows } = setup({ vault: VAULT });
    await service.create(host(1, 'NAS.local'), actor);
    await service.create(host(2, 'nas2.local'), actor);
    expect(rows.map((r) => r.value)).toEqual(['nas.local', 'nas2.local']);
    await expect(service.create(host(2, 'nas.local'), actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it.each([VAULT_N, `${VAULT_N}/sous`, VAULT_N.slice(0, VAULT_N.lastIndexOf('/')), VAULT_N.toUpperCase()])(
    'refuse %s : égal, dans ou englobant le coffre des archives',
    async (value) => {
      const { service, rows } = setup({ vault: VAULT });
      const err = await service.create(folder(1, value), actor).catch((e: unknown) => e);
      expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_ARCHIVE_VAULT' });
      expect(rows).toHaveLength(0);
    },
  );

  it('refuse par prudence quand le coffre est absent de la configuration', async () => {
    const { service } = setup({ vault: undefined });
    await expect(service.create(folder(1, '/data/a'), actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('compare aussi la forme résolue des liens symboliques', async () => {
    const realpath = (p: string) => (p === '/data/lien' ? `${VAULT_N}/ged` : p);
    const { service } = setup({ vault: VAULT, realpath });
    const err = await service.create(folder(1, '/data/lien'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_ARCHIVE_VAULT' });
  });

  it('refuse un lien symbolique qui pointe chez un autre tenant', async () => {
    const realpath = (p: string) => (p === '/data/lien' ? '/partages/b/x' : p);
    const { service } = setup({ vault: VAULT, realpath });
    await service.create(folder(2, '/partages/b'), actor);
    const err = await service.create(folder(1, '/data/lien'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
  });
});

describe('ConnectorRootsService.list / remove', () => {
  it('liste toutes les racines ou celles d’un tenant', async () => {
    const { service } = setup({ vault: VAULT });
    await service.create(folder(1, '/data/a'), actor);
    await service.create(host(2, 'nas'), actor);
    expect(await service.list()).toHaveLength(2);
    expect((await service.list(2)).map((r) => r.value)).toEqual(['nas']);
  });

  it('supprime et trace ; 404 si inconnue', async () => {
    const { service, audit, rows } = setup({ vault: VAULT });
    const created = await service.create(folder(1, '/data/a'), actor);
    await service.remove(created.connectorRootId, actor);
    expect(rows).toHaveLength(0);
    expect(audit.record).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'connector_root.delete',
        objectType: 'connector_root',
        objectId: created.connectorRootId,
        tenantId: 1,
        details: { kind: 'folder', value: '/data/a' },
      }),
      expect.anything(),
    );
    await expect(service.remove(created.connectorRootId, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('double suppression simultanée : 404, sans seconde trace', async () => {
    const { service, audit, prisma } = setup({ vault: VAULT });
    const created = await service.create(folder(1, '/data/a'), actor);
    const root = prisma.connectorRoot as { deleteMany: jest.Mock };
    root.deleteMany.mockResolvedValueOnce({ count: 0 });
    audit.record.mockClear();
    await expect(service.remove(created.connectorRootId, actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(audit.record).not.toHaveBeenCalled();
  });
});

describe('ConnectorRootsService, consultation', () => {
  async function seeded() {
    const ctx = setup({ vault: VAULT });
    await ctx.service.create(folder(1, '/data/a'), actor);
    await ctx.service.create(host(1, 'nas.local'), actor);
    await ctx.service.create(folder(2, 'C:\\Partages\\B'), actor);
    await ctx.service.create(host(2, 'b.local'), actor);
    return ctx.service;
  }

  it('autorise le chemin égal ou sous une racine du tenant courant', async () => {
    const service = await seeded();
    await runAsTenant(1, async () => {
      expect(await service.isFolderAllowed('/data/a')).toBe(true);
      expect(await service.isFolderAllowed('/DATA/a/x/y')).toBe(true);
      expect(await service.isFolderAllowed('/data/ab')).toBe(false);
      expect(await service.isFolderAllowed('/data')).toBe(false);
      expect(await service.isFolderAllowed('/data/a/../b')).toBe(false);
      expect(await service.isFolderAllowed('relatif')).toBe(false);
    });
  });

  it('ne voit jamais les racines d’un autre tenant', async () => {
    const service = await seeded();
    await runAsTenant(1, async () => {
      expect(await service.isFolderAllowed('C:/Partages/B/x')).toBe(false);
      expect(await service.isHostAllowed('b.local')).toBe(false);
      expect(await service.isHostAllowed('NAS.local')).toBe(true);
    });
    await runAsTenant(2, async () => {
      expect(await service.isFolderAllowed('c:\\partages\\b\\x')).toBe(true);
      expect(await service.isFolderAllowed('/data/a')).toBe(false);
      expect(await service.isHostAllowed('nas.local')).toBe(false);
      expect(await service.isHostAllowed('http://b.local')).toBe(false);
    });
  });
});

describe('ConnectorRootsService, formes résolues', () => {
  /** Faux realpath : n'existent que les chemins listés ; les liens sont dans `links`. */
  function fakeFs(existing: string[], links: Record<string, string> = {}) {
    const calls: string[] = [];
    const realpath = (p: string): string => {
      calls.push(p);
      const key = p.replace(/\/+$/, '') || '/';
      if (key in links) return links[key] as string;
      if (existing.includes(key)) return key;
      throw new Error('ENOENT');
    };
    return { realpath, calls };
  }

  it('résout le plus proche ancêtre existant puis ré-ajoute la queue', async () => {
    const fs = fakeFs(['/', '/data', '/partages'], { '/data/lien': '/partages/b' });
    const { service, rows } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(2, '/partages/b'), actor);
    // /data/lien existe (lien), /data/lien/neuf/x non : ancêtre résolu = /partages/b, queue neuf/x
    const err = await service.create(folder(1, '/data/lien/neuf/x'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
    expect(rows).toHaveLength(1);
    expect(fs.calls).toEqual(expect.arrayContaining(['/data/lien/neuf/x', '/data/lien/neuf', '/data/lien']));
  });

  it('conserve la valeur normalisée à l’enregistrement', async () => {
    const fs = fakeFs(['/', '/data'], { '/data': '/stockage/data' });
    const { service, rows } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(1, '/data/neuf//'), actor);
    expect(rows[0]?.value).toBe('/data/neuf');
  });

  it('refuse un chemin à créer dont l’ancêtre résolu recoupe la racine d’un autre tenant', async () => {
    const fs = fakeFs(['/', '/data', '/partages/b'], { '/data': '/partages/b' });
    const { service } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(2, '/partages/b'), actor);
    const err = await service.create(folder(1, '/data/futur'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
  });

  it('refuse quand la forme résolue d’une racine stockée recoupe la nouvelle racine', async () => {
    const fs = fakeFs(['/', '/data', '/ailleurs/cible'], { '/data/lien': '/ailleurs/cible' });
    const { service, rows } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(2, '/data/lien'), actor);
    const err = await service.create(folder(1, '/ailleurs/cible/x'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
    expect(rows).toHaveLength(1);
  });

  it('compare résolue contre résolue quand ni les valeurs normalisées ni les croisements ne coïncident', async () => {
    const fs = fakeFs(['/', '/a', '/b', '/commun'], { '/a/x': '/commun/p', '/b/y': '/commun/p/q' });
    const { service } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(2, '/a/x'), actor);
    const err = await service.create(folder(1, '/b/y'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
  });

  it('tolère l’échec de résolution d’une racine stockée (repli sur la valeur normalisée)', async () => {
    const fs = fakeFs([]);
    const { service, rows } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(2, '/partages/b'), actor);
    const err = await service.create(folder(1, '/partages/b/x'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_OVERLAP' });
    await service.create(folder(1, '/autre'), actor);
    expect(rows).toHaveLength(2);
  });

  it('admet deux racines distinctes dont les formes résolues restent distinctes', async () => {
    const fs = fakeFs(['/', '/data'], { '/data/a': '/stock/a' });
    const { service, rows } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(1, '/data/a'), actor);
    await service.create(folder(2, '/data/b'), actor);
    expect(rows).toHaveLength(2);
  });

  it('compare la forme résolue du coffre', async () => {
    const fs = fakeFs(['/', VAULT_N, '/data'], { [VAULT_N]: '/stockage/coffre', '/data/vers-coffre': '/stockage/coffre/ged' });
    const { service, rows } = setup({ vault: VAULT, realpath: fs.realpath });
    const err = await service.create(folder(1, '/data/vers-coffre/x'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_ARCHIVE_VAULT' });
    expect(rows).toHaveLength(0);
  });

  it('refuse un chemin à créer sous un ancêtre qui est un lien vers le coffre résolu', async () => {
    const fs = fakeFs(['/', '/data'], { '/data': VAULT_N });
    const { service } = setup({ vault: VAULT, realpath: fs.realpath });
    const err = await service.create(folder(1, '/data/neuf'), actor).catch((e: unknown) => e);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'CONNECTOR_ROOT_ARCHIVE_VAULT' });
  });

  it('prend toujours le verrou consultatif avant les comparaisons résolues', async () => {
    const fs = fakeFs(['/']);
    const { service, events } = setup({ vault: VAULT, realpath: fs.realpath });
    await service.create(folder(1, '/data/a'), actor);
    expect(events[0]).toBe(`lock:${CONNECTOR_ROOT_LOCK}`);
  });
});
