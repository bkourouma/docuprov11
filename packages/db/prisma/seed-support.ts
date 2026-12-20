// Socle commun des seeds et scripts de maintenance (lot 0 « Fondations multi-tenant »).
//
// Toute requête sur un modèle « tenant » exige un contexte : les scripts tournent donc dans le
// tenant 1 (l'installation reprise par la migration `20261218120000_multi_tenant`). Les modèles
// « plateforme » (tenant, compte…) ne s'écrivent que dans `runAsPlatform`.
import { createPrismaClient, enterTenantContext, runAsPlatform } from '../src';

type SeedClient = ReturnType<typeof createPrismaClient>;

/** Identifiant du premier tenant (installation d'origine reprise par la migration). */
export const FIRST_TENANT_ID = 1;

/**
 * Crée le client Prisma étendu (cloisonnement toujours actif) et pose le contexte du tenant 1
 * pour toute la suite du script.
 */
export function createSeedClient(): SeedClient {
  const prisma = createPrismaClient();
  enterTenantContext(FIRST_TENANT_ID);
  return prisma;
}

/**
 * Garantit l'existence du tenant 1 (cas d'une base vide, où la migration n'a rien à reprendre).
 * Idempotent : un tenant déjà présent n'est pas modifié. Recale la séquence des identifiants
 * pour que les prochains tenants ne rentrent pas en collision avec l'identifiant 1.
 */
export async function ensureFirstTenant(prisma: SeedClient): Promise<void> {
  await runAsPlatform(
    async () => {
      await prisma.tenant.upsert({
        where: { tenantId: FIRST_TENANT_ID },
        update: {},
        create: {
          tenantId: FIRST_TENANT_ID,
          name: 'Organisation principale',
          slug: 'principal',
          locale: 'fr',
          timeZone: 'UTC',
          status: 'active',
        },
      });
      await prisma.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('tenant', 'tenant_id'), GREATEST((SELECT COALESCE(MAX(tenant_id), 1) FROM tenant), 1), true)`,
      );
    },
    { unscoped: true, reason: 'seed : premier tenant' },
  );
}

/**
 * Retrouve ou crée l'appartenance (app_user) d'un compte dans le tenant 1.
 * `login` est unique sur toute la plateforme : on crée donc le compte d'abord (retrouvé par son
 * identifiant), puis l'appartenance qui le désigne. Le mot de passe n'est posé qu'à la création.
 */
export async function ensureMember(
  prisma: SeedClient,
  opts: {
    login: string;
    firstName: string;
    lastName: string;
    email?: string | null;
    passwordHash: string;
    mustChangePwd?: boolean;
    isAdmin?: boolean;
    roleId?: number | null;
    serviceId?: number | null;
  },
): Promise<{ userId: number; accountId: number }> {
  const account = await runAsPlatform(
    async () => {
      const existing = await prisma.account.findUnique({ where: { login: opts.login } });
      if (existing) return existing;
      return prisma.account.create({
        data: {
          login: opts.login,
          firstName: opts.firstName,
          lastName: opts.lastName,
          contactEmail: opts.email ?? null,
          passwordHash: opts.passwordHash,
          mustChangePwd: opts.mustChangePwd ?? false,
        },
      });
    },
    { unscoped: true, reason: 'seed : compte' },
  );

  // Pas d'`upsert` : le déclencheur « une seule appartenance » se déclenche aussi sur la tentative
  // d'insertion d'un upsert, et refuserait une relance. On cherche donc, puis on met à jour ou on crée.
  const found = await prisma.appUser.findUnique({
    where: { tenantId_accountId: { tenantId: FIRST_TENANT_ID, accountId: account.accountId } },
  });
  if (found) {
    await prisma.appUser.update({
      where: { userId: found.userId },
      data: {
        ...(opts.isAdmin !== undefined ? { isAdmin: opts.isAdmin } : {}),
        ...(opts.roleId !== undefined ? { roleId: opts.roleId } : {}),
        isDisabled: false,
      },
    });
    return { userId: found.userId, accountId: account.accountId };
  }
  const member = await prisma.appUser.create({
    data: {
      tenantId: FIRST_TENANT_ID,
      accountId: account.accountId,
      username: opts.login,
      firstName: opts.firstName,
      lastName: opts.lastName,
      fullName: `${opts.firstName} ${opts.lastName}`,
      email: opts.email ?? null,
      passwordHash: opts.passwordHash,
      mustChangePwd: opts.mustChangePwd ?? false,
      isAdmin: opts.isAdmin ?? false,
      ...(opts.roleId !== undefined ? { roleId: opts.roleId } : {}),
      ...(opts.serviceId !== undefined ? { serviceId: opts.serviceId } : {}),
    },
  });
  return { userId: member.userId, accountId: account.accountId };
}
