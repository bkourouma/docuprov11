// Liste blanche du garde « new PrismaClient( » (voir prisma-client.guard.spec.ts).
//
// Le client Prisma non étendu ne filtre rien par tenant : seul `createPrismaClient()`
// (packages/db) doit l'instancier. Les dossiers de packages/db sont hors périmètre (seeds
// compris). Toute autre occurrence est listée ici avec sa raison ; une entrée qui ne correspond
// plus à rien fait échouer le test.

export interface PrismaClientAllowEntry {
  /** Chemin relatif POSIX du fichier. */
  file: string;
  /** Nombre exact d'instanciations attendues dans le fichier. */
  count: number;
  reason: string;
}

export const PRISMA_CLIENT_ALLOWLIST: readonly PrismaClientAllowEntry[] = [
  {
    file: 'apps/api/src/common/tenant/tenant-extension.spec.ts',
    count: 1,
    reason:
      "Test de l'extension : le client de base est volontairement non étendu pour y poser " +
      "createTenantExtension() puis une capture d'opérations (aucune connexion n'est ouverte).",
  },
  {
    file: 'apps/api/src/common/tenant/tenant-auth-lookup.spec.ts',
    count: 1,
    reason:
      "Test des lectures d'authentification : même montage que le test de l'extension " +
      '(client de base + extension + capture), sans connexion.',
  },
  {
    file: 'apps/api/src/common/tenant/tenant-fk.integration.spec.ts',
    count: 1,
    reason:
      "Test d'intégration de l'extension : client de base non étendu pour y poser l'extension et " +
      "compter les requêtes SQL émises (journal d'événements du client de base).",
  },
  {
    file: 'apps/api/src/modules/platform/platform.integration.spec.ts',
    count: 1,
    reason:
      "Test d'intégration sur base jetable : second client non étendu pour vérifier directement " +
      "en base ce que l'extension a écrit (contrôle indépendant du cloisonnement).",
  },
];
