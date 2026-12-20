// Client Prisma FACTICE en mémoire, pour prouver le cloisonnement sans base de données.
//
// Chaque appel passe par le VRAI crochet de l'extension (`createTenantQueryHandler`), puis par un
// mini-exécuteur qui applique les arguments cloisonnés à des tableaux de lignes. L'exécuteur ne
// connaît que ce qu'il faut pour ces tests : `where` par égalité, `AND` / `OR` / `NOT`, `in`,
// clés composites, création imbriquée (`create`, `createMany`, `connect`), `include` de premier
// niveau. Il ne fait AUCUN filtrage tenant lui-même : tout vient de l'extension.
import { createTenantQueryHandler, type DmmfDatamodelLike } from '@archivage/db';

import type { FakeField } from './tenant-dmmf.fake';

type Row = Record<string, unknown>;
type Obj = Record<string, unknown>;

/** Erreur « enregistrement introuvable », comme Prisma (P2025). */
export class FakeNotFoundError extends Error {
  readonly code = 'P2025';
  constructor(model: string) {
    super(`Aucun enregistrement ${model} trouvé.`);
  }
}

function isObj(value: unknown): value is Obj {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function asArray(value: unknown): unknown[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

interface FakeModel {
  name: string;
  fields: FakeField[];
}

export class InMemoryDb {
  readonly tables = new Map<string, Row[]>();
  private seq = 1000;
  private readonly models = new Map<string, FakeModel>();

  constructor(datamodel: DmmfDatamodelLike & { models: FakeModel[] }) {
    for (const model of datamodel.models) {
      this.models.set(model.name, model);
      this.tables.set(model.name, []);
    }
  }

  rows(model: string): Row[] {
    return this.tables.get(model) ?? [];
  }

  private model(name: string): FakeModel {
    const model = this.models.get(name);
    if (!model) throw new Error(`modèle inconnu ${name}`);
    return model;
  }
  private pk(model: string): string {
    const field = this.model(model).fields.find((f) => f.isId);
    if (!field) throw new Error(`pas de clé pour ${model}`);
    return field.name;
  }
  private field(model: string, name: string): FakeField | undefined {
    return this.model(model).fields.find((f) => f.name === name);
  }

  // ── where ──
  matches(model: string, row: Row, where: unknown): boolean {
    if (!isObj(where)) return true;
    return Object.entries(where).every(([key, value]) => {
      if (key === 'AND') return asArray(value).every((w) => this.matches(model, row, w));
      if (key === 'OR') return asArray(value).some((w) => this.matches(model, row, w));
      if (key === 'NOT') return !asArray(value).some((w) => this.matches(model, row, w));
      const field = this.field(model, key);
      if (field?.kind === 'scalar') {
        if (isObj(value)) {
          if ('in' in value) return asArray(value.in).includes(row[key]);
          if ('equals' in value) return row[key] === value.equals;
          if ('not' in value) return row[key] !== value.not;
          throw new Error(`filtre non pris en charge : ${JSON.stringify(value)}`);
        }
        return row[key] === value;
      }
      if (!field && isObj(value)) {
        // clé composite : { a_b: { a, b } }
        return Object.entries(value).every(([k, v]) => row[k] === v);
      }
      throw new Error(`filtre relationnel non pris en charge : ${key}`);
    });
  }

  private find(model: string, where: unknown): Row[] {
    return this.rows(model).filter((row) => this.matches(model, row, where));
  }

  // ── écriture ──
  private insert(model: string, data: unknown, parentLink?: Row): Row {
    if (!isObj(data)) throw new Error('données attendues');
    const pk = this.pk(model);
    const row: Row = { [pk]: ++this.seq, ...parentLink };
    const nested: [FakeField, Obj][] = [];
    for (const [key, value] of Object.entries(data)) {
      const field = this.field(model, key);
      if (!field) throw new Error(`champ inconnu ${model}.${key}`);
      if (field.kind === 'scalar') {
        row[key] = value;
        continue;
      }
      if (!isObj(value)) throw new Error(`relation ${key} : objet attendu`);
      if (field.relationFromFields && field.relationFromFields.length > 0) {
        // Relation propriétaire : seul `connect` est pris en charge.
        const target = this.connectOne(field.type, value.connect);
        const from = field.relationFromFields[0] as string;
        const to = (field.relationToFields ?? [])[0] as string;
        row[from] = target[to];
      } else {
        nested.push([field, value]);
      }
    }
    this.rows(model).push(row);
    for (const [field, ops] of nested) this.nestedChildren(model, row, field, ops);
    return row;
  }

  private connectOne(model: string, where: unknown): Row {
    const found = this.find(model, where)[0];
    if (!found) throw new FakeNotFoundError(model);
    return found;
  }

  /** Enfants d'une relation inverse : `create`, `createMany`, `connect`. */
  private nestedChildren(model: string, parent: Row, field: FakeField, ops: Obj): void {
    const child = field.type;
    const backField = this.model(child).fields.find(
      (f) =>
        f.relationName === field.relationName &&
        f.type === model &&
        (f.relationFromFields ?? []).length > 0,
    );
    if (!backField) throw new Error(`relation inverse introuvable pour ${model}.${field.name}`);
    const from = (backField.relationFromFields ?? [])[0] as string;
    const to = (backField.relationToFields ?? [])[0] as string;
    const link = { [from]: parent[to] };
    for (const [op, payload] of Object.entries(ops)) {
      if (op === 'create') for (const d of asArray(payload)) this.insert(child, d, link);
      else if (op === 'createMany') {
        for (const d of asArray(isObj(payload) ? payload.data : undefined))
          this.insert(child, d, link);
      } else if (op === 'connect') {
        for (const w of asArray(payload)) Object.assign(this.connectOne(child, w), link);
      } else throw new Error(`opération imbriquée non prise en charge : ${op}`);
    }
  }

  private withInclude(model: string, row: Row, include: unknown): Row {
    if (!isObj(include)) return { ...row };
    const out: Row = { ...row };
    for (const [key, value] of Object.entries(include)) {
      if (!value) continue;
      const field = this.field(model, key);
      if (!field || field.kind !== 'object') continue;
      const where = isObj(value) ? value.where : undefined;
      if (field.isList) {
        const backField = this.model(field.type).fields.find(
          (f) => f.relationName === field.relationName && (f.relationFromFields ?? []).length > 0,
        );
        if (!backField) throw new Error('relation inverse introuvable');
        const from = (backField.relationFromFields ?? [])[0] as string;
        const to = (backField.relationToFields ?? [])[0] as string;
        out[key] = this.find(field.type, where).filter((child) => child[from] === row[to]);
      } else {
        const from = (field.relationFromFields ?? [])[0] as string;
        const to = (field.relationToFields ?? [])[0] as string;
        out[key] = this.rows(field.type).find((t) => t[to] === row[from]) ?? null;
      }
    }
    return out;
  }

  private applyUpdate(row: Row, data: unknown): void {
    if (!isObj(data)) return;
    for (const [key, value] of Object.entries(data)) {
      row[key] = isObj(value) && 'set' in value ? value.set : value;
    }
  }

  execute(model: string, operation: string, args: Obj): unknown {
    const include = args.include;
    switch (operation) {
      case 'findUnique':
      case 'findFirst': {
        const row = this.find(model, args.where)[0];
        return row ? this.withInclude(model, row, include) : null;
      }
      case 'findUniqueOrThrow':
      case 'findFirstOrThrow': {
        const row = this.find(model, args.where)[0];
        if (!row) throw new FakeNotFoundError(model);
        return this.withInclude(model, row, include);
      }
      case 'findMany':
        return this.find(model, args.where).map((row) => this.withInclude(model, row, include));
      case 'count':
        return this.find(model, args.where).length;
      case 'create':
        return this.withInclude(model, this.insert(model, args.data), include);
      case 'createMany':
        return { count: asArray(args.data).map((d) => this.insert(model, d)).length };
      case 'update': {
        const row = this.find(model, args.where)[0];
        if (!row) throw new FakeNotFoundError(model);
        this.applyUpdate(row, args.data);
        return { ...row };
      }
      case 'updateMany': {
        const rows = this.find(model, args.where);
        for (const row of rows) this.applyUpdate(row, args.data);
        return { count: rows.length };
      }
      case 'upsert': {
        const row = this.find(model, args.where)[0];
        if (row) {
          this.applyUpdate(row, args.update);
          return { ...row };
        }
        return { ...this.insert(model, args.create) };
      }
      case 'delete': {
        const row = this.find(model, args.where)[0];
        if (!row) throw new FakeNotFoundError(model);
        this.tables.set(
          model,
          this.rows(model).filter((r) => r !== row),
        );
        return { ...row };
      }
      case 'deleteMany': {
        const kept = this.rows(model).filter((row) => !this.matches(model, row, args.where));
        const count = this.rows(model).length - kept.length;
        this.tables.set(model, kept);
        return { count };
      }
      default:
        throw new Error(`opération non prise en charge par le faux client : ${operation}`);
    }
  }
}

/** Délégué de modèle du faux client (`client.document.findMany(args)`…). */
export type FakeDelegate = Record<string, (args?: Obj) => Promise<unknown>>;

/**
 * Promesse PARESSEUSE comme une `PrismaPromise` : rien ne s'exécute avant le premier `then`, et
 * le résultat est ensuite mis en cache. Le contexte est donc lu là où la requête est attendue.
 */
function lazyPrismaPromise<T>(run: () => Promise<T>): Promise<T> {
  let started: Promise<T> | undefined;
  const get = () => (started ??= run());
  const lazy = {
    then: (onFulfilled?: (v: T) => unknown, onRejected?: (e: unknown) => unknown) =>
      get().then(onFulfilled, onRejected),
    catch: (onRejected?: (e: unknown) => unknown) => get().catch(onRejected),
    finally: (onFinally?: () => void) => get().finally(onFinally),
    [Symbol.toStringTag]: 'PrismaPromise',
  };
  return lazy as unknown as Promise<T>;
}

/**
 * Faux client : `client.<modèle>.<opération>(args)` passe par le crochet RÉEL de l'extension,
 * puis par l'exécuteur en mémoire. `client.$queryRaw()` simule une opération brute.
 */
export function createFakeClient(db: InMemoryDb, datamodel: DmmfDatamodelLike) {
  // Existence des clés étrangères : lecture des lignes du tenant dans la base en mémoire.
  const handler = createTenantQueryHandler({
    dmmf: datamodel,
    foreignKeys: ({ model, field, values }, tenantId) =>
      Promise.resolve(
        new Set(
          db
            .rows(model)
            .filter((row) => row.tenantId === tenantId && values.includes(row[field] as number))
            .map((row) => String(row[field])),
        ),
      ),
  });
  const lower = (name: string) => name.charAt(0).toLowerCase() + name.slice(1);
  const client: Record<string, FakeDelegate> & { $queryRaw: () => Promise<unknown> } = {
    $queryRaw: () =>
      lazyPrismaPromise(() =>
        handler({
          model: undefined,
          operation: '$queryRaw',
          args: {},
          query: () => Promise.resolve([{ ok: 1 }]),
        }),
      ),
  } as never;
  for (const model of datamodel.models) {
    client[lower(model.name)] = new Proxy({} as FakeDelegate, {
      get:
        (_target, operation: string) =>
        (args: Obj = {}) =>
          lazyPrismaPromise(() =>
            handler({
              model: model.name,
              operation,
              args,
              query: (scoped: never) =>
                Promise.resolve().then(() => db.execute(model.name, operation, scoped)),
            }),
          ),
    });
  }
  return client;
}
