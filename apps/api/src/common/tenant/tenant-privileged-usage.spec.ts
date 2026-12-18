// Garde de lecture du code (FR-013) : les accès « sans filtre tenant » ne sont pas pour le code
// applicatif. `runAsPlatform({ unscoped: true })` et `enterTenantContext` sont réservés à
// `packages/db` (extension, seeds, migrations, reprise). Ce test échoue si l'un d'eux apparaît dans
// du code de production hors de ce périmètre ; les tests d'intégration (qui fabriquent des données
// sur plusieurs tenants) et les specs de l'extension elle-même font exception.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const SCANNED_ROOTS = ['apps', 'packages'];
const SKIPPED_DIRS = new Set(['node_modules', 'dist', '.next', '.turbo', 'coverage', '.git']);

// `unscoped: true`, `unscoped: <expression>`, `{ unscoped }` (raccourci) et `{ unscoped, ... }`.
const UNSCOPED = /\bunscoped\s*:|[{,]\s*unscoped\s*[,}]/;
const ENTER_CONTEXT = /\benterTenantContext\b/;

function listTsFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIPPED_DIRS.has(name)) continue;
    const full = join(dir, name);
    const info = statSync(full);
    if (info.isDirectory()) listTsFiles(full, out);
    else if (/\.(ts|tsx|mts|cts)$/.test(name) && !name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

const posix = (file: string): string => relative(REPO_ROOT, file).split(sep).join('/');

/**
 * Fichiers autorisés à employer ces accès : `packages/db` (seeds compris) et l'outil de reprise de
 * données en ligne de commande (`apps/api/src/cli/reprise/`), qui s'exécute hors de l'API et du
 * worker, avec une raison tracée à chaque ouverture du contexte.
 */
const isPrivilegedZone = (path: string): boolean =>
  path.startsWith('packages/db/') || path.startsWith('apps/api/src/cli/reprise/');

/**
 * Tests qui montent des données sur plusieurs tenants, ou testent l'extension elle-même, plus
 * `auth.service.spec.ts` : il vérifie seulement que le service ouvre un contexte plateforme
 * `unscoped: false` (assertion, aucune ouverture d'accès sans filtre).
 */
const isTestException = (path: string): boolean =>
  path.endsWith('.integration.spec.ts') ||
  path === 'apps/api/src/modules/auth/auth.service.spec.ts' ||
  path.startsWith('apps/api/src/common/tenant/') ||
  path.startsWith('apps/api/src/common/tenancy-campaign/');

describe('usage des accès privilégiés (unscoped, enterTenantContext)', () => {
  const files = SCANNED_ROOTS.flatMap((root) => listTsFiles(join(REPO_ROOT, root))).map((file) => ({
    path: posix(file),
    source: readFileSync(file, 'utf8'),
  }));

  it('analyse bien le dépôt (garde-fou contre un chemin faux)', () => {
    expect(files.length).toBeGreaterThan(300);
    expect(files.some((f) => f.path === 'apps/api/src/app.module.ts')).toBe(true);
  });

  it('`unscoped: true` n’apparaît pas hors de packages/db et des tests multi-tenant', () => {
    const offenders = files
      .filter((f) => UNSCOPED.test(f.source))
      .map((f) => f.path)
      .filter((path) => !isPrivilegedZone(path) && !isTestException(path));
    expect(offenders).toEqual([]);
  });

  it('`enterTenantContext` n’apparaît pas hors de packages/db et des tests multi-tenant', () => {
    const offenders = files
      .filter((f) => ENTER_CONTEXT.test(f.source))
      .map((f) => f.path)
      .filter((path) => !isPrivilegedZone(path) && !isTestException(path));
    expect(offenders).toEqual([]);
  });

  it('aucun import profond de @archivage/db (le contexte interne d’authentification reste privé)', () => {
    const deep = /from\s+['"]@archivage\/db\/(?!prisma\b)[^'"]*['"]/;
    const offenders = files
      .filter((f) => deep.test(f.source))
      .map((f) => f.path)
      .filter((path) => !isPrivilegedZone(path) && !path.startsWith('apps/api/src/common/tenant/'));
    expect(offenders).toEqual([]);
  });

  it('détecte bien une occurrence (le motif n’est pas vide)', () => {
    expect(UNSCOPED.test('runAsPlatform(fn, { unscoped: true })')).toBe(true);
    expect(UNSCOPED.test('runAsPlatform(fn, {unscoped:true, reason})')).toBe(true);
    expect(UNSCOPED.test('runAsPlatform(fn, { unscoped })')).toBe(true);
    expect(UNSCOPED.test('runAsPlatform(fn, { reason, unscoped })')).toBe(true);
    expect(UNSCOPED.test('runAsPlatform(fn, { unscoped: flag })')).toBe(true);
    expect(UNSCOPED.test('runAsPlatform(fn)')).toBe(false);
    expect(ENTER_CONTEXT.test('enterTenantContext(1)')).toBe(true);
  });
});
