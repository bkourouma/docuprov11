// Garde-fou FR-022 / SC-002 : tout SQL brut visant une table tenant doit appeler sqlTenantFilter ou
// withTenantId dans la même requête, sauf entrée justifiée de la liste blanche (raw-sql.allowlist.ts).
//
// Périmètre : apps/api/src, apps/worker/src, packages/** (sans node_modules, dist, .next, code
// généré). Les fichiers de tests (*.spec.ts) sont exclus : ils simulent le client ou préparent des
// données dans une base jetable ; les assistants de test non-spec (testing/, *.fake.ts) sont analysés.
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { RAW_SQL_ALLOWLIST } from './raw-sql.allowlist';
import { applyAllowlist, describeUnit } from './raw-sql-check';
import { REPO_ROOT, diskProvider, listSourceFiles, tenantTableNames } from './repo-files';
import { SqlAnalyzer, violations, type SqlUnit } from './sql-scan';

const SCAN_ROOTS = ['apps/api/src', 'apps/worker/src', 'packages'];

function scanRepo(): { files: number; units: SqlUnit[] } {
  const tables = tenantTableNames();
  const analyzer = new SqlAnalyzer(diskProvider());
  const files = listSourceFiles(SCAN_ROOTS).filter((f) => !/\.spec\.[cm]?[jt]sx?$/.test(f));
  const units = files.flatMap((f) => analyzer.analyzeFile(f, tables));
  return { files: files.length, units };
}

describe('garde SQL brut sur tables tenant', () => {
  const { files, units } = scanRepo();
  const verdict = applyAllowlist(violations(units), RAW_SQL_ALLOWLIST);

  it('analyse un nombre non nul de fichiers, de requêtes et de tables tenant', () => {
    expect(tenantTableNames().size).toBeGreaterThan(50);
    expect(files).toBeGreaterThan(100);
    expect(units.length).toBeGreaterThan(100);
    // Au moins une requête reconnue avec table tenant ET helper : l'analyse « voit » les helpers.
    expect(units.some((u) => u.tenantTables.length > 0 && u.hasHelper)).toBe(true);
  });

  it('aucune requête sur table tenant sans sqlTenantFilter / withTenantId (hors liste blanche)', () => {
    expect(verdict.unlisted.map(describeUnit)).toEqual([]);
  });

  it('la liste blanche ne contient aucune entrée périmée', () => {
    expect(verdict.stale.map((e) => `${e.file} ${e.contains ?? ''}`)).toEqual([]);
  });

  it('chaque entrée de la liste blanche est justifiée et vise un fichier existant (sauf provisoire)', () => {
    expect(verdict.unjustified).toEqual([]);
    const missing = RAW_SQL_ALLOWLIST.filter(
      (e) => e.provisional !== true && !existsSync(join(REPO_ROOT, e.file)),
    );
    expect(missing.map((e) => e.file)).toEqual([]);
  });
});
