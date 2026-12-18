// Extraction statique des routes HTTP de l'API (contrôleurs Nest) et de leur classe d'accès (FR-022).
//
// Classes :
//  - public   : `@Public()` (aucune authentification) ;
//  - platform : `@PlatformRoute()` (jeton d'exploitant exigé, contexte plateforme) ;
//  - tenant   : tout le reste. Sans décorateur, `TenantAccessGuard` (garde global) exige un jeton
//    de tenant ; `@AllowTenantSelection()` ajoute le jeton de sélection d'organisation et
//    `@AllowScanAgentKey()` la clé d'agent de numérisation : ce sont des drapeaux de la classe tenant.
//
// L'analyse est faite sur les sources (arbre TypeScript) : charger tous les contrôleurs reviendrait
// à charger toute l'application (bibliothèques natives, files, base).
import * as ts from 'typescript';

export type RouteClass = 'tenant' | 'platform' | 'public';
export type RouteFlag = 'selection' | 'agent_key';

export interface RouteRow {
  /** `Controller.handler`. */
  handler: string;
  /** Fichier du contrôleur (relatif POSIX). */
  file: string;
  http: string;
  /** Chemin complet sans le préfixe global `/api`. */
  path: string;
  cls: RouteClass;
  flags: RouteFlag[];
  /** Combinaisons de décorateurs incompatibles (ex. `@Public` avec `@PlatformRoute`). */
  conflicts: string[];
}

const HTTP_DECORATORS: Record<string, string> = {
  Get: 'GET',
  Post: 'POST',
  Put: 'PUT',
  Patch: 'PATCH',
  Delete: 'DELETE',
  Head: 'HEAD',
  Options: 'OPTIONS',
  All: 'ALL',
  Sse: 'SSE',
};

interface DecoratorInfo {
  name: string;
  args: readonly ts.Expression[];
}

function decoratorsOf(node: ts.Node): DecoratorInfo[] {
  if (!ts.canHaveDecorators(node)) return [];
  return (ts.getDecorators(node) ?? []).flatMap((d): DecoratorInfo[] => {
    const e = d.expression;
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression)) {
      return [{ name: e.expression.text, args: e.arguments }];
    }
    if (ts.isIdentifier(e)) return [{ name: e.text, args: [] }];
    return [];
  });
}

/** Constantes chaîne de premier niveau (`const X = '...'`) de plusieurs fichiers, par nom. */
export type StringConstants = ReadonlyMap<string, string>;

export function collectStringConstants(sources: ReadonlyMap<string, string>): StringConstants {
  const out = new Map<string, string>();
  for (const [file, text] of sources) {
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    for (const stmt of sf.statements) {
      if (!ts.isVariableStatement(stmt)) continue;
      for (const decl of stmt.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          decl.initializer &&
          (ts.isStringLiteral(decl.initializer) || ts.isNoSubstitutionTemplateLiteral(decl.initializer))
        ) {
          out.set(decl.name.text, decl.initializer.text);
        }
      }
    }
  }
  return out;
}

function pathArg(args: readonly ts.Expression[], constants: StringConstants): string[] {
  const first = args[0];
  if (!first) return [''];
  if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) return [first.text];
  if (ts.isIdentifier(first)) return [constants.get(first.text) ?? `<${first.text}>`];
  if (ts.isArrayLiteralExpression(first)) {
    return first.elements.flatMap((el) => pathArg([el], constants));
  }
  if (ts.isObjectLiteralExpression(first)) {
    const prop = first.properties.find(
      (p): p is ts.PropertyAssignment =>
        ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === 'path',
    );
    return prop ? pathArg([prop.initializer], constants) : [''];
  }
  return ['<dynamique>'];
}

function joinPath(...parts: string[]): string {
  const joined = parts
    .map((p) => p.replace(/^\/+|\/+$/g, ''))
    .filter((p) => p.length > 0)
    .join('/');
  return `/${joined}`;
}

/** Routes déclarées par les classes `@Controller` d'un fichier source. */
export function extractRoutes(file: string, text: string, constants: StringConstants): RouteRow[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const rows: RouteRow[] = [];
  for (const stmt of sf.statements) {
    if (!ts.isClassDeclaration(stmt) || !stmt.name) continue;
    const classDecorators = decoratorsOf(stmt);
    const controller = classDecorators.find((d) => d.name === 'Controller');
    if (!controller) continue;
    const prefixes = pathArg(controller.args, constants);
    const className = stmt.name.text;
    for (const member of stmt.members) {
      if (!ts.isMethodDeclaration(member) || !ts.isIdentifier(member.name)) continue;
      const methodDecorators = decoratorsOf(member);
      const all = [...classDecorators, ...methodDecorators];
      const has = (n: string): boolean => all.some((d) => d.name === n);
      for (const dec of methodDecorators) {
        const http = HTTP_DECORATORS[dec.name];
        if (!http) continue;
        const conflicts: string[] = [];
        if (has('Public') && has('PlatformRoute')) conflicts.push('Public + PlatformRoute');
        if (has('Public') && has('AllowTenantSelection')) conflicts.push('Public + AllowTenantSelection');
        if (has('Public') && has('AllowScanAgentKey')) conflicts.push('Public + AllowScanAgentKey');
        if (has('PlatformRoute') && has('AllowTenantSelection')) {
          conflicts.push('PlatformRoute + AllowTenantSelection');
        }
        if (has('PlatformRoute') && has('AllowScanAgentKey')) conflicts.push('PlatformRoute + AllowScanAgentKey');
        const cls: RouteClass = has('Public') ? 'public' : has('PlatformRoute') ? 'platform' : 'tenant';
        const flags: RouteFlag[] = [];
        if (cls === 'tenant' && has('AllowTenantSelection')) flags.push('selection');
        if (cls === 'tenant' && has('AllowScanAgentKey')) flags.push('agent_key');
        for (const prefix of prefixes) {
          for (const sub of pathArg(dec.args, constants)) {
            rows.push({
              handler: `${className}.${member.name.text}`,
              file,
              http,
              path: joinPath(prefix, sub),
              cls,
              flags,
              conflicts,
            });
          }
        }
      }
    }
  }
  return rows;
}

/** Classes déclarées `@Controller` sans aucune route (utile pour détecter un contrôleur oublié). */
export function listControllerClasses(file: string, text: string): string[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  return sf.statements
    .filter(
      (s): s is ts.ClassDeclaration =>
        ts.isClassDeclaration(s) && !!s.name && decoratorsOf(s).some((d) => d.name === 'Controller'),
    )
    .map((s) => (s.name as ts.Identifier).text);
}

/** Contrôleurs déclarés dans les tableaux `controllers: [...]` des modules d'un fichier. */
export function registeredControllers(file: string, text: string): string[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'controllers' &&
      ts.isArrayLiteralExpression(node.initializer)
    ) {
      for (const el of node.initializer.elements) if (ts.isIdentifier(el)) out.push(el.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/** Gardes globaux (`{ provide: APP_GUARD, useClass: X }`) déclarés dans un fichier. */
export function globalGuards(file: string, text: string): string[] {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const out: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isObjectLiteralExpression(node)) {
      const props = new Map<string, ts.Expression>();
      for (const p of node.properties) {
        if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) props.set(p.name.text, p.initializer);
      }
      const provide = props.get('provide');
      const useClass = props.get('useClass');
      if (provide && ts.isIdentifier(provide) && provide.text === 'APP_GUARD' && useClass && ts.isIdentifier(useClass)) {
        out.push(useClass.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

/** Ligne d'inventaire : clé stable d'une route avec sa classe et ses drapeaux. */
export function rowKey(r: Pick<RouteRow, 'http' | 'path' | 'handler'>): string {
  return `${r.http} ${r.path} | ${r.handler}`;
}

export function rowSignature(r: Pick<RouteRow, 'cls' | 'flags'>): string {
  return r.flags.length > 0 ? `${r.cls}[${[...r.flags].sort().join(',')}]` : r.cls;
}

export interface InventoryLike {
  cls: RouteClass;
  http: string;
  path: string;
  handler: string;
  flags?: RouteFlag[];
}

export interface InventoryDiff {
  /** Routes présentes dans le code mais absentes de l'inventaire. */
  added: string[];
  /** Routes de l'inventaire qui n'existent plus dans le code. */
  removed: string[];
  /** Routes dont la classe ou les drapeaux ont changé. */
  changed: string[];
  /** Clés présentes plusieurs fois (code ou inventaire). */
  duplicates: string[];
}

/** Compare les routes extraites du code à l'inventaire versionné. */
export function diffRoutes(derived: readonly RouteRow[], inventory: readonly InventoryLike[]): InventoryDiff {
  const code = new Map<string, string>();
  const inv = new Map<string, string>();
  const duplicates: string[] = [];
  for (const r of derived) {
    const k = rowKey(r);
    if (code.has(k)) duplicates.push(`code: ${k}`);
    code.set(k, rowSignature(r));
  }
  for (const r of inventory) {
    const k = rowKey(r);
    if (inv.has(k)) duplicates.push(`inventaire: ${k}`);
    inv.set(k, rowSignature({ cls: r.cls, flags: r.flags ?? [] }));
  }
  const added = [...code.keys()].filter((k) => !inv.has(k)).map((k) => `${k} -> ${code.get(k)}`);
  const removed = [...inv.keys()].filter((k) => !code.has(k)).map((k) => `${k} -> ${inv.get(k)}`);
  const changed = [...code.keys()]
    .filter((k) => inv.has(k) && inv.get(k) !== code.get(k))
    .map((k) => `${k} : inventaire ${inv.get(k)}, code ${code.get(k)}`);
  return { added, removed, changed, duplicates };
}
