// Transformation des arguments d'une opération Prisma selon le contexte tenant (fonction PURE,
// testable sans base de données). Appelée par l'extension Prisma pour CHAQUE opération.
//
// Modèles « tenant » en contexte tenant :
//  - `where` : `tenantId` ajouté au niveau supérieur pour les opérations à clé unique
//    (« extendedWhereUnique », Prisma ≥ 5), combiné par `AND` pour les autres ; un élément d'un
//    autre tenant est donc introuvable, exactement comme un élément inexistant (FR-012) ;
//  - écritures : `tenantId` imposé à la création ; une valeur explicite différente lève
//    `TenantViolationError`, de même que toute tentative de changer `tenantId` ;
//  - écritures imbriquées (`create`, `createMany`, `connect`, `connectOrCreate`, `upsert`,
//    `update`, `updateMany`, `delete`, `deleteMany`, `set`, `disconnect`) : même traitement,
//    guidé par les relations du DMMF ; un `connect` vers un autre tenant échoue comme
//    « enregistrement introuvable ».
//
// LIMITES CONNUES (à couvrir par le schéma et par la revue de code) :
//  - les `select` / `include` d'une relation entre deux modèles tenant ne sont PAS filtrés : on
//    s'appuie sur la cohérence des clés étrangères. Ces clés ne sont pas composites (`tenant_id`,
//    `id`) : une clé étrangère SCALAIRE fournie en écriture (`dossierId: 12`) est donc vérifiée,
//    après ce cloisonnement, par `fk-check.ts` (une requête d'existence groupée par modèle cible,
//    filtrée par tenant ; refus `TenantForeignKeyError`). Les lectures par identifiant venu de
//    l'extérieur restent à relire dans le contexte tenant par l'appelant ;
//  - en revanche, les relations « liste » qui partent d'un modèle commun ou plateforme vers un
//    modèle tenant (une ligne commune est partagée par tous les tenants) sont filtrées en contexte
//    tenant (`include`, `select`, `_count`) ; une relation « un » de ce type n'est pas filtrable ;
//  - les filtres relationnels dans `where` (`some`, `every`, `is`…) ne sont pas réécrits : ils
//    restreignent le résultat, sans en renvoyer les lignes ;
//  - un `upsert` dont la création porte un identifiant explicite déjà pris par un autre tenant
//    échoue sur la contrainte d'unicité, et toute contrainte d'unicité qui n'inclut pas
//    `tenant_id` peut révéler l'existence d'une valeur ailleurs : les unicités métier doivent
//    être définies PAR tenant (FR-014) ;
//  - le contexte est lu quand la requête s'exécute (à l'`await`), pas quand elle est construite.
import {
  APPEND_ONLY_PLATFORM_MODELS,
  classifyModel,
  OPERATOR_ACCESSIBLE_TENANT_MODELS,
  type ModelKind,
} from './classification';
import { scopeAuthLookupArgs } from './auth-lookup';
import {
  TenantContextMissingError,
  TenantViolationError,
  type InternalScope,
  type TenantScope,
} from './context';
import {
  generatedDatamodel,
  indexDatamodel,
  TENANT_ID_FIELD,
  type DmmfDatamodelLike,
  type DmmfFieldLike,
  type DmmfIndex,
  type IndexedModel,
} from './dmmf';

type Obj = Record<string, unknown>;

const UNIQUE_WHERE_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'update',
  'upsert',
  'delete',
]);
const FILTER_WHERE_OPERATIONS = new Set([
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'updateManyAndReturn',
  'deleteMany',
]);
const CURSOR_OPERATIONS = new Set(['findFirst', 'findFirstOrThrow', 'findMany']);
const READ_OPERATIONS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'findFirst',
  'findFirstOrThrow',
  'findMany',
  'count',
  'aggregate',
  'groupBy',
]);
const WRITE_OPERATIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
]);
/** Opérations imbriquées qui ne font que référencer une ligne existante. */
const REFERENCE_NESTED_OPERATIONS = new Set(['connect', 'set', 'disconnect']);

function isObj(value: unknown): value is Obj {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

function mapOneOrMany(value: unknown, fn: (item: unknown) => unknown): unknown {
  return Array.isArray(value) ? value.map(fn) : fn(value);
}

function violation(message?: string): never {
  throw new TenantViolationError(message);
}

/** `tenantId` au niveau supérieur d'un `where` unique ; en cas de valeur explicite, condition ajoutée par `AND`. */
export function scopeUniqueWhere(where: unknown, tenantId: number): Obj {
  const w: Obj = isObj(where) ? where : {};
  if (!(TENANT_ID_FIELD in w)) return { ...w, [TENANT_ID_FIELD]: tenantId };
  if (w[TENANT_ID_FIELD] === tenantId) return w;
  const and = w.AND === undefined ? [] : Array.isArray(w.AND) ? w.AND : [w.AND];
  return { ...w, AND: [...and, { [TENANT_ID_FIELD]: tenantId }] };
}

/** `where` de filtrage : `AND` entre l'ancien `where` et `tenantId`. */
export function scopeFilterWhere(where: unknown, tenantId: number): Obj {
  if (where === undefined || where === null || (isObj(where) && Object.keys(where).length === 0)) {
    return { [TENANT_ID_FIELD]: tenantId };
  }
  return { AND: [where, { [TENANT_ID_FIELD]: tenantId }] };
}

class ArgsScoper {
  private readonly tenantId: number | null;

  constructor(
    private readonly index: DmmfIndex,
    private readonly scope: TenantScope,
  ) {
    this.tenantId = scope.kind === 'tenant' ? scope.ctx.tenantId : null;
  }

  model(name: string): IndexedModel {
    const model = this.index.get(name);
    // Modèle absent du DMMF : refus par défaut (aucun accès non classé).
    if (!model) violation(`Modèle inconnu du cloisonnement des tenants : ${name}.`);
    return model;
  }

  kind(model: IndexedModel): ModelKind {
    try {
      return classifyModel(model.name, model.hasTenantId);
    } catch (error) {
      throw new TenantViolationError((error as Error).message);
    }
  }

  private isOperatorAccessible(model: IndexedModel): boolean {
    return OPERATOR_ACCESSIBLE_TENANT_MODELS.includes(model.name);
  }

  // ── Opération de premier niveau ───────────────────────────────────────────────────────────

  scopeOperation(modelName: string, operation: string, args: unknown): unknown {
    const model = this.model(modelName);
    const kind = this.kind(model);
    const isRead = READ_OPERATIONS.has(operation);
    const isWrite = WRITE_OPERATIONS.has(operation);
    // Refus par défaut de toute opération que ce code ne sait pas cloisonner.
    if (!isRead && !isWrite)
      violation(`Opération non prise en charge par le cloisonnement : ${operation}.`);
    if (isWrite && APPEND_ONLY_PLATFORM_MODELS.includes(model.name) && operation !== 'create') {
      violation('Journal de la plateforme : seule la création est permise.');
    }

    if (this.scope.kind === 'platform') {
      if (kind === 'tenant' && !this.isOperatorAccessible(model)) {
        violation('Modèle tenant inaccessible en contexte plateforme.');
      }
      return this.walkOperation(model, operation, args);
    }

    // Contexte tenant.
    if (kind === 'platform') violation('Modèle plateforme inaccessible en contexte tenant.');
    if (kind === 'common') {
      if (isWrite) violation('Catalogue commun : écriture refusée en contexte tenant.');
      return this.walkOperation(model, operation, args);
    }
    return this.walkOperation(model, operation, args, true);
  }

  /** Copie des arguments avec `where`, données et sélections traités. `filter` : modèle tenant en contexte tenant. */
  private walkOperation(
    model: IndexedModel,
    operation: string,
    args: unknown,
    filter = false,
  ): unknown {
    const a: Obj = isObj(args) ? { ...args } : {};
    if (filter && this.tenantId !== null) {
      if (UNIQUE_WHERE_OPERATIONS.has(operation))
        a.where = scopeUniqueWhere(a.where, this.tenantId);
      if (FILTER_WHERE_OPERATIONS.has(operation))
        a.where = scopeFilterWhere(a.where, this.tenantId);
      if (CURSOR_OPERATIONS.has(operation) && a.cursor !== undefined) {
        a.cursor = scopeUniqueWhere(a.cursor, this.tenantId);
      }
    }
    switch (operation) {
      case 'create':
        a.data = this.createData(model, a.data);
        break;
      case 'createMany':
      case 'createManyAndReturn':
        a.data = mapOneOrMany(a.data, (item) => this.createData(model, item));
        break;
      case 'update':
      case 'updateMany':
      case 'updateManyAndReturn':
        a.data = this.updateData(model, a.data);
        break;
      case 'upsert':
        a.create = this.createData(model, a.create);
        a.update = this.updateData(model, a.update);
        break;
      default:
        break;
    }
    this.scopeSelectionArgs(model, a);
    return a;
  }

  // ── Données écrites ───────────────────────────────────────────────────────────────────────

  private tenantApplies(model: IndexedModel): boolean {
    return this.tenantId !== null && this.kind(model) === 'tenant';
  }

  /** `tenant: { connect: { <clé>: <tenant courant> } }` est la seule forme admise pour la relation vers Tenant. */
  private assertTenantRelationValue(relation: DmmfFieldLike, value: unknown): void {
    const key = relation.relationToFields?.[0] ?? 'id';
    const ok =
      isObj(value) &&
      Object.keys(value).length === 1 &&
      isObj(value.connect) &&
      value.connect[key] === this.tenantId;
    if (!ok) violation('Rattachement à un autre tenant refusé.');
  }

  createData(model: IndexedModel, data: unknown): unknown {
    if (!isObj(data)) return data;
    const d: Obj = { ...data };
    if (this.tenantApplies(model)) {
      const relation = model.tenantRelation;
      if (TENANT_ID_FIELD in d) {
        if (d[TENANT_ID_FIELD] !== this.tenantId)
          violation('Création dans un autre tenant refusée.');
      } else if (relation && relation.name in d) {
        this.assertTenantRelationValue(relation, d[relation.name]);
      } else {
        // Saisie « checked » (relations propriétaires présentes) : la clé `tenantId` n'y est pas
        // admise par Prisma, on rattache par la relation. Sinon : scalaire.
        const checked = Object.keys(d).some((k) => model.ownedRelations.has(k));
        if (checked && relation) {
          d[relation.name] = {
            connect: { [relation.relationToFields?.[0] ?? 'id']: this.tenantId },
          };
        } else {
          d[TENANT_ID_FIELD] = this.tenantId;
        }
      }
    }
    return this.walkRelations(model, d);
  }

  updateData(model: IndexedModel, data: unknown): unknown {
    if (!isObj(data)) return data;
    const d: Obj = { ...data };
    if (this.tenantApplies(model)) {
      if (TENANT_ID_FIELD in d) {
        const raw = d[TENANT_ID_FIELD];
        const value = isObj(raw) && Object.keys(raw).length === 1 && 'set' in raw ? raw.set : raw;
        if (value !== this.tenantId) violation('Changement de tenant refusé.');
      }
      const relation = model.tenantRelation;
      if (relation && relation.name in d)
        this.assertTenantRelationValue(relation, d[relation.name]);
    }
    return this.walkRelations(model, d);
  }

  private walkRelations(model: IndexedModel, d: Obj): Obj {
    for (const [key, value] of Object.entries(d)) {
      const field = model.fields.get(key);
      if (!field || field.kind !== 'object') continue;
      if (this.tenantApplies(model) && field === model.tenantRelation) continue; // déjà vérifiée
      d[key] = this.nestedRelation(field, value);
    }
    return d;
  }

  // ── Écritures imbriquées ──────────────────────────────────────────────────────────────────

  private nestedRelation(field: DmmfFieldLike, value: unknown): unknown {
    if (!isObj(value)) return value;
    const target = this.model(field.type);
    const targetKind = this.kind(target);
    const out: Obj = { ...value };

    for (const operation of Object.keys(value)) {
      this.assertNestedAllowed(target, targetKind, operation);
    }
    // Contexte tenant, cible non tenant : seules des références (connect/set/disconnect) passent, intactes.
    if (this.tenantId !== null && targetKind !== 'tenant') return out;

    const filter = this.tenantApplies(target);
    const tenantId = this.tenantId;
    const unique = (w: unknown): unknown =>
      filter && tenantId !== null && isObj(w) ? scopeUniqueWhere(w, tenantId) : w;
    const filtered = (w: unknown): unknown =>
      filter && tenantId !== null ? scopeFilterWhere(w, tenantId) : w;
    const uniqueOrBool = (w: unknown): unknown => (typeof w === 'boolean' ? w : unique(w));

    for (const [operation, payload] of Object.entries(value)) {
      switch (operation) {
        case 'create':
          out.create = mapOneOrMany(payload, (d) => this.createData(target, d));
          break;
        case 'createMany':
          out.createMany = isObj(payload)
            ? { ...payload, data: mapOneOrMany(payload.data, (d) => this.createData(target, d)) }
            : payload;
          break;
        case 'connect':
        case 'set':
          out[operation] = mapOneOrMany(payload, unique);
          break;
        case 'disconnect':
        case 'delete':
          out[operation] = mapOneOrMany(payload, uniqueOrBool);
          break;
        case 'connectOrCreate':
          out.connectOrCreate = mapOneOrMany(payload, (p) =>
            isObj(p)
              ? { ...p, where: unique(p.where), create: this.createData(target, p.create) }
              : p,
          );
          break;
        case 'update':
          out.update = mapOneOrMany(payload, (p) => this.nestedUpdate(field, target, p, unique));
          break;
        case 'updateMany':
          out.updateMany = mapOneOrMany(payload, (p) =>
            isObj(p)
              ? { ...p, where: filtered(p.where), data: this.updateData(target, p.data) }
              : p,
          );
          break;
        case 'deleteMany':
          out.deleteMany = mapOneOrMany(payload, filtered);
          break;
        case 'upsert':
          out.upsert = mapOneOrMany(payload, (p) => {
            if (!isObj(p)) return p;
            const next: Obj = {
              ...p,
              create: this.createData(target, p.create),
              update: this.updateData(target, p.update),
            };
            if (field.isList || p.where !== undefined) next.where = unique(p.where);
            return next;
          });
          break;
        default:
          violation(`Opération imbriquée non prise en charge par le cloisonnement : ${operation}.`);
      }
    }
    return out;
  }

  /** `update` imbriqué : `{ where, data }` (liste), ou données directes / `{ where?, data }` (relation « un »). */
  private nestedUpdate(
    field: DmmfFieldLike,
    target: IndexedModel,
    payload: unknown,
    unique: (w: unknown) => unknown,
  ): unknown {
    if (!isObj(payload)) return payload;
    const keys = Object.keys(payload);
    const structured =
      field.isList ||
      ('data' in payload &&
        keys.every((k) => k === 'data' || k === 'where') &&
        (!target.fields.has('data') || 'where' in payload));
    if (!structured) return this.updateData(target, payload);
    const next: Obj = { ...payload, data: this.updateData(target, payload.data) };
    if (field.isList || payload.where !== undefined) next.where = unique(payload.where);
    return next;
  }

  private assertNestedAllowed(
    target: IndexedModel,
    targetKind: ModelKind,
    operation: string,
  ): void {
    if (this.scope.kind === 'platform') {
      if (targetKind === 'tenant' && !this.isOperatorAccessible(target)) {
        violation('Modèle tenant inaccessible en contexte plateforme.');
      }
    } else if (targetKind !== 'tenant' && !REFERENCE_NESTED_OPERATIONS.has(operation)) {
      violation('Écriture d’un modèle plateforme ou commun refusée en contexte tenant.');
    }
    if (
      APPEND_ONLY_PLATFORM_MODELS.includes(target.name) &&
      !['create', 'createMany', 'connect'].includes(operation)
    ) {
      violation('Journal de la plateforme : seule la création est permise.');
    }
  }

  // ── Sélections (`select` / `include` / `_count`) ──────────────────────────────────────────

  private scopeSelectionArgs(model: IndexedModel, a: Obj): void {
    for (const key of ['select', 'include'] as const) {
      if (isObj(a[key])) a[key] = this.selectionTree(model, a[key] as Obj);
    }
  }

  /** Vrai si une relation « liste » de `source` vers `target` doit être filtrée sur le tenant. */
  private filtersListRelation(source: IndexedModel, target: IndexedModel): boolean {
    return (
      this.tenantId !== null && this.kind(source) !== 'tenant' && this.kind(target) === 'tenant'
    );
  }

  private assertSelectable(target: IndexedModel): void {
    if (
      this.scope.kind === 'platform' &&
      this.kind(target) === 'tenant' &&
      !this.isOperatorAccessible(target)
    ) {
      violation('Modèle tenant inaccessible en contexte plateforme.');
    }
  }

  private selectionTree(model: IndexedModel, selection: Obj): Obj {
    const out: Obj = { ...selection };
    for (const [key, value] of Object.entries(selection)) {
      if (key === '_count') {
        out._count = this.countSelection(model, value);
        continue;
      }
      const field = model.fields.get(key);
      if (
        !field ||
        field.kind !== 'object' ||
        value === false ||
        value === undefined ||
        value === null
      ) {
        continue;
      }
      const target = this.model(field.type);
      this.assertSelectable(target);
      const nested: Obj = isObj(value) ? { ...value } : {};
      let changed = isObj(value);
      if (field.isList && this.filtersListRelation(model, target) && this.tenantId !== null) {
        nested.where = scopeFilterWhere(nested.where, this.tenantId);
        changed = true;
      }
      if (!changed) continue; // `true` sans filtrage : inchangé
      this.scopeSelectionArgs(target, nested);
      out[key] = nested;
    }
    return out;
  }

  private countSelection(model: IndexedModel, value: unknown): unknown {
    if (this.tenantId === null || this.kind(model) === 'tenant') return value;
    // `_count: true` compte toutes les relations « liste » : on les énumère pour pouvoir filtrer.
    let select: Obj | undefined;
    if (value === true) {
      select = {};
      for (const field of model.fields.values()) {
        if (field.kind === 'object' && field.isList) select[field.name] = true;
      }
    } else if (isObj(value) && isObj(value.select)) {
      select = { ...value.select };
    }
    if (!select) return value;
    for (const [key, entry] of Object.entries(select)) {
      const field = model.fields.get(key);
      if (!field || field.kind !== 'object' || entry === false || entry === undefined) continue;
      if (!this.filtersListRelation(model, this.model(field.type))) continue;
      const where = isObj(entry) ? entry.where : undefined;
      select[key] = {
        ...(isObj(entry) ? entry : {}),
        where: scopeFilterWhere(where, this.tenantId),
      };
    }
    return isObj(value) ? { ...value, select } : { select };
  }
}

/** Opérations brutes que l'extension intercepte (aucun modèle) : un contexte est exigé. */
export const RAW_OPERATIONS: readonly string[] = Object.freeze([
  '$queryRaw',
  '$queryRawUnsafe',
  '$executeRaw',
  '$executeRawUnsafe',
  '$queryRawTyped',
  '$runCommandRaw',
]);

/**
 * Arguments d'une opération Prisma, cloisonnés selon `scope`. Lève `TenantContextMissingError`
 * hors contexte, `TenantViolationError` si l'opération est interdite. `model` est indéfini pour
 * les opérations brutes (`$queryRaw`…), laissées intactes une fois le contexte vérifié.
 */
export function scopeArgs(
  model: string | undefined,
  operation: string,
  args: unknown,
  scope: TenantScope | undefined,
  datamodel: DmmfDatamodelLike = generatedDatamodel(),
): unknown {
  return scopeArgsInternal(model, operation, args, scope, datamodel);
}

/**
 * INTERNE au paquet (non exporté par `index.ts`) : comme `scopeArgs`, contexte de recherche
 * d'authentification compris. C'est cette fonction que le crochet de l'extension appelle.
 */
export function scopeArgsInternal(
  model: string | undefined,
  operation: string,
  args: unknown,
  scope: InternalScope | undefined,
  datamodel: DmmfDatamodelLike = generatedDatamodel(),
): unknown {
  if (!scope) throw new TenantContextMissingError();
  if (scope.kind === 'auth-lookup') {
    return scopeAuthLookupArgs(model, operation, args, scope.accountId);
  }
  if (model === undefined) return args;
  if (scope.kind === 'platform' && scope.unscoped) {
    // Reprise / migrations / seeds : aucun filtrage, sauf le journal de la plateforme, jamais modifiable.
    if (
      APPEND_ONLY_PLATFORM_MODELS.includes(model) &&
      WRITE_OPERATIONS.has(operation) &&
      operation !== 'create'
    ) {
      violation('Journal de la plateforme : seule la création est permise.');
    }
    return args;
  }
  return new ArgsScoper(indexDatamodel(datamodel), scope).scopeOperation(model, operation, args);
}
