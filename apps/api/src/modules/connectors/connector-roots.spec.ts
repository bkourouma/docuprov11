// Racines des connecteurs par tenant (FR-058) : env construit pour le tenant courant, repli des
// listes historiques réservé au tenant 1, recouvrement des racines d'un autre tenant, garde SSRF.
// Doublure de Prisma : `connectorRoot.findMany` imite l'extension (filtre sur le tenant courant en
// contexte tenant, toutes les lignes en contexte plateforme).
import path from 'node:path';
import { currentTenantId, isPlatformContext, runAsTenant } from '@archivage/db';
import { SsrfError, type ImapClientFactory } from '@archivage/connectors';
import {
  ALLOWED_INTERNAL_HOSTS_ENV,
  buildTenantConnectorEnv,
  createTenantImapFactory,
  legacyConnectorRoots,
  overlapsForeignFolderRoot,
  readTenantConnectorRoots,
  tenantAllowedHosts,
} from './connector-roots';

const abs = (p: string): string => path.resolve(p);

interface RootRow {
  tenantId: number;
  kind: string;
  value: string;
}

function rootsClient(rows: RootRow[]) {
  const findMany = jest.fn(
    async (args: { where?: { kind?: string }; select: Record<string, boolean> }) => {
      const visible = isPlatformContext()
        ? rows
        : rows.filter((r) => r.tenantId === currentTenantId());
      return visible
        .filter((r) => args.where?.kind === undefined || r.kind === args.where.kind)
        .map((r) => ({ ...r }));
    },
  );
  return { client: { connectorRoot: { findMany } } as never, findMany };
}

/** Résolution des liens simulée : chemin inchangé (aucun accès disque). */
const identityFs = { realpath: async (p: string) => path.resolve(p) };

const ROWS: RootRow[] = [
  { tenantId: 2, kind: 'folder', value: abs('/srv/partage-a') },
  { tenantId: 2, kind: 'host', value: '10.20.0.5' },
  { tenantId: 3, kind: 'folder', value: abs('/srv/partage-b') },
  { tenantId: 3, kind: 'host', value: 'imap.interne.example' },
];

const BASE_ENV: NodeJS.ProcessEnv = {
  GED_CONNECTOR_KEY: 'cle-factice',
  GED_GOOGLE_CLIENT_ID: 'gid',
  ARCHIVES_PATH: abs('/coffre'),
  // Listes historiques : jamais pour un autre tenant que le tenant 1.
  GED_CONNECTOR_FS_ROOTS: abs('/srv/historique'),
  GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS: '10.99.0.1',
};

describe('legacyConnectorRoots (repli de compatibilité)', () => {
  it('tenant 1 : listes historiques de l’environnement', () => {
    expect(legacyConnectorRoots(1, BASE_ENV)).toEqual({
      folders: [abs('/srv/historique')],
      hosts: ['10.99.0.1'],
    });
  });

  it('tout autre tenant : rien', () => {
    expect(legacyConnectorRoots(2, BASE_ENV)).toEqual({ folders: [], hosts: [] });
    expect(legacyConnectorRoots(3, BASE_ENV)).toEqual({ folders: [], hosts: [] });
  });

  it('valeurs inutilisables ignorées (relatives)', () => {
    const env = { GED_CONNECTOR_FS_ROOTS: ['relatif/dossier', abs('/srv/ok')].join(path.delimiter) };
    expect(legacyConnectorRoots(1, env).folders).toEqual([abs('/srv/ok')]);
  });
});

describe('env du connecteur par tenant', () => {
  it('racines et hôtes du tenant courant seulement ; clés de base conservées ; coffre fixé', async () => {
    const { client } = rootsClient(ROWS);
    const env = await runAsTenant(2, () => buildTenantConnectorEnv(client, BASE_ENV));
    expect(env.GED_CONNECTOR_FS_ROOTS).toBe(abs('/srv/partage-a'));
    expect(env[ALLOWED_INTERNAL_HOSTS_ENV]).toBe('10.20.0.5');
    expect(env.ARCHIVES_PATH).toBe(abs('/coffre'));
    expect(env.GED_CONNECTOR_KEY).toBe('cle-factice');
    expect(env.GED_GOOGLE_CLIENT_ID).toBe('gid');
  });

  it('un tenant ne reçoit jamais les racines ni les hôtes d’un autre', async () => {
    const { client } = rootsClient(ROWS);
    const env = await runAsTenant(3, () => buildTenantConnectorEnv(client, BASE_ENV));
    expect(env.GED_CONNECTOR_FS_ROOTS).toBe(abs('/srv/partage-b'));
    expect(env[ALLOWED_INTERNAL_HOSTS_ENV]).toBe('imap.interne.example');
    expect(tenantAllowedHosts(env)).not.toContain('10.20.0.5');
  });

  it('tenant sans racine : listes VIDES (accès refusé par défaut), jamais celles du processus', async () => {
    const { client } = rootsClient(ROWS);
    const env = await runAsTenant(9, () => buildTenantConnectorEnv(client, BASE_ENV));
    expect(env.GED_CONNECTOR_FS_ROOTS).toBe('');
    expect(env[ALLOWED_INTERNAL_HOSTS_ENV]).toBe('');
  });

  it('tenant 1 : racines de la table plus listes historiques', async () => {
    const { client } = rootsClient([...ROWS, { tenantId: 1, kind: 'folder', value: abs('/srv/t1') }]);
    const roots = await runAsTenant(1, () => readTenantConnectorRoots(client, BASE_ENV));
    expect(roots).toEqual({
      folders: [abs('/srv/t1'), abs('/srv/historique')],
      hosts: ['10.99.0.1'],
    });
  });

  it('hors contexte tenant : refusé', async () => {
    const { client, findMany } = rootsClient(ROWS);
    await expect(buildTenantConnectorEnv(client, BASE_ENV)).rejects.toThrow();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('valeur contenant le séparateur de liste : ignorée', async () => {
    const bad = `${abs('/srv/x')}${path.delimiter}${abs('/srv/y')}`;
    const { client } = rootsClient([
      { tenantId: 5, kind: 'folder', value: bad },
      { tenantId: 5, kind: 'host', value: '10.0.0.1,10.0.0.2' },
    ]);
    const env = await runAsTenant(5, () => buildTenantConnectorEnv(client, {}));
    expect(env.GED_CONNECTOR_FS_ROOTS).toBe('');
    expect(env[ALLOWED_INTERNAL_HOSTS_ENV]).toBe('');
  });
});

describe('overlapsForeignFolderRoot', () => {
  const nested: RootRow[] = [
    { tenantId: 2, kind: 'folder', value: abs('/srv/commun') },
    { tenantId: 3, kind: 'folder', value: abs('/srv/commun/tenant-b') },
  ];

  it('lit les racines de tous les tenants en contexte plateforme', async () => {
    const { client, findMany } = rootsClient(nested);
    let platform = false;
    findMany.mockImplementationOnce(async () => {
      platform = isPlatformContext();
      return nested.map((r) => ({ ...r }));
    });
    await runAsTenant(2, () =>
      overlapsForeignFolderRoot(abs('/srv/commun/a'), client, {}, identityFs),
    );
    expect(platform).toBe(true);
    expect(findMany.mock.calls[0]![0]).toEqual({
      where: { kind: 'folder' },
      select: { tenantId: true, value: true },
    });
  });

  it('dedans ou autour de la racine d’un autre tenant : recouvrement', async () => {
    const { client } = rootsClient(nested);
    const check = (p: string) =>
      runAsTenant(2, () => overlapsForeignFolderRoot(abs(p), client, {}, identityFs));
    await expect(check('/srv/commun/tenant-b/x')).resolves.toBe(true);
    await expect(check('/srv/commun')).resolves.toBe(true);
    await expect(check('/srv/commun/tenant-a')).resolves.toBe(false);
  });

  it('sa propre racine n’est jamais un recouvrement', async () => {
    const { client } = rootsClient(ROWS);
    await expect(
      runAsTenant(3, () =>
        overlapsForeignFolderRoot(abs('/srv/partage-b/x'), client, {}, identityFs),
      ),
    ).resolves.toBe(false);
  });

  it('racines imbriquées entre deux tenants : refus des deux côtés (à corriger par l’exploitant)', async () => {
    const { client } = rootsClient(nested);
    await expect(
      runAsTenant(3, () =>
        overlapsForeignFolderRoot(abs('/srv/commun/tenant-b/x'), client, {}, identityFs),
      ),
    ).resolves.toBe(true);
  });

  it('chemin réel (lien résolu) dans la racine d’un autre tenant : recouvrement', async () => {
    const { client } = rootsClient(nested);
    const link = abs('/srv/commun/lien');
    const linkFs = {
      realpath: async (p: string) => {
        const r = path.resolve(p);
        return r.startsWith(link) ? abs('/srv/commun/tenant-b') + r.slice(link.length) : r;
      },
    };
    await expect(
      runAsTenant(2, () => overlapsForeignFolderRoot(abs('/srv/commun/lien/x'), client, {}, linkFs)),
    ).resolves.toBe(true);
  });

  it('racines historiques : celles du tenant 1, donc étrangères aux autres tenants', async () => {
    const { client } = rootsClient([]);
    const env = { GED_CONNECTOR_FS_ROOTS: abs('/srv/historique') };
    await expect(
      runAsTenant(2, () =>
        overlapsForeignFolderRoot(abs('/srv/historique/x'), client, env, identityFs),
      ),
    ).resolves.toBe(true);
    await expect(
      runAsTenant(1, () =>
        overlapsForeignFolderRoot(abs('/srv/historique/x'), client, env, identityFs),
      ),
    ).resolves.toBe(false);
  });
});

describe('garde SSRF par tenant (IMAP)', () => {
  const session = { close: jest.fn() } as never;

  function innerFactory() {
    const connect = jest.fn(async () => session);
    return { factory: { connect } as unknown as ImapClientFactory, connect };
  }
  const params = (host: string) => ({
    host,
    port: 993,
    secure: true,
    user: 'u',
    password: 'p',
    mailbox: 'INBOX',
  });

  it('hôte interne refusé pour un tenant sans autorisation', async () => {
    const { factory, connect } = innerFactory();
    const guarded = createTenantImapFactory([], { inner: factory });
    await expect(guarded.connect(params('10.20.0.5'))).rejects.toBeInstanceOf(SsrfError);
    expect(connect).not.toHaveBeenCalled();
  });

  it('autorisé uniquement pour le tenant qui le déclare, jamais pour un autre', async () => {
    const { client } = rootsClient(ROWS);
    const envA = await runAsTenant(2, () => buildTenantConnectorEnv(client, {}));
    const envB = await runAsTenant(3, () => buildTenantConnectorEnv(client, {}));

    const a = innerFactory();
    await createTenantImapFactory(tenantAllowedHosts(envA), { inner: a.factory }).connect(
      params('10.20.0.5'),
    );
    expect(a.connect).toHaveBeenCalledTimes(1);

    const b = innerFactory();
    await expect(
      createTenantImapFactory(tenantAllowedHosts(envB), { inner: b.factory }).connect(
        params('10.20.0.5'),
      ),
    ).rejects.toBeInstanceOf(SsrfError);
    expect(b.connect).not.toHaveBeenCalled();
  });

  it('hôte historique : tenant 1 seulement', async () => {
    const { client } = rootsClient([]);
    const env1 = await runAsTenant(1, () => buildTenantConnectorEnv(client, BASE_ENV));
    const env2 = await runAsTenant(2, () => buildTenantConnectorEnv(client, BASE_ENV));
    const ok = innerFactory();
    await createTenantImapFactory(tenantAllowedHosts(env1), { inner: ok.factory }).connect(
      params('10.99.0.1'),
    );
    expect(ok.connect).toHaveBeenCalledTimes(1);
    const ko = innerFactory();
    await expect(
      createTenantImapFactory(tenantAllowedHosts(env2), { inner: ko.factory }).connect(
        params('10.99.0.1'),
      ),
    ).rejects.toBeInstanceOf(SsrfError);
  });
});
