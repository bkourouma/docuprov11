/** TRV-06 — accessibilité (WCAG 2.1 A et AA, gravité serious et critical) de chaque écran de la table. */
import { auditerAccessibilite, expect, test } from '../../fixtures';
import { attendreEcran } from './_helpers/balayage';
import { ROUTES } from './_helpers/routes';

const IDENTITE = { admin: 'main', exploitant: 'operator', anonyme: 'anonymous' } as const;

for (const route of ROUTES) {
  test(`TRV-06 accessibilité ${route.chemin}`, async ({ openPage, api, operatorApi, secondTenant, uniq }) => {
    const url = route.url ? await route.url({ api, operatorApi, secondTenant, uniq }) : route.chemin;
    const page = await openPage({ as: IDENTITE[route.contexte ?? 'admin'] });
    await page.goto(url);
    await attendreEcran(page, route, url, 'fr');
    expect(await auditerAccessibilite(page, route.horsAxe ? { exclure: route.horsAxe } : {})).toEqual([]);
  });
}
