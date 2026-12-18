// Analyse statique du SQL brut (garde-fou FR-022 / SC-002).
//
// Règle : toute requête SQL brute qui lit ou écrit une table tenant doit appeler `sqlTenantFilter`
// ou `withTenantId` (@archivage/db) dans la MÊME requête. L'analyse travaille sur l'arbre syntaxique
// TypeScript : elle repère chaque « unité SQL » (gabarit `Prisma.sql`, `$queryRaw`, `$executeRaw`,
// appels `...Unsafe`, `Prisma.raw`), reconstitue son texte en suivant les fragments imbriqués
// (variables, fonctions locales, fonctions importées par chemin relatif), en extrait les noms de
// table (FROM, JOIN, UPDATE, INTO, DELETE FROM, TRUNCATE) et vérifie la présence d'un des deux
// helpers dans l'expansion.
//
// Limite connue : un fragment reçu en paramètre d'une fonction (non résolu) ne peut pas être suivi ;
// la requête correspondante est alors signalée et doit être corrigée ou justifiée dans la liste
// blanche.
import * as ts from 'typescript';

/** Accès aux sources, abstrait pour tester l'analyse sur des extraits en mémoire. */
export interface SourceProvider {
  /** Contenu du fichier (chemin relatif POSIX), ou `undefined` s'il n'existe pas. */
  read(file: string): string | undefined;
}

export interface SqlUnit {
  /** Fichier (chemin relatif POSIX). */
  file: string;
  /** Ligne (1-based) du début de l'unité. */
  line: number;
  /** Texte SQL reconstitué (en minuscules, espaces normalisés, paramètres remplacés par `?`). */
  sql: string;
  /** Tables (minuscules, sans schéma) trouvées dans la requête. */
  tables: string[];
  /** Tables tenant parmi `tables`. */
  tenantTables: string[];
  /** Un des helpers `sqlTenantFilter` / `withTenantId` apparaît dans l'expansion. */
  hasHelper: boolean;
}

const HELPERS = new Set(['sqlTenantFilter', 'withTenantId']);
const RAW_METHODS = new Set(['$queryRaw', '$executeRaw', '$queryRawUnsafe', '$executeRawUnsafe']);
const MAX_DEPTH = 6;

function tagName(expr: ts.Expression): string {
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) return `${tagName(expr.expression)}.${expr.name.text}`;
  if (expr.kind === ts.SyntaxKind.ThisKeyword) return 'this';
  return '';
}

function lastSegment(name: string): string {
  const i = name.lastIndexOf('.');
  return i < 0 ? name : name.slice(i + 1);
}

function isSqlTag(name: string): boolean {
  const last = lastSegment(name);
  return last === 'sql' || RAW_METHODS.has(last);
}

/** L'expression est-elle le départ d'une unité SQL ? */
function isUnitNode(node: ts.Node): boolean {
  if (ts.isTaggedTemplateExpression(node)) return isSqlTag(tagName(node.tag));
  if (ts.isCallExpression(node)) {
    const name = tagName(node.expression);
    const last = lastSegment(name);
    if (RAW_METHODS.has(last)) return true;
    if (name === 'Prisma.raw' || name === 'Prisma.sql') return true;
  }
  return false;
}

/** Index des déclarations d'un fichier, pour suivre variables et fonctions locales. */
interface FileIndex {
  source: ts.SourceFile;
  variables: Map<string, ts.Expression[]>;
  functions: Map<string, ts.Node[]>;
  /** `nom.push(...)` : arguments ajoutés à un tableau de fragments. */
  pushes: Map<string, ts.Expression[]>;
  /** nom importé -> spécificateur relatif du module. */
  imports: Map<string, string>;
}

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.js') || file.endsWith('.mjs') || file.endsWith('.cjs')) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function add<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

function buildIndex(file: string, text: string): FileIndex {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const index: FileIndex = {
    source,
    variables: new Map(),
    functions: new Map(),
    pushes: new Map(),
    imports: new Map(),
  };
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      add(index.variables, node.name.text, node.initializer);
      if (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)) {
        add(index.functions, node.name.text, node.initializer.body);
      }
    } else if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      add(index.functions, node.name.text, node.body);
    } else if (ts.isMethodDeclaration(node) && ts.isIdentifier(node.name) && node.body) {
      add(index.functions, node.name.text, node.body);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      if (ts.isIdentifier(node.left)) add(index.variables, node.left.text, node.right);
    } else if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const spec = node.moduleSpecifier.text;
      const bindings = node.importClause?.namedBindings;
      if (spec.startsWith('.') && bindings && ts.isNamedImports(bindings)) {
        for (const el of bindings.elements) index.imports.set(el.name.text, spec);
      }
    } else if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const callee = node.expression;
      if (callee.name.text === 'push' && ts.isIdentifier(callee.expression)) {
        for (const arg of node.arguments) add(index.pushes, callee.expression.text, arg);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return index;
}

function dirname(file: string): string {
  const i = file.lastIndexOf('/');
  return i < 0 ? '' : file.slice(0, i);
}

function resolveRelative(from: string, spec: string): string {
  const parts = dirname(from).split('/').filter(Boolean);
  for (const seg of spec.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join('/');
}

interface Expansion {
  text: string;
  helper: boolean;
}

/** Analyseur : un par jeu de sources (les fichiers sont indexés une seule fois). */
export class SqlAnalyzer {
  private readonly cache = new Map<string, FileIndex | null>();

  constructor(private readonly provider: SourceProvider) {}

  private indexOf(file: string): FileIndex | null {
    if (this.cache.has(file)) return this.cache.get(file) ?? null;
    const text = this.provider.read(file);
    const index = text === undefined ? null : buildIndex(file, text);
    this.cache.set(file, index);
    return index;
  }

  private resolveModule(from: string, spec: string): string | null {
    const base = resolveRelative(from, spec);
    for (const candidate of [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}.js`, base]) {
      if (this.provider.read(candidate) !== undefined) return candidate;
    }
    return null;
  }

  /** Unités SQL d'un fichier avec leurs tables ; `tenantTables` est l'ensemble (minuscules) à surveiller. */
  analyzeFile(file: string, tenantTables: ReadonlySet<string>): SqlUnit[] {
    const index = this.indexOf(file);
    if (!index) return [];
    const units: SqlUnit[] = [];
    // `insideHelper` : la requête est dans le rappel d'un `withTenantId(...)` (le helper l'enveloppe).
    const visit = (node: ts.Node, insideHelper: boolean): void => {
      if (isUnitNode(node)) {
        const seen = new Set<string>();
        const exp = this.expand(node, file, index, 0, seen);
        const sql = normalizeSql(exp.text);
        const tables = extractTables(sql);
        const { line } = index.source.getLineAndCharacterOfPosition(node.getStart(index.source));
        units.push({
          file,
          line: line + 1,
          sql,
          tables,
          tenantTables: tables.filter((t) => tenantTables.has(t)),
          hasHelper: exp.helper || insideHelper,
        });
        return; // unité la plus externe seulement
      }
      const wraps =
        insideHelper ||
        (ts.isCallExpression(node) && HELPERS.has(lastSegment(tagName(node.expression))));
      ts.forEachChild(node, (child) => visit(child, wraps));
    };
    visit(index.source, false);
    return units;
  }

  private expand(
    node: ts.Node,
    file: string,
    index: FileIndex,
    depth: number,
    seen: Set<string>,
  ): Expansion {
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isStringLiteral(node)) {
      return { text: node.text, helper: false };
    }
    if (ts.isTemplateExpression(node)) {
      let text = node.head.text;
      let helper = false;
      for (const span of node.templateSpans) {
        const inner = this.expand(span.expression, file, index, depth, seen);
        text += ` ${inner.text} ${span.literal.text}`;
        helper = helper || inner.helper;
      }
      return { text, helper };
    }
    if (ts.isTaggedTemplateExpression(node)) {
      return this.expand(node.template, file, index, depth, seen);
    }
    if (ts.isCallExpression(node)) {
      return this.expandCall(node, file, index, depth, seen);
    }
    if (ts.isIdentifier(node)) {
      return this.expandIdentifier(node, file, index, depth, seen);
    }
    if (ts.isPropertyAccessExpression(node)) {
      // `this.fragment` / `obj.fragment` : on ne suit que l'objet ; le nom de propriété n'est pas du SQL.
      return this.expand(node.expression, file, index, depth, seen);
    }
    return this.expandChildren(node, file, index, depth, seen);
  }

  private expandChildren(
    node: ts.Node,
    file: string,
    index: FileIndex,
    depth: number,
    seen: Set<string>,
  ): Expansion {
    let text = '';
    let helper = false;
    node.forEachChild((child) => {
      const inner = this.expand(child, file, index, depth, seen);
      text += ` ${inner.text}`;
      helper = helper || inner.helper;
    });
    return { text, helper };
  }

  private expandCall(
    node: ts.CallExpression,
    file: string,
    index: FileIndex,
    depth: number,
    seen: Set<string>,
  ): Expansion {
    const name = tagName(node.expression);
    const last = lastSegment(name);
    if (HELPERS.has(last)) {
      // `withTenantId((tenantId) => prisma.$queryRaw...)` enveloppe une requête : le helper est présent.
      const inner = this.expandChildren(node, file, index, depth, seen);
      return { text: `${inner.text} tenant_id = ?`, helper: true };
    }
    let text = '';
    let helper = false;
    for (const arg of node.arguments) {
      const inner = this.expand(arg, file, index, depth, seen);
      text += ` ${inner.text}`;
      helper = helper || inner.helper;
    }
    // Appel d'une fonction connue (locale ou importée par chemin relatif) : son corps compte.
    if (depth < MAX_DEPTH && last !== '' && !isSqlTag(name) && name !== 'Prisma.join') {
      const body = this.expandFunction(last, name, file, index, depth + 1, seen);
      if (body) {
        text += ` ${body.text}`;
        helper = helper || body.helper;
      }
    }
    return { text, helper };
  }

  private expandFunction(
    last: string,
    fullName: string,
    file: string,
    index: FileIndex,
    depth: number,
    seen: Set<string>,
  ): Expansion | null {
    const local = index.functions.get(last);
    const viaImport = index.imports.get(last);
    // Un appel `x.y()` ne désigne une fonction locale que pour `this.y()` ou `y()` ; les autres
    // (`prisma.y()`) ne sont pas suivis, sauf import par nom.
    const localOk = fullName === last || fullName.startsWith('this.');
    if (local && localOk) {
      const key = `${file}#fn:${last}`;
      if (seen.has(key)) return null;
      seen.add(key);
      let text = '';
      let helper = false;
      for (const body of local) {
        const inner = this.expand(body, file, index, depth, seen);
        text += ` ${inner.text}`;
        helper = helper || inner.helper;
      }
      return { text, helper };
    }
    if (viaImport && fullName === last) {
      const target = this.resolveModule(file, viaImport);
      const targetIndex = target ? this.indexOf(target) : null;
      if (target && targetIndex) {
        const key = `${target}#fn:${last}`;
        if (seen.has(key)) return null;
        seen.add(key);
        const bodies = targetIndex.functions.get(last) ?? targetIndex.variables.get(last) ?? [];
        let text = '';
        let helper = false;
        for (const body of bodies) {
          const inner = this.expand(body, target, targetIndex, depth, seen);
          text += ` ${inner.text}`;
          helper = helper || inner.helper;
        }
        return { text, helper };
      }
    }
    return null;
  }

  private expandIdentifier(
    node: ts.Identifier,
    file: string,
    index: FileIndex,
    depth: number,
    seen: Set<string>,
  ): Expansion {
    const name = node.text;
    if (depth >= MAX_DEPTH) return { text: '', helper: false };
    const key = `${file}#var:${name}`;
    if (seen.has(key)) return { text: '', helper: false };
    const inits = [...(index.variables.get(name) ?? []), ...(index.pushes.get(name) ?? [])];
    if (inits.length === 0) {
      // Valeur importée : on la suit dans son module.
      const spec = index.imports.get(name);
      if (spec) {
        const target = this.resolveModule(file, spec);
        const targetIndex = target ? this.indexOf(target) : null;
        const targetInits = targetIndex?.variables.get(name) ?? [];
        if (target && targetIndex && targetInits.length > 0) {
          const importKey = `${target}#var:${name}`;
          if (seen.has(importKey)) return { text: '', helper: false };
          seen.add(importKey);
          let text = '';
          let helper = false;
          for (const init of targetInits) {
            const inner = this.expand(init, target, targetIndex, depth + 1, seen);
            text += ` ${inner.text}`;
            helper = helper || inner.helper;
          }
          return { text, helper };
        }
      }
      return { text: '', helper: false };
    }
    seen.add(key);
    let text = '';
    let helper = false;
    for (const init of inits) {
      const inner = this.expand(init, file, index, depth + 1, seen);
      text += ` ${inner.text}`;
      helper = helper || inner.helper;
    }
    return { text, helper };
  }
}

/** Minuscules, commentaires SQL retirés, espaces normalisés. */
export function normalizeSql(raw: string): string {
  return raw
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const FROM_END = /(?:where|group by|order by|limit|having|union|returning|window|offset|for|on conflict|set|values|select)\b/y;

function cleanIdent(token: string): string {
  const parts = token.replace(/"/g, '').split('.');
  if (parts.length === 1) return parts[0] ?? '';
  // `public.table` : schéma explicite ; `alias.colonne` (ex. EXTRACT(... FROM d.created_at)) n'est pas une table.
  return parts.length === 2 && parts[0] === 'public' ? (parts[1] ?? '') : '';
}

function firstToken(part: string): string | null {
  const m = /^\s*(?:only\s+)?((?:"?[a-z_][\w$]*"?\.)?"?[a-z_][\w$]*"?)(?![\w$"]|\s*\()/.exec(part);
  if (!m || !m[1]) return null;
  // `from (` (sous-requête) et `from fonction(` sont exclus par le lookahead.
  return cleanIdent(m[1]);
}

/** Noms de table (minuscules, sans schéma) après FROM / JOIN / UPDATE / INTO / TRUNCATE dans un SQL normalisé. */
export function extractTables(input: string): string[] {
  const sql = input.toLowerCase();
  const out = new Set<string>();
  const single = /\b(from|join|update|into|truncate(?:\s+table)?)\s+(?:only\s+)?((?:"?[a-z_][\w$]*"?\.)?"?[a-z_][\w$]*"?)(?![\w$"])/g;
  for (let m = single.exec(sql); m; m = single.exec(sql)) {
    const keyword = m[1] ?? '';
    const token = m[2] ?? '';
    const before = sql.slice(0, m.index).trimEnd();
    // `FOR UPDATE` / `DO UPDATE` : verrou ou clause de conflit, pas une table.
    if (keyword === 'update' && /\b(?:for|do)$/.test(before)) continue;
    if (keyword === 'from' && /\bdistinct$/.test(before)) continue;
    // `FROM fonction(...)` / `JOIN fonction(...)` : appel de fonction ; `INTO t (colonnes)` : table.
    if ((keyword === 'from' || keyword === 'join') && /^\s*\(/.test(sql.slice(m.index + m[0].length))) continue;
    const name = cleanIdent(token);
    if (name && !['select', 'lateral', 'only'].includes(name)) out.add(name);
  }
  // Listes `FROM a x, b y` : tables suivantes après une virgule de premier niveau.
  const fromRe = /\bfrom\b/g;
  for (let m = fromRe.exec(sql); m; m = fromRe.exec(sql)) {
    const rest = sql.slice(m.index + m[0].length);
    let depth = 0;
    let end = rest.length;
    for (let i = 0; i < rest.length; i += 1) {
      const c = rest[i];
      if (c === '(') depth += 1;
      else if (c === ')') {
        depth -= 1;
        if (depth < 0) {
          end = i;
          break;
        }
      } else if (depth === 0 && (i === 0 || rest[i - 1] === ' ')) {
        FROM_END.lastIndex = i;
        if (FROM_END.test(rest)) {
          end = i;
          break;
        }
      }
    }
    const clause = rest.slice(0, end);
    let d = 0;
    let startPart = 0;
    const parts: string[] = [];
    for (let i = 0; i < clause.length; i += 1) {
      const c = clause[i];
      if (c === '(') d += 1;
      else if (c === ')') d -= 1;
      else if (c === ',' && d === 0) {
        parts.push(clause.slice(startPart, i));
        startPart = i + 1;
      }
    }
    parts.push(clause.slice(startPart));
    // Seul le premier jeton des éléments suivants est une table ; le premier est déjà vu ci-dessus.
    for (const part of parts.slice(1)) {
      const name = firstToken(part);
      if (name) out.add(name);
    }
  }
  return [...out].sort();
}

/** Unités en infraction : table tenant sans helper. */
export function violations(units: readonly SqlUnit[]): SqlUnit[] {
  return units.filter((u) => u.tenantTables.length > 0 && !u.hasHelper);
}

// ---------------------------------------------------------------------------------------------
// Règle contre `new PrismaClient(` (le client non étendu contourne le cloisonnement).
// ---------------------------------------------------------------------------------------------

export interface PrismaClientUse {
  file: string;
  line: number;
}

/** Occurrences de `new PrismaClient(...)` / `new Prisma.PrismaClient(...)` dans un source. */
export function findPrismaClientInstantiations(file: string, text: string): PrismaClientUse[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind(file));
  const found: PrismaClientUse[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && lastSegment(tagName(node.expression)) === 'PrismaClient') {
      found.push({ file, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}
