/**
 * Fixtures communes de la suite E2E. Dans une spec :
 *
 *   import { test, expect } from '../../fixtures';
 *
 *   test('COU-01 enregistrer un courrier', async ({ page, api, uniq }) => { … });
 *
 * La référence complète (toutes les fixtures, avec exemples) est dans apps/e2e/README.md.
 */
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import {
  operatorClient,
  readAdminToken,
  readSecondTenant,
  storageStateFor,
} from '../support/admin';
import { FakeAi } from '../support/ai';
import {
  createApiClient,
  loginApi,
  type ApiClient,
  type LoginOptions,
} from '../support/api-client';
import { ADMIN_PASSWORD, ADMIN_USER, OPERATOR_PASSWORD, OPERATOR_USER } from '../support/constants';
import { ADMIN_STORAGE_STATE, OPERATOR_STORAGE_STATE, WEB_URL } from '../support/env';
import { MailClient } from '../support/mails';
import { watchPage } from '../support/screen';
import {
  createSharedAccount,
  createTenant,
  type CreateTenantOptions,
  type SharedAccount,
  type TestTenant,
} from '../support/tenants';
import { uniq as makeUniq } from '../support/uniq';

export { expect };
export {
  ADMIN_PASSWORD,
  ADMIN_USER,
  MAIN_TENANT,
  OPERATOR_PASSWORD,
  OPERATOR_USER,
  SECOND_ADMIN_PASSWORD,
  SECOND_ADMIN_USER,
  SECOND_TENANT,
} from '../support/constants';
export {
  ApiError,
  type ApiClient,
  type RawApi,
  type RequestOptions,
  type UploadFile,
  type UploadSpec,
} from '../support/api-client';
export { FakeAi, type AiRequest } from '../support/ai';
export type { GlobalSeedContext } from '../support/module-seeds';
export { MailClient, type Mail } from '../support/mails';
export {
  auditerAccessibilite,
  inspecterEcran,
  watchPage,
  type A11yViolation,
  type InspectOptions,
  type PageProblems,
  type ScreenReport,
} from '../support/screen';
export type { CreateTenantOptions, SharedAccount, TestTenant } from '../support/tenants';

/** Langues de l'application (`apps/web/app/i18n/config.ts`). */
export type Langue = 'fr' | 'en' | 'es' | 'ar';
const BROWSER_LOCALES: Record<Langue, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  es: 'es-ES',
  ar: 'ar-EG',
};

/** Identifiant unique (utilisable aussi hors fixture, ex. dans un `beforeAll`). */
export const uniq = makeUniq;

/** `page.goto`, rejoué une fois si le navigateur interrompt la navigation (redirection concurrente). */
async function gotoOnceMore(page: Page, url: string): Promise<void> {
  try {
    await page.goto(url);
  } catch (err) {
    if (!/net::ERR_ABORTED|interrupted by another navigation/.test(String(err))) throw err;
    await page.waitForLoadState('domcontentloaded');
    await page.goto(url);
  }
}

/**
 * Bouton « Menu utilisateur » du rail (écran large, français). À préférer à une recherche dans toute
 * la page : au premier affichage, avant la mesure de la fenêtre, la barre du haut en montre un second.
 */
export function userMenu(page: Page): Locator {
  return page
    .getByRole('navigation', { name: 'Modules' })
    .getByRole('button', { name: 'Menu utilisateur' });
}

export interface LoginAsOptions {
  /** Nom de l'organisation à choisir, pour un compte qui en a plusieurs. */
  tenant?: string;
}

/**
 * Connexion par l'écran de connexion, dans n'importe quelle langue. Vide d'abord la session
 * courante : la page passée peut donc être la `page` admin par défaut. Attend la sortie de /login.
 */
export async function loginAs(
  page: Page,
  username: string,
  password: string,
  opts: LoginAsOptions = {},
): Promise<void> {
  await gotoOnceMore(page, '/login');
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await gotoOnceMore(page, '/login');
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.locator('form button[type="submit"]').click();
  if (opts.tenant)
    await page.getByRole('listitem').getByRole('button', { name: opts.tenant }).click();
  try {
    await page.waitForURL((url) => !url.pathname.startsWith('/login'));
  } catch (err) {
    const shown = await page
      .locator('.da-login-card')
      .innerText()
      .catch(() => '');
    throw new Error(
      `[e2e] connexion de ${username} non aboutie ; écran affiché :\n${shown}\n${String(err)}`,
    );
  }
}

/** Connexion de l'exploitant par l'écran : arrive sur la liste des espaces de la console. */
export async function loginAsOperator(page: Page): Promise<void> {
  await loginAs(page, OPERATOR_USER, OPERATOR_PASSWORD);
  await page.waitForURL('**/platform/tenants');
}

/** Client REST d'un autre utilisateur (à libérer par `dispose()` hors fixture). */
export async function apiAs(
  username: string,
  password: string,
  opts: LoginOptions = {},
): Promise<ApiClient> {
  return createApiClient({ token: await loginApi(username, password, opts) });
}

/**
 * Identité d'une page ouverte par `openPage` : un espace (son administrateur), l'exploitant, une
 * session vierge, ou le porteur d'un jeton (`{ token }`, donc aussi un `TestTenant`).
 */
export type Identity = 'main' | 'second' | 'operator' | 'anonymous' | { token: string };

export interface OpenPageOptions {
  /** Défaut : `main`, l'administrateur du premier espace. */
  as?: Identity;
  /** Défaut : la langue du test (option `langue`, français). */
  langue?: Langue;
  /** Ex. `{ width: 390, height: 844 }` pour un téléphone. */
  viewport?: { width: number; height: number };
  /** Chemin à ouvrir (sinon la page reste vierge). */
  path?: string;
}

function storageStateOf(identity: Identity) {
  if (identity === 'main') return ADMIN_STORAGE_STATE;
  if (identity === 'operator') return OPERATOR_STORAGE_STATE;
  if (identity === 'anonymous') return { cookies: [], origins: [] };
  return storageStateFor(identity === 'second' ? readSecondTenant().token : identity.token);
}

async function applyLangue(context: BrowserContext, langue: Langue): Promise<void> {
  // Le cookie est la seule source de la langue ; son absence vaut français.
  if (langue !== 'fr')
    await context.addCookies([{ name: 'docupro-locale', value: langue, url: WEB_URL }]);
}

async function openPageIn(browser: Browser, langue: Langue, opts: OpenPageOptions): Promise<Page> {
  const lang = opts.langue ?? langue;
  const context = await browser.newContext({
    storageState: storageStateOf(opts.as ?? 'main'),
    locale: BROWSER_LOCALES[lang],
    ...(opts.viewport ? { viewport: opts.viewport } : {}),
  });
  await applyLangue(context, lang);
  const page = await context.newPage();
  watchPage(page);
  if (opts.path) await gotoOnceMore(page, opts.path);
  return page;
}

export interface E2EOptions {
  /** Langue de `page` et de `openPage` : `test.use({ langue: 'ar' })`. Défaut : français. */
  langue: Langue;
}

export interface E2EFixtures {
  /** Client REST administrateur du premier espace, propre au test. */
  api: ApiClient;
  /** Client REST de l'administrateur du second espace. */
  secondApi: ApiClient;
  /** Client REST de l'exploitant (routes `platform/…`). */
  operatorApi: ApiClient;
  /** Second espace, commun à toute la suite : `{ tenantId, name, slug, admin, token }`. */
  secondTenant: TestTenant;
  /** Ouvre un espace neuf, propre au test, avec un administrateur utilisable. */
  newTenant: (opts?: CreateTenantOptions) => Promise<TestTenant>;
  /** Crée un compte membre du premier ET du second espace (administrateur des deux par défaut). */
  sharedAccount: (opts?: { isAdmin?: boolean }) => Promise<SharedAccount>;
  /** Ouvre une page dans un autre contexte : autre espace, autre compte, autre langue, autre taille. */
  openPage: (opts?: OpenPageOptions) => Promise<Page>;
  /** Connexion par l'écran de connexion. */
  loginAs: typeof loginAs;
  /** Connexion de l'exploitant par l'écran. */
  loginAsOperator: typeof loginAsOperator;
  /** Client REST d'un autre utilisateur, libéré en fin de test. */
  apiAs: typeof apiAs;
  /** E-mails envoyés par la pile. */
  mails: MailClient;
  /** Serveur IA simulé, propre au test ; inactif tant que `ai.enable(espace)` n'est pas appelé. */
  ai: FakeAi;
  /** Identifiant unique par appel. */
  uniq: (prefix?: string) => string;
}

interface E2EWorkerFixtures {
  /** Jeton administrateur partagé par le worker de test. */
  adminToken: string;
}

export const test = base.extend<E2EFixtures & E2EOptions, E2EWorkerFixtures>({
  langue: ['fr', { option: true }],
  locale: async ({ langue }, use) => {
    await use(BROWSER_LOCALES[langue]);
  },
  context: async ({ context, langue }, use) => {
    await applyLangue(context, langue);
    await use(context);
  },
  page: async ({ page }, use) => {
    watchPage(page);
    await use(page);
  },
  adminToken: [
    // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
    async ({}, use) => {
      await use(readAdminToken() ?? (await loginApi(ADMIN_USER, ADMIN_PASSWORD)));
    },
    { scope: 'worker' },
  ],
  api: async ({ adminToken }, use) => {
    const client = await createApiClient({ token: adminToken });
    await use(client);
    await client.dispose();
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  secondTenant: async ({}, use) => {
    await use(readSecondTenant());
  },
  secondApi: async ({ secondTenant }, use) => {
    const client = await createApiClient({ token: secondTenant.token });
    await use(client);
    await client.dispose();
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  operatorApi: async ({}, use) => {
    const client = await operatorClient();
    await use(client);
    await client.dispose();
  },
  newTenant: async ({ operatorApi }, use) => {
    await use((opts) => createTenant(operatorApi, opts));
  },
  sharedAccount: async ({ api, secondApi, mails }, use) => {
    await use((opts) => createSharedAccount([api, secondApi], mails, opts));
  },
  openPage: async ({ browser, langue }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (opts = {}) => {
      const page = await openPageIn(browser, langue, opts);
      contexts.push(page.context());
      return page;
    });
    await Promise.all(contexts.map((c) => c.close()));
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  loginAs: async ({}, use) => {
    await use(loginAs);
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  loginAsOperator: async ({}, use) => {
    await use(loginAsOperator);
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  apiAs: async ({}, use) => {
    const clients: ApiClient[] = [];
    await use(async (username, password, opts) => {
      const client = await apiAs(username, password, opts);
      clients.push(client);
      return client;
    });
    await Promise.all(clients.map((c) => c.dispose()));
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  mails: async ({}, use) => {
    await use(new MailClient());
  },
  ai: async ({ operatorApi }, use) => {
    const ai = await FakeAi.start(operatorApi);
    await use(ai);
    await ai.stop();
  },
  // eslint-disable-next-line no-empty-pattern -- fixture sans dépendance
  uniq: async ({}, use) => {
    await use(makeUniq);
  },
});
