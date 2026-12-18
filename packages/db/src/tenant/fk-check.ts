// Contrôle des clés étrangères SCALAIRES entre tenants (FR-012).
//
// Les clés étrangères de la base ne sont pas composites (`tenant_id`, `id`) : une valeur scalaire
// fournie en écriture (`dossierId: 12`) pourrait désigner une ligne d'un autre tenant. En contexte
// tenant, chaque clé étrangère scalaire d'une écriture vers un modèle « tenant » doit donc désigner
// une ligne du MÊME tenant, sinon l'écriture est refusée par `TenantForeignKeyError` (même issue
// qu'une ligne absente : aucune information sur l'existence ailleurs).
//
// Deux parties :
//  - `collectForeignKeyRefs` : fonction PURE (sans base) qui relève, dans les arguments d'une
//    opération d'écriture, les valeurs de clés étrangères à vérifier, regroupées par modèle cible ;
//  - `verifyForeignKeys` : vérification asynchrone, UNE requête groupée par modèle cible (valeurs
//    dédupliquées, paquets de 1000), filtrée par le tenant du contexte.
//
// Exemptions (aucune requête) : valeurs nulles ou absentes ; cibles non « tenant » (plateforme,
// commun : `tenantId` → Tenant, `accountId`…) ; valeurs créées par la MÊME opération (auto-référence
// d'un `createMany`, parent et enfant imbriqués) ; contexte plateforme (dont `unscoped`, réservé à
// la reprise, aux seeds et aux migrations) et contexte de recherche d'authentification.
//
// Limites : le contrôle porte sur les écritures de premier niveau et imbriquées qui fournissent le
// scalaire ; les relations saisies par `connect` sont déjà cloisonnées par `scope.ts`. Les clés
// étrangères composites contenant `tenantId` sont garanties par la base ; toute autre clé composite
// vers un modèle tenant est refusée à l'indexation (non prise en charge).
import { classifyModel } from './classification';
import { TenantForeignKeyError, TenantViolationError, type InternalScope } from './context';
import {
  indexDatamodel,
  TENANT_ID_FIELD,
  type DmmfDatamodelLike,
  type DmmfIndex,
  type IndexedModel,
} from './dmmf';

type Obj = Record<string, unknown>;

/** Valeur d'une clé étrangère : entier, entier 64 bits ou, par prudence, texte. */
export type ForeignKeyValue = number | bigint | string;

/** Valeurs de clé à vérifier dans UN modèle cible (champ référencé : `field`, en général la clé primaire). */
export interface ForeignKeyRef {
  readonly model: string;
  readonly field: string;
  readonly values: Set<ForeignKeyValue>;
}

/** Taille maximale d'un paquet de valeurs dans une requête d'existence. */
export const FOREIGN_KEY_CHUNK_SIZE = 1000;

/**
 * Fonction d'existence : renvoie, parmi `values`, celles qui désignent une ligne de `model` dont
 * `tenantId` vaut celui fourni (sous forme de texte, comparaison par `String`).
 */
export type ForeignKeyExistence = (
  query: { model: string; field: string; values: ForeignKeyValue[] },
  tenantId: number,
) => Promise<ReadonlySet<string>>;

// ── Index des clés étrangères ─────────────────────────────────────────────────────────────────

interface FkTarget {
  readonly model: string;
  readonly field: string;
}

interface FkIndex {
  /** modèle → scalaire clé étrangère → cible (uniquement les cibles « tenant »). */
  readonly targets: ReadonlyMap<string, ReadonlyMap<string, FkTarget>>;
  /** modèle → champs référencés par une clé étrangère d'un modèle tenant (valeurs « créées » à retenir). */
  readonly referenced: ReadonlyMap<string, ReadonlySet<string>>;
}

const fkCache = new WeakMap<object, FkIndex>();

function isTenantModel(index: DmmfIndex, name: string): boolean {
  const model = index.get(name);
  if (!model) return false;
  try {
    return classifyModel(model.name, model.hasTenantId) === 'tenant';
  } catch {
    return false;
  }
}

/** Index (mis en cache) des clés étrangères scalaires vers un modèle « tenant ». */
export function indexForeignKeys(datamodel: DmmfDatamodelLike): FkIndex {
  const cached = fkCache.get(datamodel);
  if (cached) return cached;
  const index = indexDatamodel(datamodel);
  const targets = new Map<string, Map<string, FkTarget>>();
  const referenced = new Map<string, Set<string>>();
  for (const model of datamodel.models) {
    if (!isTenantModel(index, model.name)) continue;
    for (const field of model.fields) {
      const from = field.relationFromFields ?? [];
      const to = field.relationToFields ?? [];
      if (field.kind !== 'object' || from.length === 0) continue;
      if (!isTenantModel(index, field.type)) continue; // cible plateforme ou commune : ignorée
      if (from.includes(TENANT_ID_FIELD)) continue; // clé composite avec tenantId : garantie par la base
      if (from.length !== 1 || to.length !== 1) {
        throw new TenantViolationError(
          `Clé étrangère composite non prise en charge par le contrôle inter-tenants : ${model.name}.${field.name}.`,
        );
      }
      const scalar = from[0] as string;
      const toField = to[0] as string;
      let byScalar = targets.get(model.name);
      if (!byScalar) targets.set(model.name, (byScalar = new Map()));
      byScalar.set(scalar, { model: field.type, field: toField });
      let fields = referenced.get(field.type);
      if (!fields) referenced.set(field.type, (fields = new Set()));
      fields.add(toField);
    }
  }
  const built: FkIndex = { targets, referenced };
  fkCache.set(datamodel, built);
  return built;
}

// ── Collecte (fonction pure) ──────────────────────────────────────────────────────────────────

const FK_WRITE_OPERATIONS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
]);

function isObj(value: unknown): value is Obj {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

function eachOf(value: unknown, fn: (item: unknown) => void): void {
  if (Array.isArray(value)) value.forEach(fn);
  else fn(value);
}

function keyOf(model: string, field: string): string {
  return `${model}\u0000${field}`;
}

function refuse(): never {
  throw new TenantViolationError('Clé étrangère non vérifiable par le cloisonnement des tenants.');
}

class Collector {
  /** (modèle, champ) cible → valeurs à vérifier. */
  readonly refs = new Map<string, ForeignKeyRef>();
  /** (modèle, champ) → valeurs créées par la même opération. */
  private readonly created = new Map<string, Set<string>>();

  constructor(
    private readonly index: DmmfIndex,
    private readonly fk: FkIndex,
  ) {}

  private model(name: string): IndexedModel | undefined {
    return this.index.get(name);
  }

  /** Valeur de clé étrangère : `null` et `undefined` ignorés ; `{ set }` déballé ; autre forme refusée. */
  private scalarValue(raw: unknown): ForeignKeyValue | undefined {
    let value = raw;
    if (isObj(value)) {
      const keys = Object.keys(value);
      if (keys.length !== 1 || keys[0] !== 'set') refuse();
      value = value.set;
    }
    if (value === null || value === undefined) return undefined;
    if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'string') {
      return value;
    }
    return refuse();
  }

  private add(target: FkTarget, value: ForeignKeyValue): void {
    const key = keyOf(target.model, target.field);
    let ref = this.refs.get(key);
    if (!ref) this.refs.set(key, (ref = { model: target.model, field: target.field, values: new Set() }));
    ref.values.add(value);
  }

  private noteCreated(model: IndexedModel, data: Obj): void {
    const fields = this.fk.referenced.get(model.name);
    if (!fields) return;
    for (const field of fields) {
      const raw = data[field];
      if (raw === undefined || raw === null || isObj(raw)) continue;
      const key = keyOf(model.name, field);
      let set = this.created.get(key);
      if (!set) this.created.set(key, (set = new Set()));
      set.add(String(raw));
    }
  }

  /** Données d'une création (`create`, élément de `createMany`, `create` imbriqué). */
  createData(model: IndexedModel, data: unknown): void {
    if (!isObj(data)) return;
    this.noteCreated(model, data);
    this.walk(model, data);
  }

  /** Données d'une mise à jour. */
  updateData(model: IndexedModel, data: unknown): void {
    if (!isObj(data)) return;
    this.walk(model, data);
  }

  private walk(model: IndexedModel, data: Obj): void {
    const targets = this.fk.targets.get(model.name);
    for (const [key, value] of Object.entries(data)) {
      const target = targets?.get(key);
      if (target) {
        const scalar = this.scalarValue(value);
        if (scalar !== undefined) this.add(target, scalar);
        continue;
      }
      const field = model.fields.get(key);
      if (field?.kind === 'object') this.nested(field.type, field.isList === true, value);
    }
  }

  private nested(typeName: string, isList: boolean, value: unknown): void {
    const target = this.model(typeName);
    if (!target || !isObj(value) || !isTenantModel(this.index, typeName)) return;
    for (const [operation, payload] of Object.entries(value)) {
      switch (operation) {
        case 'create':
          eachOf(payload, (d) => this.createData(target, d));
          break;
        case 'createMany':
          if (isObj(payload)) eachOf(payload.data, (d) => this.createData(target, d));
          break;
        case 'connectOrCreate':
          eachOf(payload, (p) => {
            if (isObj(p)) this.createData(target, p.create);
          });
          break;
        case 'update':
          eachOf(payload, (p) => this.nestedUpdate(target, isList, p));
          break;
        case 'updateMany':
          eachOf(payload, (p) => {
            if (isObj(p)) this.updateData(target, p.data);
          });
          break;
        case 'upsert':
          eachOf(payload, (p) => {
            if (!isObj(p)) return;
            this.createData(target, p.create);
            this.updateData(target, p.update);
          });
          break;
        default:
          break; // connect, set, disconnect, delete, deleteMany : pas de scalaire fourni
      }
    }
  }

  /** Même lecture que `scope.ts` : `{ where, data }` (liste) ou données directes (relation « un »). */
  private nestedUpdate(target: IndexedModel, isList: boolean, payload: unknown): void {
    if (!isObj(payload)) return;
    const keys = Object.keys(payload);
    const structured =
      isList ||
      ('data' in payload &&
        keys.every((k) => k === 'data' || k === 'where') &&
        (!target.fields.has('data') || 'where' in payload));
    this.updateData(target, structured ? payload.data : payload);
  }

  /** Références restantes, hors valeurs créées par l'opération elle-même. */
  result(): ForeignKeyRef[] {
    const out: ForeignKeyRef[] = [];
    for (const [key, ref] of this.refs) {
      const created = this.created.get(key);
      const values = new Set<ForeignKeyValue>();
      for (const value of ref.values) if (!created?.has(String(value))) values.add(value);
      if (values.size > 0) out.push({ model: ref.model, field: ref.field, values });
    }
    return out;
  }
}

/**
 * Clés étrangères SCALAIRES à vérifier pour une opération d'écriture, regroupées par modèle cible
 * (valeurs dédupliquées). Liste vide : aucune vérification (lecture, suppression, contexte non
 * tenant, aucune clé fournie, ou valeurs toutes créées par la même opération).
 *
 * À appeler sur les arguments DÉJÀ cloisonnés par `scopeArgsInternal`.
 */
export function collectForeignKeyRefs(
  model: string | undefined,
  operation: string,
  args: unknown,
  scope: InternalScope | undefined,
  datamodel: DmmfDatamodelLike,
): ForeignKeyRef[] {
  if (model === undefined || scope?.kind !== 'tenant') return [];
  if (!FK_WRITE_OPERATIONS.has(operation) || !isObj(args)) return [];
  const index = indexDatamodel(datamodel);
  const indexed = index.get(model);
  if (!indexed || !isTenantModel(index, model)) return [];
  const collector = new Collector(index, indexForeignKeys(datamodel));
  switch (operation) {
    case 'create':
      collector.createData(indexed, args.data);
      break;
    case 'createMany':
    case 'createManyAndReturn':
      eachOf(args.data, (d) => collector.createData(indexed, d));
      break;
    case 'update':
    case 'updateMany':
    case 'updateManyAndReturn':
      collector.updateData(indexed, args.data);
      break;
    case 'upsert':
      collector.createData(indexed, args.create);
      collector.updateData(indexed, args.update);
      break;
    default:
      break;
  }
  return collector.result();
}

// ── Vérification asynchrone ───────────────────────────────────────────────────────────────────

export interface VerifyForeignKeysOptions {
  /** Taille des paquets (défaut : 1000). */
  chunkSize?: number;
  /** Exécuter les modèles cibles en parallèle (hors transaction) ; défaut : séquentiel. */
  parallel?: boolean;
}

/**
 * Vérifie que chaque valeur désigne une ligne du tenant `tenantId`. Une requête par modèle cible
 * et par paquet de `chunkSize` valeurs. Lève `TenantForeignKeyError` (message générique) sinon.
 */
export async function verifyForeignKeys(
  refs: readonly ForeignKeyRef[],
  tenantId: number,
  existence: ForeignKeyExistence,
  options: VerifyForeignKeysOptions = {},
): Promise<void> {
  if (refs.length === 0) return;
  const chunkSize = Math.max(1, options.chunkSize ?? FOREIGN_KEY_CHUNK_SIZE);
  const checkRef = async (ref: ForeignKeyRef): Promise<void> => {
    const values = [...ref.values];
    for (let i = 0; i < values.length; i += chunkSize) {
      const chunk = values.slice(i, i + chunkSize);
      const found = await existence({ model: ref.model, field: ref.field, values: chunk }, tenantId);
      for (const value of chunk) if (!found.has(String(value))) throw new TenantForeignKeyError();
    }
  };
  if (options.parallel) {
    await Promise.all(refs.map(checkRef));
    return;
  }
  for (const ref of refs) await checkRef(ref);
}

// ── Existence par client Prisma ───────────────────────────────────────────────────────────────

/** Délégué Prisma minimal : `findMany` d'un modèle. */
export interface ForeignKeyDelegate {
  findMany(args: {
    where: Obj;
    select: Obj;
  }): PromiseLike<readonly Record<string, unknown>[]>;
}

function lowerFirst(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

/**
 * Existence par un client Prisma (`resolve()` : client de la transaction courante, sinon client
 * racine). La requête est TOUJOURS filtrée par `tenantId` ; le client fourni ne repasse pas par le
 * contrôle (lecture seule : le contrôle ne porte que sur les écritures).
 */
export function clientForeignKeyExistence(
  resolve: () => Record<string, unknown>,
): ForeignKeyExistence {
  return async ({ model, field, values }, tenantId) => {
    const delegate = resolve()[lowerFirst(model)] as ForeignKeyDelegate | undefined;
    if (!delegate || typeof delegate.findMany !== 'function') {
      throw new TenantViolationError('Contrôle des clés étrangères indisponible.');
    }
    const rows = await delegate.findMany({
      where: { [TENANT_ID_FIELD]: tenantId, [field]: { in: values } },
      select: { [field]: true },
    });
    return new Set(rows.map((row) => String(row[field])));
  };
}
