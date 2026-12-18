import { runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';

// Aides des specs d'intégration workflow (PostgreSQL RÉEL, client étendu) : création d'un tenant NEUF (contexte
// plateforme) et des appartenances (acteurs) qu'il faut y rattacher, car le moteur relit tout acteur dans le tenant
// courant. Les tenants créés ne sont pas supprimés (le journal d'événements est en ajout seul) : une base jetable.

/** Refuse une base qui est celle de développement. */
export function assertDisposableDatabase(url: string | undefined): asserts url is string {
  if (!url) throw new Error('WF_TEST_DATABASE_URL non définie.');
  if (process.env.DATABASE_URL && process.env.DATABASE_URL === url) {
    throw new Error('WF_TEST_DATABASE_URL pointe vers DATABASE_URL : refus de toucher la base de développement.');
  }
}

/** Tenant neuf (contexte plateforme). `tag` : fragment court, minuscules et tirets. */
export async function createItTenant(prisma: ExtendedPrismaClient, tag: string): Promise<number> {
  const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  const tenant = await runAsPlatform(() =>
    prisma.tenant.create({ data: { name: `Essai ${tag} ${stamp}`, slug: `essai-${tag}-${stamp}` } }),
  );
  return tenant.tenantId;
}

export interface ItMember {
  userId: number;
  userGroupId: number;
}

/**
 * Crée dans le tenant `tenantId` un groupe et une appartenance par entrée de `userGroupIds` (identifiant d'appartenance
 * imposé ; `null` : attribué par la base). Les identifiants imposés doivent être uniques à l'échelle de la base.
 */
export async function createItMembers(
  prisma: ExtendedPrismaClient,
  tenantId: number,
  tag: string,
  userGroupIds: Array<number | null>,
  opts: { isAdmin?: boolean } = {},
): Promise<ItMember[]> {
  const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  return runAsTenant(tenantId, async () => {
    const group = await prisma.appGroup.create({ data: { name: `Groupe ${tag} ${stamp}` } });
    const out: ItMember[] = [];
    let i = 0;
    for (const id of userGroupIds) {
      i += 1;
      const user = await prisma.appUser.create({
        data: { username: `essai-${tag}-${stamp}-${i}`, firstName: 'Essai', lastName: `${tag} ${i}`, isAdmin: opts.isAdmin ?? false },
      });
      const ug = await prisma.appUserGroup.create({
        data: { ...(id != null ? { userGroupId: id } : {}), userId: user.userId, groupId: group.groupId },
      });
      out.push({ userId: user.userId, userGroupId: ug.userGroupId });
    }
    return out;
  });
}
