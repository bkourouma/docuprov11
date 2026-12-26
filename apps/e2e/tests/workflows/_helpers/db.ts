// Docu-Flow E2E : accès SQL à la base JETABLE de la pile (conteneur `docupro-e2e-pg-<port>`), pour avancer des
// dates que l'API ne permet pas de modifier (échéance d'une minuterie). Jamais une autre base ni un autre port.

import { execFileSync } from 'node:child_process';
import { EXTERNAL_DATABASE_URL, PG_CONTAINER, PG_DATABASE, PG_MODE } from '../../../support/env';

/** Exécute une requête SQL et renvoie la sortie brute (colonnes séparées par `|`, une ligne par enregistrement). */
export function sql(query: string): string {
  if (EXTERNAL_DATABASE_URL || PG_MODE !== 'docker') {
    throw new Error('[e2e] ce test exige le PostgreSQL jetable en conteneur de la pile');
  }
  return execFileSync(
    'docker',
    ['exec', PG_CONTAINER, 'psql', '-U', 'postgres', '-d', PG_DATABASE, '-v', 'ON_ERROR_STOP=1', '-tA', '-c', query],
    { encoding: 'utf8', timeout: 60_000 },
  ).trim();
}

/** Entier sûr pour une interpolation SQL (identifiant renvoyé par l'API). */
export function sqlId(value: number | string): string {
  if (!/^\d+$/.test(String(value))) throw new Error(`[e2e] identifiant invalide : ${value}`);
  return String(value);
}
