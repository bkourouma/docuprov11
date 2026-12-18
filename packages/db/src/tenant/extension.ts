// Extension Prisma de cloisonnement des tenants : TOUJOURS ACTIVE (FR-013). Aucun mode
// « signalement » ou « désactivé », aucune variable d'environnement ne la contourne.
//
// Le crochet `query.$allOperations` de PREMIER NIVEAU (et non `$allModels.$allOperations`)
// reçoit aussi les opérations brutes (`$queryRaw`, `$queryRawUnsafe`, `$executeRaw`,
// `$executeRawUnsafe`, `$queryRawTyped`) avec `model` indéfini : elles exigent un contexte
// (tenant ou plateforme). Voir `scope.ts` pour les règles et les limites connues, et `raw.ts`
// pour le filtrage du SQL brut, qui reste à la charge de l'appelant.
//
// Clés étrangères scalaires (voir `fk-check.ts`) : après le cloisonnement des arguments, chaque
// écriture en contexte tenant vérifie, par UNE requête groupée par modèle cible et filtrée par
// tenant, que les clés fournies désignent des lignes du tenant courant. Seul le contexte
// plateforme `unscoped` (seeds, reprise, migrations) en est exempté ; il n'existe aucune option
// d'API ni variable d'environnement pour l'éteindre.
//
// Transactions :
//  - interactive (`$transaction(async (tx) => …)`) : le client `tx` porte la même extension ; la
//    requête d'existence passe par ce même `tx` (conservé dans un `AsyncLocalStorage` par une
//    extension `client` qui enveloppe `$transaction`) et voit donc les lignes non validées de la
//    transaction (parent créé puis enfant, dans la même transaction) ;
//  - par tableau (`$transaction([…])`) : chaque requête est contrôlée AVANT l'exécution du lot,
//    sur le client racine ; une clé étrangère vers une ligne créée par une autre requête du MÊME
//    tableau n'est pas encore visible et est refusée : créer le parent d'abord (ou utiliser la
//    forme interactive) ;
//  - hors transaction : client racine.
import { AsyncLocalStorage } from 'node:async_hooks';

import { Prisma, PrismaClient } from '@prisma/client';

import { getInternalScope, TenantViolationError } from './context';
import { generatedDatamodel, type DmmfDatamodelLike } from './dmmf';
import {
  clientForeignKeyExistence,
  collectForeignKeyRefs,
  verifyForeignKeys,
  type ForeignKeyExistence,
} from './fk-check';
import { scopeArgsInternal } from './scope';

export interface TenantExtensionOptions {
  /** DMMF à utiliser (tests) ; par défaut celui du client généré. */
  dmmf?: DmmfDatamodelLike;
}

/** Options du crochet seul (doublures de test) : la fonction d'existence remplace le client Prisma. */
export interface TenantQueryHandlerOptions extends TenantExtensionOptions {
  /**
   * Existence des clés étrangères (réservé aux doublures de test du crochet : l'extension réelle la
   * fournit toujours). Sans elle, une écriture qui fournit une clé étrangère à vérifier est REFUSÉE.
   */
  foreignKeys?: ForeignKeyExistence;
  /** Vérifier les modèles cibles en parallèle (hors transaction). */
  foreignKeysParallel?: boolean;
}

/** Paramètres reçus par le crochet `$allOperations` de premier niveau. */
export interface TenantQueryHookParams {
  model?: string;
  operation: string;
  args: unknown;
  query: (args: never) => PromiseLike<unknown>;
}

/** Crochet `$allOperations` : cloisonne les arguments, vérifie les clés étrangères, puis exécute la requête. */
export function createTenantQueryHandler(opts?: TenantQueryHandlerOptions) {
  const datamodel = opts?.dmmf ?? generatedDatamodel();
  return async function tenantIsolation({ model, operation, args, query }: TenantQueryHookParams) {
    const scope = getInternalScope();
    const scoped = scopeArgsInternal(model, operation, args, scope, datamodel);
    const refs = collectForeignKeyRefs(model, operation, scoped, scope, datamodel);
    if (refs.length > 0 && scope?.kind === 'tenant') {
      const existence = opts?.foreignKeys;
      if (!existence) {
        // Aucun moyen de vérifier : refus plutôt qu'écriture non contrôlée.
        throw new TenantViolationError('Contrôle des clés étrangères indisponible.');
      }
      await verifyForeignKeys(refs, scope.ctx.tenantId, existence, {
        parallel: opts?.foreignKeysParallel === true,
      });
    }
    return query(scoped as never);
  };
}

// ── Client de la transaction interactive courante ─────────────────────────────────────────────

interface ActiveTransaction {
  readonly client: Record<string, unknown>;
  active: boolean;
}

// Un seul stockage par processus (voir `context.ts`).
const TX_STORAGE_KEY = Symbol.for('@archivage/db/tenant-fk-transaction-storage');
type GlobalWithTxStorage = typeof globalThis & {
  [TX_STORAGE_KEY]?: AsyncLocalStorage<ActiveTransaction>;
};
const txGlobal = globalThis as GlobalWithTxStorage;
const txStorage: AsyncLocalStorage<ActiveTransaction> =
  txGlobal[TX_STORAGE_KEY] ?? (txGlobal[TX_STORAGE_KEY] = new AsyncLocalStorage<ActiveTransaction>());

/** Client à utiliser pour la requête d'existence : transaction interactive en cours, sinon `root`. */
function currentLookupClient(root: Record<string, unknown>): Record<string, unknown> {
  const tx = txStorage.getStore();
  return tx?.active ? tx.client : root;
}

/** Extension Prisma de cloisonnement (à appliquer par `client.$extends(...)`). */
export function createTenantExtension(opts?: TenantExtensionOptions) {
  return Prisma.defineExtension((root) => {
    const rootClient = root as unknown as Record<string, unknown>;
    const handler = createTenantQueryHandler({
      ...opts,
      foreignKeys: clientForeignKeyExistence(() => currentLookupClient(rootClient)),
      foreignKeysParallel: false,
    });
    const isolated = root.$extends({
      name: 'archivage-tenant-isolation',
      query: {
        $allOperations(params) {
          return handler(params as unknown as TenantQueryHookParams);
        },
      },
    });
    // Conserve le client `tx` d'une transaction interactive pour la requête d'existence. Le client
    // `isolated.$transaction` fournit un `tx` déjà étendu : le même cloisonnement s'y applique.
    const runTransaction = (isolated.$transaction as (...a: unknown[]) => unknown).bind(isolated);
    const scopedTransaction = ((...args: unknown[]) => {
      const [first, ...rest] = args;
      if (typeof first !== 'function') return runTransaction(first, ...rest);
      const callback = first as (tx: Record<string, unknown>) => Promise<unknown>;
      return runTransaction(async (tx: Record<string, unknown>) => {
        const scope: ActiveTransaction = { client: tx, active: true };
        try {
          return await txStorage.run(scope, () => callback(tx));
        } finally {
          scope.active = false;
        }
      }, ...rest);
    }) as unknown as typeof isolated.$transaction;
    // Le type du client reste celui de `isolated` : l'enveloppe ne change aucune signature.
    return isolated.$extends({
      name: 'archivage-tenant-transaction-scope',
      client: { $transaction: scopedTransaction },
    }) as unknown as typeof isolated;
  });
}

/** Client Prisma cloisonné : le SEUL à utiliser dans l'application. */
export function createPrismaClient(options?: Prisma.PrismaClientOptions) {
  return new PrismaClient(options).$extends(createTenantExtension());
}

export type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;
