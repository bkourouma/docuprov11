// Extension Prisma de cloisonnement des tenants : TOUJOURS ACTIVE (FR-013). Aucun mode
// « signalement » ou « désactivé », aucune variable d'environnement ne la contourne.
//
// Le crochet `query.$allOperations` de PREMIER NIVEAU (et non `$allModels.$allOperations`)
// reçoit aussi les opérations brutes (`$queryRaw`, `$queryRawUnsafe`, `$executeRaw`,
// `$executeRawUnsafe`, `$queryRawTyped`) avec `model` indéfini : elles exigent un contexte
// (tenant ou plateforme). Voir `scope.ts` pour les règles et les limites connues, et `raw.ts`
// pour le filtrage du SQL brut, qui reste à la charge de l'appelant.
//
// Transactions : le client d'une transaction interactive (`$transaction(async (tx) => …)`) porte
// la même extension, et les requêtes d'un `$transaction([…])` passent par le même crochet ; le
// contexte est lu à l'exécution de chaque opération.
import { Prisma, PrismaClient } from '@prisma/client';

import { getInternalScope } from './context';
import { generatedDatamodel, type DmmfDatamodelLike } from './dmmf';
import { scopeArgsInternal } from './scope';

export interface TenantExtensionOptions {
  /** DMMF à utiliser (tests) ; par défaut celui du client généré. */
  dmmf?: DmmfDatamodelLike;
}

/** Paramètres reçus par le crochet `$allOperations` de premier niveau. */
export interface TenantQueryHookParams {
  model?: string;
  operation: string;
  args: unknown;
  query: (args: never) => PromiseLike<unknown>;
}

/** Crochet `$allOperations` : cloisonne les arguments, puis exécute la requête. */
export function createTenantQueryHandler(opts?: TenantExtensionOptions) {
  const datamodel = opts?.dmmf ?? generatedDatamodel();
  return async function tenantIsolation({ model, operation, args, query }: TenantQueryHookParams) {
    const scoped = scopeArgsInternal(model, operation, args, getInternalScope(), datamodel);
    return query(scoped as never);
  };
}

/** Extension Prisma de cloisonnement (à appliquer par `client.$extends(...)`). */
export function createTenantExtension(opts?: TenantExtensionOptions) {
  const handler = createTenantQueryHandler(opts);
  return Prisma.defineExtension({
    name: 'archivage-tenant-isolation',
    query: {
      $allOperations(params) {
        return handler(params as unknown as TenantQueryHookParams);
      },
    },
  });
}

/** Client Prisma cloisonné : le SEUL à utiliser dans l'application. */
export function createPrismaClient(options?: Prisma.PrismaClientOptions) {
  return new PrismaClient(options).$extends(createTenantExtension());
}

export type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;
