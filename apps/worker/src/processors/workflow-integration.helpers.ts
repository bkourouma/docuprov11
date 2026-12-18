// Docu-Flow, socle multi-tenant : outils communs aux specs d'intégration du worker (PostgreSQL RÉEL).
// Ces specs travaillent sur le schéma migré complet, avec le client étendu `createPrismaClient()` : les tenants et
// les comptes sont créés en contexte plateforme, les données métier dans `runAsTenant`. Aucune table n'est créée à la
// main. Les données de test portent un identifiant d'exécution ; les tenants créés sont suspendus en fin de test pour
// que les ticks globaux suivants ne les traitent plus (le journal `wf_event_log` est en ajout seul : base jetable).
import { createPrismaClient, runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';
import type { PrismaClient } from '@prisma/client';

export const testDbUrl = process.env.WF_TEST_DATABASE_URL || undefined;

/** Les specs se lancent seulement si une base jetable est fournie. */
export const describeDb = testDbUrl ? describe : describe.skip;

function databaseName(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ''));
  } catch {
    return '';
  }
}

/** Client étendu sur la base jetable ; refuse une base qui ne ressemble pas à une base de test. */
export function openTestDb(): ExtendedPrismaClient {
  const url = testDbUrl as string;
  if (process.env.DATABASE_URL === url && !/^(mt_|.*test)/i.test(databaseName(url))) {
    throw new Error('WF_TEST_DATABASE_URL pointe vers DATABASE_URL (base non jetable) : refus de toucher cette base.');
  }
  return createPrismaClient({ datasourceUrl: url });
}

/** Le processeur attend un `PrismaClient` ; le client étendu en est la forme cloisonnée. */
export const asPrismaClient = (db: ExtendedPrismaClient): PrismaClient => db as unknown as PrismaClient;

export interface TestMember {
  userId: number;
  userGroupId: number;
}

export interface TestTenant {
  tenantId: number;
  groupId: number;
  /** Le premier membre est administrateur du tenant. */
  members: TestMember[];
}

/**
 * Crée un tenant (contexte plateforme), puis un groupe et `memberCount` membres (comptes plateforme distincts,
 * appartenances et groupes dans le contexte du tenant). `suspended` : tenant créé suspendu.
 */
export async function createTestTenant(
  db: ExtendedPrismaClient,
  run: string,
  tag: string,
  opts: { suspended?: boolean; memberCount?: number } = {},
): Promise<TestTenant> {
  const slug = `wf-${tag}-${run}`.toLowerCase();
  const memberCount = opts.memberCount ?? 3;
  const { tenantId, accountIds } = await runAsPlatform(async () => {
    const tenant = await db.tenant.create({
      data: { name: `wf ${tag} ${run}`, slug, ...(opts.suspended ? { status: 'suspended' } : {}) },
      select: { tenantId: true },
    });
    const ids: number[] = [];
    for (let i = 0; i < memberCount; i += 1) {
      const account = await db.account.create({
        data: { login: `${slug}-u${i}`, firstName: 'Test', lastName: `Membre ${i}` },
        select: { accountId: true },
      });
      ids.push(account.accountId);
    }
    return { tenantId: tenant.tenantId, accountIds: ids };
  });
  return runAsTenant(tenantId, async () => {
    const group = await db.appGroup.create({ data: { name: `groupe ${tag} ${run}` }, select: { groupId: true } });
    const members: TestMember[] = [];
    for (const [i, accountId] of accountIds.entries()) {
      const user = await db.appUser.create({
        data: {
          accountId,
          username: `${slug}-u${i}`,
          firstName: 'Test',
          lastName: `Membre ${i}`,
          isAdmin: i === 0,
        },
        select: { userId: true },
      });
      const link = await db.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId },
        select: { userGroupId: true },
      });
      members.push({ userId: user.userId, userGroupId: link.userGroupId });
    }
    return { tenantId, groupId: group.groupId, members };
  });
}

/** Fin de test : suspend les tenants créés (les ticks globaux suivants les ignorent). */
export async function suspendTestTenants(db: ExtendedPrismaClient, tenantIds: number[]): Promise<void> {
  if (tenantIds.length === 0) return;
  await runAsPlatform(() =>
    db.tenant.updateMany({ where: { tenantId: { in: tenantIds } }, data: { status: 'suspended' } }),
  );
}
