/**
 * Rend utilisables les comptes fixes de la pile et produit leur session (storageState + jeton) :
 * l'administrateur du premier espace, l'exploitant de la plateforme et l'administrateur du second
 * espace.
 *
 * Le seed crée `admin` et `operateur` avec un mot de passe à changer : on le change par l'API, ce
 * qui lève l'obligation. Le second espace est ouvert au nom de l'exploitant. Tout est idempotent :
 * sur une pile réutilisée, la connexion avec le mot de passe définitif réussit d'emblée.
 */
import fs from 'node:fs';
import {
  ApiError,
  createApiClient,
  loginSession,
  type ApiClient,
  type LoginSession,
} from './api-client';
import {
  ADMIN_PASSWORD,
  ADMIN_USER,
  OPERATOR_PASSWORD,
  OPERATOR_USER,
  SECOND_ADMIN_PASSWORD,
  SECOND_ADMIN_USER,
  SECOND_TENANT,
  SEED_ADMIN_PASSWORD,
  SEED_OPERATOR_PASSWORD,
} from './constants';
import {
  ADMIN_STORAGE_STATE,
  ADMIN_TOKEN_FILE,
  AUTH_DIR,
  OPERATOR_STORAGE_STATE,
  OPERATOR_TOKEN_FILE,
  SECOND_TENANT_FILE,
  SECOND_TENANT_STORAGE_STATE,
  WEB_URL,
} from './env';
import { createTenant, type TestTenant } from './tenants';

/** Contenu d'un storageState Playwright portant le jeton du web (localStorage `token`). */
export function storageStateFor(token: string): {
  cookies: never[];
  origins: Array<{ origin: string; localStorage: Array<{ name: string; value: string }> }>;
} {
  return {
    cookies: [],
    origins: [{ origin: WEB_URL, localStorage: [{ name: 'token', value: token }] }],
  };
}

/** Session avec le mot de passe définitif, ou `null` s'il n'a pas encore été posé (401). */
async function trySession(username: string, password: string): Promise<LoginSession | null> {
  try {
    return await loginSession(username, password);
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

/** Ouvre la session d'un compte du seed, en changeant d'abord son mot de passe provisoire. */
async function openSeededAccount(opts: {
  username: string;
  password: string;
  provisional: string;
  changePath: string;
}): Promise<LoginSession> {
  const ready = await trySession(opts.username, opts.password);
  if (ready) return ready;
  const first = await loginSession(opts.username, opts.provisional);
  const api = await createApiClient({ token: first.accessToken });
  try {
    await api.post(opts.changePath, {
      currentPassword: opts.provisional,
      newPassword: opts.password,
    });
  } finally {
    await api.dispose();
  }
  return loginSession(opts.username, opts.password);
}

function writeSession(token: string, tokenFile: string, stateFile: string): void {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(tokenFile, token);
  fs.writeFileSync(stateFile, JSON.stringify(storageStateFor(token), null, 2));
}

/** Administrateur du premier espace : celui des fixtures `page` et `api`. */
export async function prepareAdmin(): Promise<string> {
  const { accessToken: token } = await openSeededAccount({
    username: ADMIN_USER,
    password: ADMIN_PASSWORD,
    provisional: SEED_ADMIN_PASSWORD,
    changePath: 'auth/change-password',
  });
  const me = await createApiClient({ token });
  try {
    const profile = await me.get<{ mustChangePwd?: boolean; isAdmin?: boolean }>('auth/me');
    if (profile.mustChangePwd || !profile.isAdmin) {
      throw new Error(`[e2e] l'administrateur n'est pas utilisable : ${JSON.stringify(profile)}`);
    }
  } finally {
    await me.dispose();
  }
  writeSession(token, ADMIN_TOKEN_FILE, ADMIN_STORAGE_STATE);
  return token;
}

/** Exploitant de la plateforme : session de console, sans espace. */
export async function prepareOperator(): Promise<string> {
  const session = await openSeededAccount({
    username: OPERATOR_USER,
    password: OPERATOR_PASSWORD,
    provisional: SEED_OPERATOR_PASSWORD,
    changePath: 'platform/operators/me/change-password',
  });
  if (!session.platform || session.mustChangePwd) {
    throw new Error(
      "[e2e] le compte exploitant n'ouvre pas la console de la plateforme (session inattendue)",
    );
  }
  writeSession(session.accessToken, OPERATOR_TOKEN_FILE, OPERATOR_STORAGE_STATE);
  return session.accessToken;
}

/** Second espace et son administrateur, ouverts une fois par base. */
export async function prepareSecondTenant(operatorToken: string): Promise<TestTenant> {
  const ready = await trySession(SECOND_ADMIN_USER, SECOND_ADMIN_PASSWORD);
  let tenant: TestTenant;
  if (ready?.tenant) {
    tenant = {
      ...ready.tenant,
      admin: { username: SECOND_ADMIN_USER, password: SECOND_ADMIN_PASSWORD },
      token: ready.accessToken,
    };
  } else {
    const operator = await createApiClient({ token: operatorToken });
    try {
      tenant = await createTenant(operator, {
        ...SECOND_TENANT,
        adminUsername: SECOND_ADMIN_USER,
        adminPassword: SECOND_ADMIN_PASSWORD,
      });
    } catch (err) {
      // Lancement précédent coupé entre l'ouverture de l'espace et le changement de mot de passe : le
      // mot de passe provisoire, montré une seule fois, est perdu.
      if (err instanceof ApiError && err.status === 409) {
        throw new Error(
          `[e2e] second espace à moitié créé, remontez une base neuve (e2e:up --fresh) : ${err.message}`,
        );
      }
      throw err;
    } finally {
      await operator.dispose();
    }
  }
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  fs.writeFileSync(SECOND_TENANT_FILE, JSON.stringify(tenant, null, 2));
  fs.writeFileSync(
    SECOND_TENANT_STORAGE_STATE,
    JSON.stringify(storageStateFor(tenant.token), null, 2),
  );
  return tenant;
}

/** Les trois identités, dans l'ordre de leurs dépendances. Renvoie le jeton de l'administrateur. */
export async function prepareAccounts(): Promise<string> {
  const [adminToken, operatorToken] = await Promise.all([prepareAdmin(), prepareOperator()]);
  await prepareSecondTenant(operatorToken);
  return adminToken;
}

function readText(file: string): string | null {
  try {
    return fs.readFileSync(file, 'utf8').trim() || null;
  } catch {
    return null;
  }
}

/** Jeton administrateur écrit par le global setup (null s'il est absent). */
export function readAdminToken(): string | null {
  return readText(ADMIN_TOKEN_FILE);
}

/** Jeton de l'exploitant écrit par le global setup (null s'il est absent). */
export function readOperatorToken(): string | null {
  return readText(OPERATOR_TOKEN_FILE);
}

/** Second espace préparé par le global setup. */
export function readSecondTenant(): TestTenant {
  const raw = readText(SECOND_TENANT_FILE);
  if (!raw)
    throw new Error(
      `[e2e] ${SECOND_TENANT_FILE} absent : la pile n'a pas été préparée (e2e:up ou pnpm e2e)`,
    );
  return JSON.parse(raw) as TestTenant;
}

/** Client REST de l'exploitant (routes /platform/… seulement), à libérer par `dispose()`. */
export async function operatorClient(): Promise<ApiClient> {
  return createApiClient({
    token:
      readOperatorToken() ?? (await loginSession(OPERATOR_USER, OPERATOR_PASSWORD)).accessToken,
  });
}
