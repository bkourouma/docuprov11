// Assertions de la campagne d'étanchéité. Chacune compte ses vérifications dans le scénario en cours
// (`recorder`) et déclare une fuite avant de lever.
import { HttpException } from '@nestjs/common';
import { TenantForeignKeyError } from '@archivage/db';
import { recorder } from './report.fake';

/**
 * Ce qu'un tenant ne doit JAMAIS voir de l'autre : identifiants par nom de clé JSON (`documentId`,
 * `dossierId`...) et marqueurs textuels (sous-chaînes cherchées dans toute valeur texte). La clé
 * `'*'` vise un identifiant sous n'importe quelle clé : à réserver aux réponses dont la clé est
 * ambiguë (`id`), car des identifiants de tables différentes peuvent coïncider.
 */
export interface ForbiddenSet {
  ids: Record<string, number[]>;
  strings: string[];
}

/** Identifiant jamais attribué (la séquence de la base jetable n'approche pas ce nombre). */
export const MISSING_ID = 2_000_000_000;

const sameId = (a: unknown, b: number): boolean =>
  (typeof a === 'number' && a === b) ||
  (typeof a === 'bigint' && a === BigInt(b)) ||
  (typeof a === 'string' && /^\d+$/.test(a) && Number(a) === b);

/** Parcourt récursivement `value` ; renvoie les chemins qui contiennent un élément interdit. */
export function findLeaks(value: unknown, forbidden: ForbiddenSet): string[] {
  const found: string[] = [];
  const seen = new WeakSet<object>();
  const anyKey = forbidden.ids['*'] ?? [];

  const visit = (v: unknown, path: string, key: string | undefined): void => {
    if (v === null || v === undefined) return;
    if (typeof v === 'string') {
      for (const marker of forbidden.strings) {
        if (marker && v.includes(marker)) found.push(`${path} (texte)`);
      }
      if (key && sameIdInList(v, forbidden.ids[key])) found.push(`${path} (identifiant)`);
      return;
    }
    if (typeof v === 'number' || typeof v === 'bigint') {
      if (key && sameIdInList(v, forbidden.ids[key])) found.push(`${path} (identifiant)`);
      if (anyKey.some((id) => sameId(v, id))) found.push(`${path} (identifiant)`);
      return;
    }
    if (Buffer.isBuffer(v)) {
      const text = v.toString('latin1');
      for (const marker of forbidden.strings) {
        if (marker && text.includes(marker)) found.push(`${path} (binaire)`);
      }
      return;
    }
    if (typeof v !== 'object') return;
    if (v instanceof Date) return;
    if (seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) {
      v.forEach((item, i) => visit(item, `${path}[${i}]`, key));
      return;
    }
    for (const [k, item] of Object.entries(v)) visit(item, `${path}.${k}`, k);
  };

  const sameIdInList = (v: unknown, list: number[] | undefined): boolean =>
    list !== undefined && list.some((id) => sameId(v, id));

  visit(value, '$', undefined);
  return [...new Set(found)];
}

/**
 * Échoue (et compte une fuite) si `result` contient un identifiant ou un marqueur de l'autre
 * tenant. `result` : valeur de retour d'un service, corps JSON d'une réponse HTTP ou `Buffer`.
 */
export function expectNoLeak(result: unknown, forbidden: ForbiddenSet, where = 'résultat'): void {
  recorder.check();
  const leaks = findLeaks(result, forbidden);
  if (leaks.length > 0) {
    recorder.leak();
    throw new Error(`Fuite entre tenants dans ${where} : ${leaks.slice(0, 5).join(', ')}`);
  }
}

// ── Issue d'un appel, comparable entre « élément d'un autre tenant » et « élément inexistant » ──

export interface Outcome {
  kind: 'ok' | 'error';
  /** Statut HTTP équivalent (erreur) ou `null` (valeur retournée). */
  status: number | null;
  name?: string;
  message?: unknown;
  body?: unknown;
  value?: unknown;
}

const FOREIGN_KEY_STATUS = 404;

/** Exécute `call` et ramène sa valeur ou son erreur à une forme comparable. */
export async function outcomeOf(call: () => PromiseLike<unknown> | unknown): Promise<Outcome> {
  try {
    const value = await call();
    return { kind: 'ok', status: null, value };
  } catch (error) {
    if (error instanceof TenantForeignKeyError) {
      return { kind: 'error', status: FOREIGN_KEY_STATUS, name: 'ForeignKeyNotFound', message: error.message };
    }
    if (error instanceof HttpException) {
      const body = error.getResponse();
      const message = typeof body === 'string' ? body : ((body as { message?: unknown }).message ?? body);
      return { kind: 'error', status: error.getStatus(), name: error.name, message, body };
    }
    throw error;
  }
}

/**
 * Remplace les identifiants donnés par `<id>` dans la forme sérialisée d'une issue. Les deux issues
 * comparées reçoivent la MÊME liste (étranger et inexistant) : un identifiant court coïncide souvent
 * avec une date ou un compteur du corps, et une substitution d'un seul côté inventait un écart.
 */
function normalize(outcome: unknown, ids: number[]): string {
  let text = JSON.stringify(outcome, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)) ?? 'undefined';
  for (const id of ids) text = text.replace(new RegExp(`(?<![0-9])${id}(?![0-9])`, 'g'), '<id>');
  return text;
}

export interface IndistinguishableOptions {
  /** Identifiant inexistant de comparaison (défaut : `MISSING_ID`). */
  missingId?: number;
  /** Statut attendu pour les deux : 404 par défaut ; `'ok'` quand l'opération répond par une valeur vide ; `'4xx'` pour tout refus client. */
  status?: number | 'ok' | '4xx';
}

/**
 * `call(id)` doit donner exactement la même issue pour un identifiant d'un AUTRE tenant et pour un
 * identifiant inexistant (même statut, même type d'erreur, même message, même corps), et cette
 * issue est un « introuvable » (404) sauf `status: 'ok'`.
 */
export async function expectIndistinguishable(
  call: (id: number) => PromiseLike<unknown> | unknown,
  foreignId: number,
  options: IndistinguishableOptions = {},
): Promise<Outcome> {
  const missingId = options.missingId ?? MISSING_ID;
  const expected = options.status ?? 404;
  const foreign = await outcomeOf(() => call(foreignId));
  const missing = await outcomeOf(() => call(missingId));
  recorder.check(2);

  const ids = [foreignId, missingId];
  const a = normalize(foreign.kind === 'ok' ? { kind: 'ok', value: foreign.value } : foreign, ids);
  const b = normalize(missing.kind === 'ok' ? { kind: 'ok', value: missing.value } : missing, ids);
  if (a !== b) {
    recorder.leak();
    throw new Error(
      `Réponse distincte entre un identifiant d'un autre tenant et un identifiant inexistant.\n  autre tenant : ${a.slice(0, 300)}\n  inexistant   : ${b.slice(0, 300)}`,
    );
  }
  const statusOk =
    expected === 'ok'
      ? foreign.kind === 'ok'
      : expected === '4xx'
        ? foreign.kind === 'error' && (foreign.status ?? 0) >= 400 && (foreign.status ?? 0) < 500
        : foreign.kind === 'error' && foreign.status === expected;
  if (!statusOk) {
    recorder.leak();
    throw new Error(
      `Issue inattendue pour un identifiant d'un autre tenant : attendu ${String(expected)}, obtenu ${foreign.kind === 'ok' ? 'valeur' : String(foreign.status)}.`,
    );
  }
  return foreign;
}

/**
 * Le service refuse l'appel par un « introuvable » générique (404 ou clé étrangère refusée).
 * Pour comparer à un identifiant inexistant, utiliser `expectIndistinguishable`.
 */
export async function expectNotFound(promise: PromiseLike<unknown>): Promise<Outcome> {
  const out = await outcomeOf(() => promise);
  recorder.check();
  if (!(out.kind === 'error' && out.status === 404)) {
    recorder.leak();
    throw new Error(`« Introuvable » attendu, obtenu ${out.kind === 'ok' ? 'une valeur' : String(out.status)}.`);
  }
  return out;
}

// ── Niveau HTTP ──────────────────────────────────────────────────────────────────────────────

/** Forme minimale d'une réponse supertest. */
export interface HttpLikeResponse {
  status: number;
  body: unknown;
  text?: string;
  headers?: Record<string, unknown>;
}

/** Corps d'une réponse : JSON décodé même quand le client a lu la réponse en binaire. */
export function responseBody(res: HttpLikeResponse): unknown {
  if (!Buffer.isBuffer(res.body)) return res.body;
  const type = String(res.headers?.['content-type'] ?? '');
  if (type.includes('json')) {
    try {
      return JSON.parse(res.body.toString('utf8')) as unknown;
    } catch {
      return '<binaire>';
    }
  }
  return '<binaire>';
}

function httpShape(res: HttpLikeResponse): unknown {
  return { status: res.status, body: responseBody(res) };
}

/**
 * Même contrôle que `expectIndistinguishable` pour une requête HTTP : `request(id)` renvoie la
 * réponse (supertest) ; statut et corps doivent être identiques entre l'identifiant d'un autre
 * tenant et un identifiant inexistant.
 */
export async function expectIndistinguishableHttp(
  request: (id: number) => PromiseLike<HttpLikeResponse>,
  foreignId: number,
  options: IndistinguishableOptions = {},
): Promise<HttpLikeResponse> {
  const missingId = options.missingId ?? MISSING_ID;
  const expected = options.status ?? 404;
  const foreign = await request(foreignId);
  const missing = await request(missingId);
  recorder.check(2);
  const ids = [foreignId, missingId];
  const a = normalize(httpShape(foreign), ids);
  const b = normalize(httpShape(missing), ids);
  if (a !== b) {
    recorder.leak();
    throw new Error(
      `Réponse HTTP distincte entre un identifiant d'un autre tenant et un identifiant inexistant.\n  autre tenant : ${a.slice(0, 300)}\n  inexistant   : ${b.slice(0, 300)}`,
    );
  }
  const ok =
    expected === 'ok'
      ? foreign.status >= 200 && foreign.status < 300
      : expected === '4xx'
        ? foreign.status >= 400 && foreign.status < 500
        : foreign.status === expected;
  if (!ok) {
    recorder.leak();
    throw new Error(`Statut HTTP inattendu pour l'autre tenant : attendu ${String(expected)}, obtenu ${foreign.status}.`);
  }
  return foreign;
}

/** Réponse HTTP « introuvable » générique (404, corps `{ code: 404, message }`). */
export function expectHttpNotFound(res: HttpLikeResponse): void {
  recorder.check();
  const body = responseBody(res) as { code?: number; message?: unknown } | undefined;
  if (res.status !== 404 || body?.code !== 404 || typeof body?.message !== 'string') {
    recorder.leak();
    throw new Error(`404 générique attendu, obtenu ${res.status}.`);
  }
}
