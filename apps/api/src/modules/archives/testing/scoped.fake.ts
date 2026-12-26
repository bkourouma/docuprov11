// Faux client Prisma pour les tests du module archives : il reproduit ce que fait l'extension de
// cloisonnement (lectures et écritures limitées au tenant courant, identifiant de tenant posé à
// la création, absence de contexte refusée) sur de simples tableaux. Les filtres relationnels
// d'un `where` ne sont pas évalués (ils restreignent seulement le résultat) ; `include` et
// `select` sont ignorés : les tests posent les relations nécessaires directement dans les lignes.
import { requireTenantContext } from '@archivage/db';
import type { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Clé primaire de chaque modèle simulé (nom du délégué → champ). */
const PKS: Record<string, string> = {
  destructionMode: 'destructionModeId',
  finalFate: 'finalFateId',
  lendingMotive: 'lendingMotiveId',
  documentType: 'documentTypeId',
  documentTypeSetting: 'documentTypeSettingId',
  documentTypeLifeCycle: 'documentTypeLifeCycleId',
  documentLifeCycle: 'documentLifeCycleId',
  document: 'documentId',
  dossier: 'dossierId',
  classificationPlan: 'planId',
  confidentialite: 'confidentialiteId',
  metaData: 'metaDataId',
  metaDataListItem: 'metaDataListItemId',
  metaDataDocumentType: 'metaDataDocumentTypeId',
  appUser: 'userId',
  appUserGroup: 'userGroupId',
  lendingDocument: 'lendingDocumentId',
  lendingDocumentDetail: 'lendingDocumentDetailId',
  lendingDocumentComment: 'lendingDocumentCommentId',
};

/** Enfants créés par écriture imbriquée : relation → [délégué enfant, clé étrangère, clé du parent]. */
const NESTED: Record<string, Record<string, [string, string, string]>> = {
  lendingDocument: { details: ['lendingDocumentDetail', 'lendingDocumentId', 'lendingDocumentId'] },
};

function matchValue(actual: unknown, cond: unknown): boolean | undefined {
  if (!isObj(cond)) return actual === cond;
  if ('in' in cond) return (cond.in as unknown[]).includes(actual);
  if ('notIn' in cond) return !(cond.notIn as unknown[]).includes(actual);
  if ('not' in cond) return actual !== cond.not;
  if ('equals' in cond) return actual === cond.equals;
  return undefined; // filtre relationnel : non évalué
}

export class ScopedFake {
  readonly tables = new Map<string, Row[]>();
  readonly rawQueries: Prisma.Sql[] = [];
  /** Réponse simulée du contrôle d'échéance avant épuration (colonne `is_due`). */
  dueRows: Row[] = [];
  private seq = 100;

  /** Insère une ligne SANS passer par le contexte (préparation des données de test). */
  seed(model: string, tenantId: number, row: Row): Row {
    const pk = PKS[model];
    const full = { [pk]: ++this.seq, tenantId, ...row };
    this.rowsOf(model).push(full);
    return full;
  }

  rowsOf(model: string): Row[] {
    let rows = this.tables.get(model);
    if (!rows) this.tables.set(model, (rows = []));
    return rows;
  }

  private visible(model: string): Row[] {
    const { tenantId } = requireTenantContext();
    return this.rowsOf(model).filter((r) => r.tenantId === tenantId);
  }

  private matches(row: Row, where: unknown): boolean {
    if (!isObj(where)) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (key === 'AND') return (Array.isArray(cond) ? cond : [cond]).every((w) => this.matches(row, w));
      if (key === 'OR') return (cond as unknown[]).some((w) => this.matches(row, w));
      if (key in row || !isObj(cond)) return matchValue(row[key], cond) ?? true;
      return true;
    });
  }

  private find(model: string, where: unknown): Row[] {
    return this.visible(model).filter((r) => this.matches(r, where));
  }

  private insert(model: string, data: Obj): Row {
    const { tenantId } = requireTenantContext();
    const row: Row = { [PKS[model]]: ++this.seq, tenantId };
    const nested: Array<[string, unknown]> = [];
    for (const [k, v] of Object.entries(data)) {
      if (NESTED[model]?.[k]) nested.push([k, v]);
      else row[k] = v;
    }
    this.rowsOf(model).push(row);
    for (const [k, v] of nested) {
      const [child, fk, parentKey] = NESTED[model][k];
      const creates = isObj(v) ? (v.create as Obj | Obj[]) : [];
      for (const c of Array.isArray(creates) ? creates : [creates]) {
        this.insert(child, { ...c, [fk]: row[parentKey] });
      }
    }
    return row;
  }

  private apply(row: Row, data: unknown): void {
    if (!isObj(data)) return;
    for (const [k, v] of Object.entries(data)) row[k] = v;
  }

  private notFound(model: string): Error {
    return Object.assign(new Error(`Aucun enregistrement ${model} trouvé.`), { code: 'P2025' });
  }

  private delegate(model: string) {
    const op = {
      findUnique: async (a: Obj = {}) => this.find(model, a.where)[0] ?? null,
      findFirst: async (a: Obj = {}) => this.find(model, a.where)[0] ?? null,
      findMany: async (a: Obj = {}) => this.find(model, a.where).map((r) => ({ ...r })),
      count: async (a: Obj = {}) => this.find(model, a.where).length,
      create: async (a: Obj) => ({ ...this.insert(model, a.data as Obj) }),
      createMany: async (a: Obj) => {
        const existing = this.visible(model);
        let count = 0;
        for (const d of a.data as Obj[]) {
          const dup =
            a.skipDuplicates === true &&
            existing.some((r) => Object.entries(d).every(([k, v]) => r[k] === v));
          if (dup) continue;
          this.insert(model, d);
          count += 1;
        }
        return { count };
      },
      update: async (a: Obj) => {
        const row = this.find(model, a.where)[0];
        if (!row) throw this.notFound(model);
        this.apply(row, a.data);
        return { ...row };
      },
      updateMany: async (a: Obj) => {
        const rows = this.find(model, a.where);
        for (const r of rows) this.apply(r, a.data);
        return { count: rows.length };
      },
      upsert: async (a: Obj) => {
        const row = this.find(model, a.where)[0];
        if (row) {
          this.apply(row, a.update);
          return { ...row };
        }
        return { ...this.insert(model, a.create as Obj) };
      },
      deleteMany: async (a: Obj = {}) => {
        const doomed = new Set(this.find(model, a.where));
        const rows = this.rowsOf(model);
        this.tables.set(
          model,
          rows.filter((r) => !doomed.has(r)),
        );
        return { count: doomed.size };
      },
      groupBy: async (a: Obj) => {
        const by = (a.by as string[])[0];
        const counts = new Map<unknown, number>();
        for (const r of this.find(model, a.where)) counts.set(r[by], (counts.get(r[by]) ?? 0) + 1);
        return [...counts].map(([k, n]) => ({ [by]: k, _count: { _all: n } }));
      },
    };
    // Paresseux comme Prisma : la requête n'est exécutée (et le contexte lu) qu'à l'await.
    return new Proxy(op, {
      get:
        (target, name: string) =>
        (...args: unknown[]) => {
          const fn = (target as Record<string, (...a: unknown[]) => Promise<unknown>>)[name];
          if (!fn) throw new Error(`opération non simulée : ${model}.${name}`);
          return lazy(() => fn(...args));
        },
    });
  }

  /** Client utilisable à la place de `PrismaService`. */
  client() {
    const target: Record<string, unknown> = {};
    for (const model of Object.keys(PKS)) target[model] = this.delegate(model);
    const client: Record<string, unknown> = {
      ...target,
      $queryRaw: (query: Prisma.Sql) =>
        lazy(async () => {
          requireTenantContext();
          this.rawQueries.push(query);
          return query.sql.includes('is_due') ? this.dueRows : [{ total: 0n }];
        }),
      $transaction: (fn: (tx: unknown) => Promise<unknown>) => fn(client),
    };
    return client;
  }
}

function lazy<T>(run: () => Promise<T>): Promise<T> {
  let started: Promise<T> | undefined;
  const get = () => (started ??= run());
  return {
    then: (ok?: (v: T) => unknown, ko?: (e: unknown) => unknown) => get().then(ok, ko),
    catch: (ko?: (e: unknown) => unknown) => get().catch(ko),
    finally: (f?: () => void) => get().finally(f),
    [Symbol.toStringTag]: 'PrismaPromise',
  } as unknown as Promise<T>;
}
