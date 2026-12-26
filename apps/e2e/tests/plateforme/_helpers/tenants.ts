/**
 * Ce que les fixtures communes ne couvrent pas : l'organisation ouverte avec invitation par e-mail
 * (`newTenant` ouvre toujours un compte direct), la suspension et les membres.
 */
import { uniq } from '../../../fixtures';
import { createApiClient, type ApiClient, type TestTenant } from '../../../support';

/** Mot de passe des comptes créés par ce module (valeur de test, pile jetable). */
export const MEMBER_PASSWORD = 'E2e-Plateforme-2026';

export interface TenantIdentity {
  name: string;
  slug: string;
  /** Adresse de la personne invitée comme premier administrateur. */
  adminEmail: string;
}

export interface InvitedTenant extends TenantIdentity {
  tenantId: number;
  invitationId: number;
}

/** Nom, identifiant court et adresse propres à un test. */
export function tenantIdentity(prefix = 'PLA'): TenantIdentity {
  const name = uniq(prefix);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return { name, slug, adminEmail: `${slug}@docupro-e2e.test` };
}

/** Ouvre une organisation sans compte et invite son premier administrateur par e-mail. */
export async function openInvitedTenant(
  operator: ApiClient,
  overrides: Partial<TenantIdentity> = {},
): Promise<InvitedTenant> {
  const identity = { ...tenantIdentity(), ...overrides };
  const opened = await operator.post<{
    tenantId: number;
    firstAdmin: { mode: 'invitation'; invitationId: number; deliveryStatus: string };
  }>(
    'platform/tenants',
    {
      name: identity.name,
      slug: identity.slug,
      locale: 'fr',
      timeZone: 'UTC',
      firstAdmin: { mode: 'invitation', name: `Admin ${identity.name}`, email: identity.adminEmail },
    },
    { headers: { 'Idempotency-Key': `e2e-${identity.slug}` } },
  );
  if (opened.firstAdmin.deliveryStatus !== 'sent') {
    throw new Error('[e2e] l’invitation n’est pas partie : la pile doit envoyer ses e-mails vers Mailpit');
  }
  return { ...identity, tenantId: opened.tenantId, invitationId: opened.firstAdmin.invitationId };
}

export async function setTenantSuspended(
  operator: ApiClient,
  tenantId: number,
  suspended: boolean,
  reason = 'Essai automatique',
): Promise<void> {
  await operator.post(`platform/tenants/${tenantId}/${suspended ? 'suspend' : 'reactivate'}`, { reason });
}

/** Crée un membre (identifiant libre) dans l'organisation ; renvoie son identifiant. */
export async function createMember(
  tenant: TestTenant,
  overrides: { firstName?: string; roleId?: number } = {},
): Promise<string> {
  const username = uniq('membre').toLowerCase();
  const admin = await createApiClient({ token: tenant.token });
  try {
    await admin.post('users', {
      username,
      firstName: overrides.firstName ?? 'Aminata',
      lastName: 'Essai',
      password: MEMBER_PASSWORD,
      ...(overrides.roleId === undefined ? {} : { roleId: overrides.roleId }),
    });
  } finally {
    await admin.dispose();
  }
  return username;
}
