// Racines des connecteurs PAR TENANT (FR-058), côté worker : dossiers partagés et hôtes internes.
// Même logique que `apps/api/src/modules/connectors/connector-roots.ts` (les deux applications ne
// partagent pas de code hors des paquets) : toute évolution se reporte des deux côtés.
//
// Ces listes sont fixées par l'exploitant seul, dans la table `connector_root` (kind `folder` ou
// `host`, une valeur attribuée à UN tenant). Le paquet `@archivage/connectors` lit, lui, un objet
// `env` (GED_CONNECTOR_FS_ROOTS, GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS, ARCHIVES_PATH) : on lui donne
// donc un env construit pour le tenant courant, jamais la liste globale du processus.
//
// Règles :
//  - un tenant sans racine `folder` : tout dossier partagé est refusé (accès refusé par défaut) ;
//  - un tenant sans hôte `host` : tout serveur interne est refusé ;
//  - une source ne recouvre jamais la racine d'un autre tenant (ni dedans, ni autour) ; le contrôle
//    lit les racines de tous les tenants en contexte plateforme (lecture permise pour ce modèle) ;
//  - le coffre (ARCHIVES_PATH) reste exclu par le paquet ;
//  - compatibilité : les listes historiques de l'environnement ne valent QUE pour le tenant 1
//    (`legacyConnectorRoots`, seule lecture de ces variables dans le worker).
import path from 'node:path';
import { currentTenantId, runAsPlatform } from '@archivage/db';
import type { PrismaClient } from '@prisma/client';
import {
  assertPublicHost,
  createDefaultFsProvider,
  createDefaultImapClientFactory,
  FS_ROOTS_ENV,
  parseAllowList,
  type FsProvider,
  type ImapClientFactory,
} from '@archivage/connectors';

/** Variable des hôtes internes autorisés (séparateur virgule), lue par le paquet connecteurs. */
export const ALLOWED_INTERNAL_HOSTS_ENV = 'GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS';

/** Natures de racine de la table `connector_root`. */
export const CONNECTOR_ROOT_KIND = { folder: 'folder', host: 'host' } as const;

/** Tenant auquel sont rattachées les listes historiques de l'environnement (reprise). */
export const LEGACY_CONNECTOR_ROOTS_TENANT_ID = 1;

/** Client minimal : la table des racines. */
export type ConnectorRootClient = Pick<PrismaClient, 'connectorRoot'>;

export interface TenantConnectorRoots {
  /** Dossiers partagés autorisés (chemins absolus). */
  folders: string[];
  /** Hôtes internes autorisés (noms exacts, IP ou CIDR). */
  hosts: string[];
}

/** Message neutre d'un dossier refusé : le même que celui d'un dossier hors des racines du tenant. */
export const FOLDER_NOT_ALLOWED_MESSAGE =
  "Ce dossier n'est pas dans les racines autorisées par l'exploitant.";

const unique = (values: string[]): string[] => [...new Set(values)];

/** Dossier utilisable comme racine : absolu, sans caractère nul ni séparateur de liste. */
function usableFolder(value: string): boolean {
  return (
    value.length > 0 &&
    path.isAbsolute(value) &&
    !value.includes('\0') &&
    !value.includes(path.delimiter)
  );
}

/** Hôte utilisable : non vide, sans virgule (séparateur de la liste) ni espace. */
function usableHost(value: string): boolean {
  return value.length > 0 && !/[,\s]/.test(value);
}

/**
 * REPLI DE COMPATIBILITÉ — seule lecture des listes historiques `GED_CONNECTOR_FS_ROOTS` et
 * `GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS` de l'environnement du processus.
 *
 * Avant le socle multi-tenant, ces listes valaient pour toute l'installation. Elles sont désormais
 * attribuées au tenant 1 (celui qui reprend les données existantes) et à lui SEUL : pour tout autre
 * tenant, la fonction renvoie des listes vides. À retirer quand l'exploitant aura reporté ces
 * valeurs dans `connector_root`.
 */
export function legacyConnectorRoots(
  tenantId: number,
  env: NodeJS.ProcessEnv,
): TenantConnectorRoots {
  if (tenantId !== LEGACY_CONNECTOR_ROOTS_TENANT_ID) return { folders: [], hosts: [] };
  const folders = (env[FS_ROOTS_ENV] ?? '')
    .split(path.delimiter)
    .map((s) => s.trim())
    .filter(usableFolder);
  const hosts = parseAllowList(env[ALLOWED_INTERNAL_HOSTS_ENV]).filter(usableHost);
  return { folders: unique(folders), hosts: unique(hosts) };
}

/** Racines du tenant COURANT (contexte tenant exigé) : table `connector_root`, plus le repli du tenant 1. */
export async function readTenantConnectorRoots(
  client: ConnectorRootClient,
  env: NodeJS.ProcessEnv,
): Promise<TenantConnectorRoots> {
  const tenantId = currentTenantId();
  // En contexte tenant, l'extension restreint la lecture aux racines de ce tenant.
  const rows = await client.connectorRoot.findMany({
    select: { kind: true, value: true },
    orderBy: { connectorRootId: 'asc' },
  });
  const legacy = legacyConnectorRoots(tenantId, env);
  const folders = rows
    .filter((r) => r.kind === CONNECTOR_ROOT_KIND.folder)
    .map((r) => r.value.trim())
    .filter(usableFolder);
  const hosts = rows
    .filter((r) => r.kind === CONNECTOR_ROOT_KIND.host)
    .map((r) => r.value.trim())
    .filter(usableHost);
  return {
    folders: unique([...folders, ...legacy.folders]),
    hosts: unique([...hosts, ...legacy.hosts]),
  };
}

/**
 * Env du connecteur pour le tenant courant : `baseEnv` (clés, identifiants OAuth…) dont les deux
 * listes sont REMPLACÉES par celles du tenant (vides s'il n'en a pas : jamais celles du processus)
 * et `ARCHIVES_PATH` fixé à la racine du coffre (le paquet refuse toute source qui la recouvre).
 *
 * `opts.archivesPath` : racine du coffre (défaut `baseEnv.ARCHIVES_PATH`) ; `opts.legacyEnv` :
 * environnement du processus où lire les listes historiques du tenant 1 (défaut `baseEnv`).
 */
export async function buildTenantConnectorEnv(
  client: ConnectorRootClient,
  baseEnv: NodeJS.ProcessEnv,
  opts: { archivesPath?: string; legacyEnv?: NodeJS.ProcessEnv } = {},
): Promise<NodeJS.ProcessEnv> {
  const archivesPath = opts.archivesPath ?? baseEnv.ARCHIVES_PATH;
  const roots = await readTenantConnectorRoots(client, opts.legacyEnv ?? baseEnv);
  return {
    ...baseEnv,
    [FS_ROOTS_ENV]: roots.folders.join(path.delimiter),
    [ALLOWED_INTERNAL_HOSTS_ENV]: roots.hosts.join(','),
    ARCHIVES_PATH: archivesPath,
  };
}

/** Hôtes internes autorisés d'un env construit par `buildTenantConnectorEnv`. */
export function tenantAllowedHosts(env: NodeJS.ProcessEnv): string[] {
  return parseAllowList(env[ALLOWED_INTERNAL_HOSTS_ENV]);
}

/** `child` est-il `parent` ou un descendant ? (`path.relative` : insensible à la casse sous Windows). */
function isInside(child: string, parent: string): boolean {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  if (rel === '') return true;
  return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

const overlaps = (a: string, b: string): boolean => isInside(a, b) || isInside(b, a);

function errorCode(e: unknown): string | undefined {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

/** Chemin réel du plus proche parent existant, partie non créée recollée ; `null` si irrésoluble. */
async function realpathNearest(fs: Pick<FsProvider, 'realpath'>, target: string): Promise<string | null> {
  let current = path.resolve(target);
  const rest: string[] = [];
  for (;;) {
    try {
      const real = await fs.realpath(current);
      return rest.length > 0 ? path.join(real, ...rest.reverse()) : real;
    } catch (e) {
      const code = errorCode(e);
      if (code !== 'ENOENT' && code !== 'ENOTDIR') throw e;
    }
    const parent = path.dirname(current);
    if (parent === current) return null;
    rest.push(path.basename(current));
    current = parent;
  }
}

/**
 * Le dossier `rootPath` recouvre-t-il (dedans ou autour) une racine attribuée à un AUTRE tenant ?
 * Lecture des racines de tous les tenants en contexte plateforme (jamais `unscoped`), comparaison
 * lexicale puis sur les chemins réels (liens résolus). En cas de doute (chemin non vérifiable), la
 * réponse est « oui » : la source est refusée.
 */
export async function overlapsForeignFolderRoot(
  rootPath: string,
  client: ConnectorRootClient,
  env: NodeJS.ProcessEnv,
  fs: Pick<FsProvider, 'realpath'> = createDefaultFsProvider(),
): Promise<boolean> {
  const tenantId = currentTenantId();
  const rows = await runAsPlatform(
    () =>
      client.connectorRoot.findMany({
        where: { kind: CONNECTOR_ROOT_KIND.folder },
        select: { tenantId: true, value: true },
      }),
    { reason: 'connecteurs : contrôle de recouvrement des racines entre tenants' },
  );
  const foreign = rows
    .filter((r) => r.tenantId !== tenantId)
    .map((r) => r.value.trim())
    .filter((v) => v.length > 0 && path.isAbsolute(v));
  if (tenantId !== LEGACY_CONNECTOR_ROOTS_TENANT_ID) {
    foreign.push(...legacyConnectorRoots(LEGACY_CONNECTOR_ROOTS_TENANT_ID, env).folders);
  }
  if (foreign.length === 0) return false;
  if (!path.isAbsolute(rootPath)) return true;
  if (foreign.some((r) => overlaps(rootPath, r))) return true;

  let realRoot: string | null;
  try {
    realRoot = await realpathNearest(fs, rootPath);
  } catch {
    return true;
  }
  if (realRoot === null) return true;
  for (const r of foreign) {
    const candidates = [path.resolve(r)];
    try {
      candidates.push(await fs.realpath(r));
    } catch {
      // Racine d'un autre tenant non résolvable : comparaison lexicale seulement.
    }
    if (candidates.some((c) => overlaps(realRoot, c))) return true;
  }
  return false;
}

/**
 * Garde SSRF d'un hôte pour le tenant courant : un hôte interne n'est admis que s'il figure parmi
 * les hôtes du tenant (`allowInternal`). Lève `SsrfError` sinon.
 */
export async function assertTenantHostAllowed(
  host: string,
  allowInternal: readonly string[],
  resolveHost?: (host: string) => Promise<string[]>,
): Promise<string[]> {
  return assertPublicHost(host, { allowInternal: [...allowInternal], resolve: resolveHost });
}

/**
 * Fabrique IMAP du tenant : chaque connexion passe d'abord par la garde SSRF avec les hôtes du
 * tenant, puis par la fabrique d'origine (qui refait sa propre garde). Un serveur interne n'est
 * donc joint que s'il est autorisé pour CE tenant.
 */
export function createTenantImapFactory(
  allowInternal: readonly string[],
  opts: { resolveHost?: (host: string) => Promise<string[]>; inner?: ImapClientFactory } = {},
): ImapClientFactory {
  const inner = opts.inner ?? createDefaultImapClientFactory({ resolveHost: opts.resolveHost });
  return {
    async connect(params) {
      await assertTenantHostAllowed(params.host, allowInternal, opts.resolveHost);
      return inner.connect(params);
    },
  };
}
