/** TRV-07 — la table des balayages et les pages du web disent la même chose (sans navigateur). */
import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '../../fixtures';
import { REPO_ROOT } from '../../support';
import { ROUTES } from './_helpers/routes';

const APP = path.join(REPO_ROOT, 'apps', 'web', 'app');

/** Routes des `page.tsx`, les groupes `(…)` ne comptant pas dans l'adresse. */
function routesDuWeb(dir = APP, segments: string[] = []): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      const suite = /^\(.*\)$/.test(entry.name) ? segments : [...segments, entry.name];
      return routesDuWeb(path.join(dir, entry.name), suite);
    }
    return entry.name === 'page.tsx' ? [`/${segments.join('/')}`] : [];
  });
}

test('TRV-07 chaque page du web est dans la table, et la table ne cite que des pages existantes', () => {
  const table = ROUTES.map((r) => r.chemin);
  expect(table.filter((c, i) => table.indexOf(c) !== i), 'routes en double').toEqual([]);
  const web = routesDuWeb();
  expect(web.filter((c) => !table.includes(c)).sort(), 'pages absentes de la table').toEqual([]);
  expect(table.filter((c) => !web.includes(c)).sort(), 'routes de la table sans page').toEqual([]);
  expect(ROUTES.filter((r) => r.chemin.includes('[') && !r.url).map((r) => r.chemin), 'sans résolveur').toEqual([]);
});
