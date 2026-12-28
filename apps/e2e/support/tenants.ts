/**
 * Espaces (tenants) de test : ouverture au nom de l'exploitant, et compte rattaché à plusieurs
 * espaces par le vrai parcours d'invitation (e-mails lus dans Mailpit).
 */
import { ApiError, createApiClient, loginSession, type ApiClient } from './api-client';
import type { MailClient } from './mails';
import { uniq } from './uniq';

export interface TestTenant {
  tenantId: number;
  name: string;
  slug: string;
  /** Administrateur de l'espace : mot de passe définitif, aucun changement exigé. */
  admin: { username: string; password: string };
  /** Jeton de cet administrateur. */
  token: string;
}

export interface CreateTenantOptions {
  name?: string;
  slug?: string;
  adminUsername?: string;
  adminPassword?: string;
  locale?: 'fr' | 'en' | 'es' | 'ar';
  /** Autres champs de `POST /platform/tenants` (contactEmail, country, timeZone…). */
  extra?: Record<string, unknown>;
}

interface CreatedTenant {
  tenantId: number;
  name: string;
  slug: string;
  firstAdmin?: { mode: 'direct'; login: string; provisionalPassword: string };
}

/** Ouvre un espace avec un administrateur directement utilisable (≈ 1 à 2 s). */
export async function createTenant(
  operator: ApiClient,
  opts: CreateTenantOptions = {},
): Promise<TestTenant> {
  const id = uniq('esp').toLowerCase();
  const username = opts.adminUsername ?? `admin-${id}`;
  const password = opts.adminPassword ?? 'E2e-Espace-2026';
  const created = await operator.post<CreatedTenant>('platform/tenants', {
    name: opts.name ?? `Espace ${id}`,
    slug: opts.slug ?? id,
    locale: opts.locale ?? 'fr',
    ...opts.extra,
    firstAdmin: { mode: 'direct', login: username, firstName: 'Admin', lastName: 'Espace' },
  });
  const provisional = created.firstAdmin?.provisionalPassword;
  if (!provisional)
    throw new Error(`[e2e] ouverture de l'espace ${created.slug} sans mot de passe provisoire`);
  const first = await loginSession(username, provisional);
  const api = await createApiClient({ token: first.accessToken });
  try {
    await api.post('auth/change-password', { currentPassword: provisional, newPassword: password });
  } finally {
    await api.dispose();
  }
  const session = await loginSession(username, password);
  return {
    tenantId: created.tenantId,
    name: created.name,
    slug: created.slug,
    admin: { username, password },
    token: session.accessToken,
  };
}

export interface SharedAccount {
  /** Adresse prouvée, qui est aussi l'identifiant de connexion. */
  email: string;
  password: string;
}

/**
 * Crée un compte membre de plusieurs espaces : invité dans le premier (le lien reçu crée le compte
 * et prouve l'adresse), puis dans les suivants (invitation acceptée par le compte connecté).
 * `admins` : clients REST administrateurs des espaces à rejoindre, dans l'ordre.
 */
export async function createSharedAccount(
  admins: ApiClient[],
  mails: MailClient,
  opts: { isAdmin?: boolean; firstName?: string; lastName?: string } = {},
): Promise<SharedAccount> {
  const account: SharedAccount = {
    email: `${uniq('multi').toLowerCase()}@docupro-e2e.test`,
    password: 'E2e-Multi-2026',
  };
  const tenantIds: number[] = [];
  for (const [index, admin] of admins.entries()) {
    const { tenant } = await admin.get<{ tenant: { tenantId: number } }>('auth/me');
    const seen = await mails.list({ to: account.email });
    await admin.post('invitations', { email: account.email, isAdmin: opts.isAdmin ?? true });
    const mail = await mails.wait({ to: account.email, ignore: seen });
    const token = mails.token(mail, '/accept-invitation');
    if (index === 0) {
      const anon = await createApiClient();
      try {
        await retryWhenThrottled(() =>
          anon.post('auth/invitations/accept', {
            token,
            firstName: opts.firstName ?? 'Awa',
            lastName: opts.lastName ?? 'Partagée',
            password: account.password,
          }),
        );
      } finally {
        await anon.dispose();
      }
    } else {
      const session = await loginSession(account.email, account.password, {
        tenantId: tenantIds[0],
      });
      const self = await createApiClient({ token: session.accessToken });
      try {
        await self.post('invitations/accept-authenticated', { token });
      } finally {
        await self.dispose();
      }
    }
    tenantIds.push(tenant.tenantId);
  }
  return account;
}

/**
 * Rejoue une fois, après une minute, un appel refusé par un limiteur de débit (429) : toute la suite
 * partage la même adresse.
 */
export async function retryWhenThrottled<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 429) throw err;
    await new Promise((resolve) => setTimeout(resolve, 61_000));
    return call();
  }
}
