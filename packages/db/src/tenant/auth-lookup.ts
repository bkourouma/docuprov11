// Règles du contexte INTERNE « recherche d'authentification » (non exporté par `index.ts`).
//
// À l'authentification, on doit lire les appartenances (`AppUser`) d'UN compte dans TOUS ses
// tenants, avant qu'un tenant ne soit choisi. Ce n'est ni un contexte tenant, ni un accès
// exploitant : l'exploitant n'a aucun accès général à `AppUser` (FR-040, FR-066). Ce contexte
// n'autorise donc qu'un chemin étroit, vérifié par l'extension elle-même :
//  - modèle `AppUser` uniquement ;
//  - lectures `findMany` / `findFirst` / `findUnique` / `count`, et une écriture `updateMany`
//    limitée à la recopie de l'identité (`locale`, `passwordHash`, `mustChangePwd`) ;
//  - `where.accountId` OBLIGATOIRE et égal au compte du contexte, autres critères limités à des
//    égalités sur une liste fermée de champs (pas de `AND`/`OR`/`NOT`, pas de filtre relationnel) ;
//  - `select` OBLIGATOIRE pour les lectures (hors `count`), restreint à `AUTH_LOOKUP_SELECTABLE` ;
//    aucun `include`, aucun autre argument.
// Toute autre demande lève `TenantViolationError`, et le SQL brut y est refusé.
import { TenantViolationError } from './context';

type Obj = Record<string, unknown>;

/** Modèle des appartenances. */
export const AUTH_LOOKUP_MODEL = 'AppUser';

/** Champs lisibles dans ce contexte (`true`) et relations admises avec leur sous-sélection. */
export const AUTH_LOOKUP_SELECTABLE = Object.freeze({
  scalars: Object.freeze([
    'userId',
    'tenantId',
    'accountId',
    'isAdmin',
    'isDisabled',
    'sessionEpoch',
    'lastLoginAt',
  ]),
  relations: Object.freeze({
    userGroups: Object.freeze(['userGroupId', 'isDefault']),
    tenant: Object.freeze(['tenantId', 'name', 'slug', 'logoFileName', 'status', 'sessionEpoch']),
  }) as Readonly<Record<string, readonly string[]>>,
});

/** Champs admis dans `where` (égalité stricte sur une valeur simple), en plus de `accountId`. */
const WHERE_FIELDS = new Set(['accountId', 'userId', 'tenantId', 'isDisabled']);
/** Champs recopiés du compte vers ses appartenances. */
export const AUTH_LOOKUP_WRITABLE: readonly string[] = Object.freeze([
  'locale',
  'passwordHash',
  'mustChangePwd',
]);

const ALLOWED_ARGS: Readonly<Record<string, readonly string[]>> = {
  findMany: ['where', 'select', 'orderBy'],
  findFirst: ['where', 'select', 'orderBy'],
  findUnique: ['where', 'select'],
  count: ['where'],
  updateMany: ['where', 'data'],
};

function isObj(value: unknown): value is Obj {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

function refuse(message: string): never {
  throw new TenantViolationError(`Recherche d'authentification : ${message}`);
}

function isSimple(value: unknown): boolean {
  return typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string';
}

function checkWhere(where: unknown, accountId: number): void {
  if (!isObj(where)) refuse('where obligatoire.');
  if (where.accountId !== accountId) refuse('where.accountId obligatoire et égal au compte.');
  for (const [key, value] of Object.entries(where)) {
    if (!WHERE_FIELDS.has(key) || !isSimple(value)) refuse(`critère non admis (${key}).`);
  }
}

function checkFields(selection: unknown, allowed: readonly string[]): void {
  if (!isObj(selection) || Object.keys(selection).length === 0) refuse('select invalide.');
  for (const [key, value] of Object.entries(selection)) {
    if (!allowed.includes(key) || value !== true) refuse(`champ non admis (${key}).`);
  }
}

function checkSelect(select: unknown): void {
  if (!isObj(select) || Object.keys(select).length === 0) refuse('select obligatoire.');
  for (const [key, value] of Object.entries(select)) {
    const relation = AUTH_LOOKUP_SELECTABLE.relations[key];
    if (relation) {
      if (!isObj(value) || Object.keys(value).length !== 1 || !('select' in value)) {
        refuse(`relation ${key} : seule une sous-sélection est admise.`);
      }
      checkFields(value.select, relation);
      continue;
    }
    if (!AUTH_LOOKUP_SELECTABLE.scalars.includes(key) || value !== true) {
      refuse(`champ non admis (${key}).`);
    }
  }
}

function checkOrderBy(orderBy: unknown): void {
  const items = Array.isArray(orderBy) ? orderBy : [orderBy];
  for (const item of items) {
    if (!isObj(item)) refuse('orderBy invalide.');
    for (const [key, value] of Object.entries(item)) {
      if (!AUTH_LOOKUP_SELECTABLE.scalars.includes(key) || (value !== 'asc' && value !== 'desc')) {
        refuse(`tri non admis (${key}).`);
      }
    }
  }
}

function checkData(data: unknown): void {
  if (!isObj(data) || Object.keys(data).length === 0) refuse('données obligatoires.');
  for (const [key, value] of Object.entries(data)) {
    const ok =
      (key === 'locale' && typeof value === 'string') ||
      (key === 'passwordHash' && (typeof value === 'string' || value === null)) ||
      (key === 'mustChangePwd' && typeof value === 'boolean');
    if (!ok) refuse(`écriture non admise (${key}).`);
  }
}

/**
 * Vérifie une opération dans le contexte de recherche d'authentification du compte `accountId`.
 * Rend les arguments INCHANGÉS si elle est admise, lève `TenantViolationError` sinon.
 */
export function scopeAuthLookupArgs(
  model: string | undefined,
  operation: string,
  args: unknown,
  accountId: number,
): unknown {
  if (model === undefined) refuse('SQL brut interdit.');
  if (model !== AUTH_LOOKUP_MODEL) refuse('modèle non admis.');
  const allowed = ALLOWED_ARGS[operation];
  if (!allowed) refuse(`opération non admise (${operation}).`);
  if (!isObj(args)) refuse('arguments obligatoires.');
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) refuse(`argument non admis (${key}).`);
  }
  checkWhere(args.where, accountId);
  if (operation === 'updateMany') {
    checkData(args.data);
  } else if (operation !== 'count') {
    checkSelect(args.select);
  }
  if (args.orderBy !== undefined) checkOrderBy(args.orderBy);
  return args;
}
