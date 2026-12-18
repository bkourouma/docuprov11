// Contexte d'exécution multi-tenant (lot 0 « Fondations multi-tenant »).
//
// Chaque opération de base de données lit, AU MOMENT DE SON EXÉCUTION, le contexte porté par
// `AsyncLocalStorage` : un contexte « tenant » (toutes les requêtes sont restreintes à ce tenant),
// un contexte « plateforme » (exploitant, authentification, reprise), ou rien du tout (refus).
//
// Règles :
//  - le contexte suit les fonctions asynchrones (promesses, minuteries, callbacks) lancées dans
//    `runAsTenant` / `runAsPlatform` ;
//  - en cas d'imbrication, le contexte le plus interne l'emporte, et il cesse à la sortie de la
//    fonction ;
//  - aucun réglage, aucune variable d'environnement ne permet de s'en passer (FR-013) ;
//  - `runAsPlatform({ unscoped: true })` (aucun filtrage) est RÉSERVÉ à `packages/db`, aux seeds,
//    aux migrations et à la reprise de données : jamais dans l'API ni dans le worker. L'auth passe
//    par les helpers étroits de `auth-memberships.ts`.
//
// Un troisième contexte, INTERNE au paquet et non exporté, sert à la lecture des appartenances
// d'un compte au moment de l'authentification (`auth-lookup.ts`) : il n'est posé que par les
// helpers de `auth-memberships.ts`.
import { AsyncLocalStorage } from 'node:async_hooks';

/** Identité d'exécution dans un tenant. `userId` / `accountId` sont nuls pour un traitement automatique. */
export interface TenantContext {
  tenantId: number;
  userId: number | null;
  accountId: number | null;
  isOperator: boolean;
}

/** Options du contexte plateforme. `unscoped` est réservé à la reprise, aux migrations et aux seeds. */
export interface PlatformContextOptions {
  unscoped?: boolean;
  reason?: string;
}

/** État porté par le stockage asynchrone : soit un tenant, soit la plateforme. */
export type TenantScope =
  | { readonly kind: 'tenant'; readonly ctx: Readonly<TenantContext> }
  | { readonly kind: 'platform'; readonly unscoped: boolean; readonly reason?: string };

/**
 * Contexte INTERNE « recherche d'authentification » : lecture des appartenances (`AppUser`) d'UN
 * compte, dans tous ses tenants, avec une sélection fixe. Non exporté par `index.ts`.
 */
export interface AuthLookupScope {
  readonly kind: 'auth-lookup';
  readonly accountId: number;
}

/** Tout ce que le stockage peut porter (usage interne au paquet). */
export type InternalScope = TenantScope | AuthLookupScope;

/** Aucune opération n'est possible : ni contexte tenant ni contexte plateforme. */
export class TenantContextMissingError extends Error {
  readonly code = 'TENANT_CONTEXT_MISSING';
  constructor(
    message = 'Opération de base de données hors de tout contexte tenant ou plateforme.',
  ) {
    super(message);
    this.name = 'TenantContextMissingError';
  }
}

/** Opération refusée par le cloisonnement (le message ne nomme jamais de tenant). */
export class TenantViolationError extends Error {
  readonly code = 'TENANT_VIOLATION';
  constructor(message = 'Opération refusée par le cloisonnement des tenants.') {
    super(message);
    this.name = 'TenantViolationError';
  }
}

/**
 * Clé étrangère scalaire qui ne désigne aucune ligne du tenant courant (ligne absente ou d'un autre
 * tenant : les deux cas sont indiscernables). Le message est générique et ne nomme ni modèle ni
 * identifiant ; la couche HTTP la traduit en réponse « introuvable ».
 */
export class TenantForeignKeyError extends TenantViolationError {
  readonly reason = 'FOREIGN_KEY_NOT_FOUND';
  constructor(message = 'Élément introuvable.') {
    super(message);
    this.name = 'TenantForeignKeyError';
  }
}

// Un seul stockage par processus, même si le module est chargé deux fois (sources et build,
// deux copies résolues par des chemins différents) : sinon un contexte posé par une copie serait
// invisible pour l'autre, et toutes les requêtes seraient refusées.
const STORAGE_KEY = Symbol.for('@archivage/db/tenant-scope-storage');
type GlobalWithStorage = typeof globalThis & {
  [STORAGE_KEY]?: AsyncLocalStorage<InternalScope>;
};
const globalRef = globalThis as GlobalWithStorage;
const storage: AsyncLocalStorage<InternalScope> =
  globalRef[STORAGE_KEY] ?? (globalRef[STORAGE_KEY] = new AsyncLocalStorage<InternalScope>());

function normalizeContext(ctx: TenantContext | number): Readonly<TenantContext> {
  const value: TenantContext =
    typeof ctx === 'number'
      ? { tenantId: ctx, userId: null, accountId: null, isOperator: false }
      : {
          tenantId: ctx.tenantId,
          userId: ctx.userId ?? null,
          accountId: ctx.accountId ?? null,
          isOperator: ctx.isOperator === true,
        };
  if (!Number.isSafeInteger(value.tenantId) || value.tenantId <= 0) {
    throw new TypeError('Identifiant de tenant invalide : entier strictement positif attendu.');
  }
  return Object.freeze(value);
}

function tenantScope(ctx: TenantContext | number): TenantScope {
  return Object.freeze({ kind: 'tenant' as const, ctx: normalizeContext(ctx) });
}

/**
 * Une requête Prisma (`PrismaPromise`) est PARESSEUSE : elle ne s'exécute qu'à son premier
 * `then`, donc là où on l'attend. `runAsTenant(A, () => prisma.document.findMany())` attendu
 * HORS de `runAsTenant` s'exécuterait sans contexte, voire dans le contexte englobant (un autre
 * tenant). On la démarre donc DANS le contexte, et on rend une promesse native.
 * Conséquence : le résultat n'est plus une `PrismaPromise` et ne peut pas entrer dans un
 * `$transaction([...])` (Prisma le refuse) : placer `runAsTenant` AUTOUR du `$transaction`.
 */
function startLazyQuery<T>(result: T): T {
  if (
    result !== null &&
    typeof result === 'object' &&
    (result as { [Symbol.toStringTag]?: unknown })[Symbol.toStringTag] === 'PrismaPromise'
  ) {
    const lazy = result as unknown as PromiseLike<unknown>;
    return new Promise((resolve, reject) => {
      lazy.then(resolve, reject);
    }) as unknown as T;
  }
  return result;
}

/** Exécute `fn` dans le contexte du tenant (un nombre = tenantId seul : worker, jobs, scripts). */
export function runAsTenant<T>(ctx: TenantContext | number, fn: () => T): T {
  return storage.run(tenantScope(ctx), () => startLazyQuery(fn()));
}

/**
 * Exécute `fn` dans le contexte « plateforme » : modèles plateforme, catalogues communs en
 * écriture, modèles tenant de `OPERATOR_ACCESSIBLE_TENANT_MODELS` sans filtre. Avec
 * `{ unscoped: true }` : aucun filtrage ; RÉSERVÉ à `packages/db`, aux seeds, aux migrations et à
 * la reprise de données (jamais dans l'API ni dans le worker).
 */
export function runAsPlatform<T>(fn: () => T, opts?: PlatformContextOptions): T {
  const scope: TenantScope = Object.freeze({
    kind: 'platform' as const,
    unscoped: opts?.unscoped === true,
    ...(opts?.reason !== undefined ? { reason: opts.reason } : {}),
  });
  return storage.run(scope, () => startLazyQuery(fn()));
}

/**
 * Pose le contexte tenant pour la suite de l'exécution asynchrone courante
 * (`AsyncLocalStorage.enterWith`). Réservé aux scripts et seeds : dans l'API, utiliser `runAsTenant`.
 */
export function enterTenantContext(ctx: TenantContext | number): void {
  storage.enterWith(tenantScope(ctx));
}

/**
 * INTERNE au paquet (non exporté par `index.ts`) : exécute `fn` dans le contexte de recherche
 * d'authentification du compte `accountId`. Seuls les helpers de `auth-memberships.ts` l'appellent.
 */
export function runInAuthLookupScope<T>(accountId: number, fn: () => T): T {
  if (!Number.isSafeInteger(accountId) || accountId <= 0) {
    throw new TypeError('Identifiant de compte invalide : entier strictement positif attendu.');
  }
  const scope: AuthLookupScope = Object.freeze({ kind: 'auth-lookup' as const, accountId });
  return storage.run(scope, () => startLazyQuery(fn()));
}

/** INTERNE au paquet : contexte brut, contexte de recherche d'authentification compris. */
export function getInternalScope(): InternalScope | undefined {
  return storage.getStore();
}

/** Contexte complet (tenant ou plateforme) ; `undefined` hors contexte. */
export function getTenantScope(): TenantScope | undefined {
  const scope = storage.getStore();
  return scope?.kind === 'auth-lookup' ? undefined : scope;
}

/** Contexte tenant courant ; `undefined` hors contexte tenant (y compris en contexte plateforme). */
export function getTenantContext(): TenantContext | undefined {
  const scope = storage.getStore();
  return scope?.kind === 'tenant' ? scope.ctx : undefined;
}

/** Contexte tenant courant, ou `TenantContextMissingError`. */
export function requireTenantContext(): TenantContext {
  const ctx = getTenantContext();
  if (!ctx) throw new TenantContextMissingError('Contexte tenant requis.');
  return ctx;
}

/** Identifiant du tenant courant, ou `TenantContextMissingError`. */
export function currentTenantId(): number {
  return requireTenantContext().tenantId;
}

/** Vrai dans `runAsPlatform` (avec ou sans `unscoped`) et hors de tout `runAsTenant` plus interne. */
export function isPlatformContext(): boolean {
  return storage.getStore()?.kind === 'platform';
}
