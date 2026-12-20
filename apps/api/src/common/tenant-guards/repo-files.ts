// Parcours du dépôt pour les gardes d'architecture (SQL brut, instanciation du client Prisma).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { Prisma, listModelClassification } from '@archivage/db';

import type { SourceProvider } from './sql-scan';

/** Racine du dépôt (ce fichier est dans apps/api/src/common/tenant-guards). */
export const REPO_ROOT = resolve(__dirname, '../../../../..');

/** Dossiers jamais parcourus (dépendances, sorties de build, code généré). */
const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  '.next',
  '.turbo',
  '.git',
  'coverage',
  'generated',
  'storage',
]);

const SOURCE_EXT = /\.(?:ts|tsx|mts|cts|js|mjs|cjs)$/;

/** Fichiers sources (chemins relatifs POSIX) sous les dossiers donnés, relatifs à la racine. */
export function listSourceFiles(roots: readonly string[], base: string = REPO_ROOT): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir)) {
      if (EXCLUDED_DIRS.has(entry)) continue;
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (SOURCE_EXT.test(entry) && !entry.endsWith('.d.ts')) {
        out.push(relative(base, full).split('\\').join('/'));
      }
    }
  };
  for (const root of roots) walk(join(base, root));
  return out.sort();
}

/** Fournisseur de sources lisant le disque (chemins relatifs à la racine du dépôt). */
export function diskProvider(base: string = REPO_ROOT): SourceProvider {
  return {
    read(file: string): string | undefined {
      const full = join(base, file);
      return existsSync(full) && statSync(full).isFile() ? readFileSync(full, 'utf8') : undefined;
    },
  };
}

interface DmmfModelWithDbName {
  name: string;
  dbName?: string | null;
}

/**
 * Noms SQL (minuscules) des tables des modèles « tenant » : classification de `@archivage/db`,
 * nom de table tiré du DMMF (`@@map`), à défaut le nom du modèle.
 */
export function tenantTableNames(): Set<string> {
  const models = Prisma.dmmf.datamodel.models as readonly DmmfModelWithDbName[];
  const dbNames = new Map(models.map((m) => [m.name, m.dbName ?? m.name] as const));
  const tables = new Set<string>();
  for (const { name, kind } of listModelClassification()) {
    if (kind === 'tenant') tables.add((dbNames.get(name) ?? name).toLowerCase());
  }
  return tables;
}
