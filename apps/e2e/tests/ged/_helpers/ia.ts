/**
 * Aides GED (T4) : socle IA, recherche IA, gouvernance — sans aucun fournisseur IA réel.
 *
 * L'IA se règle PAR ORGANISATION. Celle de la suite (`page`, `api`) reste désactivée ;
 * `expectAiDisabled` le vérifie en tête des tests qui en dépendent. Les parcours avec IA ouvrent leur
 * propre organisation (`newTenant`) et l'IA simulée des fixtures (`ai`, sur 127.0.0.1).
 *
 * Écrites contre le contrat des fixtures (lot 0) : `api.raw.<verbe>` renvoie la réponse Playwright
 * (`status()`, `json()`, `text()`, `headers()`) sans lever.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import type { APIResponse, Browser, Locator, Page } from '@playwright/test';
import { expect, type ApiClient, type TestTenant } from '../../../fixtures';
import { createFilesystemConnector } from './connecteurs';
import type { GedApi, GedUser } from './users';
import { antSelectTrigger } from './espaces';

/** Réponse brute (`api.raw.<verbe>`) : `APIResponse` de Playwright. */
export type RawResponse = APIResponse;

/** Client REST des fixtures, avec la variante brute `raw` (aucune levée sur >= 400). */
export type T4Api = ApiClient;

export type T4ApiAs = (username: string, password: string) => Promise<ApiClient>;

/** Identités conservées pour les specs existantes : `api` et `apiAs` sont déjà du bon type. */
export const asT4 = (api: ApiClient): T4Api => api;
export const asT4As = (apiAs: T4ApiAs): T4ApiAs => apiAs;

// --- Libellés exacts (copiés de @archivage/types et des composants ; apostrophes typographiques) ---

export const AI_DISABLED_MESSAGE = 'IA désactivée';

export const SEMANTIC_FALLBACK_MESSAGE =
  'L’IA est désactivée : voici les résultats de la recherche plein texte. La recherche sémantique et les réponses aux questions sont indisponibles.';

export const GOVERNANCE_AI_OFF_MESSAGE =
  'IA désactivée : seules les détections déterministes (empreintes, motifs de données personnelles) sont actives. ' +
  'Les quasi-doublons par similarité sémantique et l’avis du modèle sont indisponibles.';

/** Champs EXACTS de la vue `GET /ged/ai/settings` : ni adresse du service, ni référence ou valeur de clé. */
export const AI_SETTINGS_VIEW_KEYS = [
  'apiKeyConfigured',
  'autoApplyThreshold',
  'embeddingDimension',
  'embeddingModel',
  'maskingEnabled',
  'mode',
  'model',
  'provider',
  'timeoutSeconds',
  'updatedAt',
  'updatedBy',
] as const;

export interface AiSettingsView {
  mode: 0 | 1 | 2;
  provider: string | null;
  model: string | null;
  embeddingModel: string | null;
  embeddingDimension: number;
  maskingEnabled: boolean;
  autoApplyThreshold: number | null;
  timeoutSeconds: number;
  updatedAt: string | null;
  updatedBy: number | null;
  apiKeyConfigured: boolean;
}

/** Texte d'erreur d'une réponse `{ code, message }` (message chaîne ou tableau de chaînes). */
export async function errorText(res: RawResponse): Promise<string> {
  const raw = await res.text();
  try {
    const body = JSON.parse(raw) as { message?: unknown };
    if (typeof body.message === 'string') return body.message;
    if (Array.isArray(body.message)) return body.message.map(String).join(' | ');
  } catch {
    /* corps non JSON : on rend le texte brut */
  }
  return raw;
}

/** Échoue clairement si l'IA n'est pas désactivée sur la pile (prérequis de la suite T4). */
export async function expectAiDisabled(api: GedApi): Promise<void> {
  const status = await api.get<{ enabled: boolean; mode: number; message?: string }>(
    '/ged/ai/status',
  );
  if (status.enabled !== false || status.mode !== 0) {
    throw new Error(
      `Prérequis T4 non tenu : l'IA doit être désactivée sur la pile E2E (reçu ${JSON.stringify(status)}).`,
    );
  }
}

export function getAiSettings(api: GedApi): Promise<AiSettingsView> {
  return api.get<AiSettingsView>('/ged/ai/settings');
}

// --- Aides d'interface communes à T4 ---------------------------------------------------------------

export type LoginAs = (page: Page, username: string, password: string) => Promise<unknown>;

/**
 * Ouvre un NOUVEAU contexte navigateur, vierge (aucun jeton administrateur hérité du storageState),
 * et y connecte `user` par l'écran de connexion. À fermer par `close()` (try/finally).
 */
export async function openPageAs(
  browser: Browser,
  loginAs: LoginAs,
  user: Pick<GedUser, 'username' | 'password'>,
  baseURL: string | undefined,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  try {
    await loginAs(page, user.username, user.password);
  } catch (e) {
    await context.close();
    throw e;
  }
  return { page, close: () => context.close() };
}

/**
 * Choisit une option d'un `Select` Ant Design : ouvre la liste depuis `trigger` (le combobox, trouvé
 * par son libellé), puis clique l'option visible dont l'attribut `title` vaut `title` (AntD le pose
 * pour tout libellé texte).
 */
export async function pickAntOption(page: Page, trigger: Locator, title: string): Promise<void> {
  // Le libellé de la valeur choisie recouvre l'<input> du combobox : clic sur le sélecteur parent.
  await antSelectTrigger(trigger).click();
  const option = page.locator(
    `.ant-select-dropdown:visible .ant-select-item-option[title="${title}"]`,
  );
  await option.click();
}

/** Prédicat de réponse réseau : méthode + fin de chemin (API_BASE peut être relatif ou absolu). */
export function isApiCall(method: string, pathEnd: string) {
  return (r: { url(): string; request(): { method(): string } }) =>
    r.request().method() === method && new URL(r.url()).pathname.endsWith(pathEnd);
}

/** Identifiants très grands, valides pour la validation (int4) mais qui n'existent pas en base E2E. */
export const MISSING_ID = 2147483000;
export const MISSING_ID_2 = 2147483001;

// --- Parcours avec IA : organisation propre au test ----------------------------------------------

export interface TenantAdmin {
  tenantId: number;
  /** Client REST de l'administrateur (jeton porteur d'un compte-groupe). */
  api: ApiClient;
  /** Même identité, à passer à `openPage({ as })` et à `ai.enable()`. */
  session: { tenantId: number; token: string };
}

/**
 * Administrateur d'une organisation neuve, doté d'un compte-groupe par défaut (requis pour les droits
 * des documents importés par un connecteur). Le jeton ne le porte qu'à la connexion suivante.
 */
export async function tenantAdmin(tenant: TestTenant, apiAs: T4ApiAs): Promise<TenantAdmin> {
  const { username, password } = tenant.admin;
  let api = await apiAs(username, password);
  const me = await api.get<{ userId: number; userGroupId?: number | null }>('/auth/me');
  if (me.userGroupId == null) {
    const group = await api.post<{ groupId: number }>('/users/groups/all', {
      name: `Profil ${username}`,
    });
    await api.post(`/users/${me.userId}/groups`, { groupId: group.groupId, isDefault: true });
    api = await apiAs(username, password);
  }
  return {
    tenantId: tenant.tenantId,
    api,
    session: { tenantId: tenant.tenantId, token: api.token! },
  };
}

/**
 * Document texte ARCHIVÉ et porteur d'un texte, seul indexable par la recherche sémantique : un
 * fichier `.txt` repris par un connecteur « dossier surveillé » (le worker en extrait le texte), puis
 * validé. La racine du dossier est attribuée à l'organisation par l'exploitant et retirée aussitôt.
 */
export async function importArchivedText(
  operatorApi: ApiClient,
  admin: TenantAdmin,
  input: { name: string; content: string },
): Promise<number> {
  expect(process.env.E2E_WORKER, 'le worker BullMQ de la pile doit tourner (E2E_WORKER=1)').toBe(
    '1',
  );
  const dir = await mkdtemp(path.join(os.tmpdir(), 'docupro-ged-ia-'));
  let rootId: number | undefined;
  try {
    await writeFile(path.join(dir, `${input.name}.txt`), input.content, 'utf8');
    const root = await operatorApi.post<{ connectorRootId: number }>('platform/connector-roots', {
      tenantId: admin.tenantId,
      kind: 'folder',
      value: dir,
    });
    rootId = root.connectorRootId;
    const c = await createFilesystemConnector(admin.api, {
      label: `Source ${input.name}`,
      rootPath: dir,
    });
    const base = `/ged/connectors/${c.gedSourceConnectorId}`;
    await admin.api.post(`${base}/sync`, {});
    await expect
      .poll(
        async () =>
          (await admin.api.get<Array<{ status: number }>>(`${base}/runs`))[0]?.status ?? -1,
        {
          timeout: 60_000,
          message: 'passe de synchronisation terminée et réussie',
        },
      )
      .toBe(1);
    const { items } = await admin.api.get<{ items: Array<{ documentId: number | null }> }>(
      `${base}/items`,
    );
    const documentId = items[0]?.documentId;
    if (!documentId) throw new Error(`Aucun document importé depuis ${input.name}.txt`);
    await admin.api.patch(`/documents/${documentId}/indexation`, { validate: true });
    return documentId;
  } finally {
    if (rootId !== undefined) await operatorApi.del(`platform/connector-roots/${rootId}`);
    await rm(dir, { recursive: true, force: true });
  }
}

/** Demande l'indexation sémantique (IA active) puis attend que le document soit trouvé. */
export async function indexForSemanticSearch(
  admin: TenantAdmin,
  documentId: number,
  query: string,
): Promise<void> {
  await admin.api.post('/semantic-search/reindex', { documentId });
  await expect
    .poll(
      async () => {
        const res = await admin.api.post<{ hits: Array<{ documentId: number }> }>(
          '/semantic-search',
          { query },
        );
        return res.hits.map((h) => h.documentId);
      },
      // Intervalles larges : la recherche est limitée à 20 appels par minute et par utilisateur.
      {
        timeout: 60_000,
        intervals: [2_000, 3_000, 5_000],
        message: 'document indexé par le worker',
      },
    )
    .toContain(documentId);
}
