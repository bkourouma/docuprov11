import { runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';

// Aide des tests d'intégration de l'assistant : un tenant NEUF par suite (créé en contexte plateforme), des
// tests exécutés dans son contexte, et une suppression complète de ses données en fin de suite.
// Réservé aux tests ; ne s'exécute que sur la base jetable désignée par WF_TEST_DATABASE_URL.

/** Refuse de toucher la base de développement. */
export function assertDisposableDatabase(url: string | undefined): asserts url is string {
  if (!url) throw new Error('WF_TEST_DATABASE_URL est requis.');
  if (process.env.DATABASE_URL && process.env.DATABASE_URL === url) {
    throw new Error('WF_TEST_DATABASE_URL pointe vers DATABASE_URL : refus de toucher la base de développement.');
  }
}

/** Crée un tenant neuf (nom et identifiant public uniques) et renvoie son identifiant. */
export async function createIntegrationTenant(prisma: ExtendedPrismaClient, tag: string): Promise<number> {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const tenant = await runAsPlatform(() =>
    prisma.tenant.create({ data: { name: `Essai ${tag} ${stamp}`, slug: `essai-${tag}-${stamp}` } }),
  );
  return tenant.tenantId;
}

/** Exécute `fn` dans le contexte du tenant. */
export const inTenant = <T>(tenantId: number, fn: () => Promise<T>): Promise<T> => runAsTenant(tenantId, fn);

/**
 * Supprime TOUTES les lignes du tenant (déclencheurs de garde neutralisés le temps d'une transaction) puis le
 * tenant lui-même. Les tables sont découvertes par la présence d'une colonne `tenant_id`.
 */
export async function dropIntegrationTenant(prisma: ExtendedPrismaClient, tenantId: number): Promise<void> {
  if (!Number.isInteger(tenantId) || tenantId <= 0) return;
  await runAsPlatform(async () => {
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT c.table_name FROM information_schema.columns c
        JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
       WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id' AND t.table_type = 'BASE TABLE'
         AND c.table_name <> 'tenant'`;
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`);
        for (const { table_name } of tables) {
          if (!/^[a-z_][a-z0-9_]*$/.test(table_name)) continue;
          await tx.$executeRawUnsafe(`DELETE FROM "${table_name}" WHERE "tenant_id" = ${Math.trunc(tenantId)}`);
        }
        await tx.$executeRawUnsafe(`DELETE FROM "tenant" WHERE "tenant_id" = ${Math.trunc(tenantId)}`);
      },
      { timeout: 120_000 },
    );
  });
}
