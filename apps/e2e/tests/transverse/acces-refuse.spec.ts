/** Écran « Accès refusé » : entrée du menu ouverte par l'URL sans le droit correspondant. */
import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { creerCompte, creerCourrier } from './_helpers/donnees';

const REFUS = 'Accès refusé. Votre niveau d’accès ne permet pas de consulter cet écran.';
/** Lectures de la coque (identité, compteurs, cloche) : tout autre appel vient de la page. */
const COQUE = /^\/api\/(auth\/me|courriers\/badges|notifications(\/unread-count)?)$/;

/** Appels /api faits par la page elle-même, relevés au fil de l'eau. */
function appelsDeLaPage(page: Page): string[] {
  const appels: string[] = [];
  page.on('request', (r) => {
    const { pathname } = new URL(r.url());
    if (pathname.startsWith('/api/') && !COQUE.test(pathname)) appels.push(`${r.method()} ${pathname}`);
  });
  return appels;
}

// `require` : la définition du menu du web est lue à l'exécution, sans entrer dans le typage des e2e.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { NAV_FLAT } = require('../../../web/app/components/nav') as { NAV_FLAT: { key: string; allProfiles?: boolean }[] };

/** Toutes les entrées du menu, lues de sa définition ; une entrée `allProfiles` n'est jamais refusée. */
const ECRANS = NAV_FLAT.filter((i) => !i.allProfiles).map((i) => i.key);

for (const chemin of ECRANS) {
  test(`TRV-40 sans le droit, ${chemin} affiche « Accès refusé » sans appel de la page`, async ({ api, openPage, uniq }) => {
    // Un seul menu, différent de l'écran visé.
    const compte = await creerCompte(api, uniq, [chemin === '/search' ? '/dashboards' : '/search']);
    const page = await openPage({ as: { token: compte.token } });
    const appels = appelsDeLaPage(page);
    await page.goto(chemin);
    await expect(page.getByText(REFUS)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(appels).toEqual([]);
  });
}

for (const chemin of ['/courriers/depart', '/courriers/enregistrement', '/admin/users', '/dashboards']) {
  test(`TRV-41 avec le droit, ${chemin} s’ouvre`, async ({ api, openPage, uniq }) => {
    const compte = await creerCompte(api, uniq, [chemin]);
    const page = await openPage({ as: { token: compte.token } });
    const appels = appelsDeLaPage(page);
    await page.goto(chemin);
    await expect.poll(() => appels.length).toBeGreaterThan(0);
    await page.waitForLoadState('networkidle');
    await expect(page.getByText(REFUS)).toHaveCount(0);
  });
}

test('TRV-42 une fiche (route avec identifiant) n’est pas bloquée par la garde du menu', async ({ api, operatorApi, secondTenant, openPage, uniq }) => {
  const mailId = await creerCourrier({ api, operatorApi, secondTenant, uniq });
  const compte = await creerCompte(api, uniq, ['/search']);
  const page = await openPage({ as: { token: compte.token } });
  // La fiche est lue : c'est l'API qui décide ensuite de ce que ce compte en voit.
  const lecture = page.waitForRequest((r) => new URL(r.url()).pathname === `/api/courriers/${mailId}`);
  await page.goto(`/courriers/suivi/${mailId}`);
  await lecture;
});

test('TRV-43 « Boîte de tâches » est proposée et ouverte à tout utilisateur qui a un profil', async ({ api, openPage, uniq }) => {
  const compte = await creerCompte(api, uniq, ['/search']);
  const page = await openPage({ as: { token: compte.token }, path: '/search' });
  await page.getByRole('navigation', { name: 'Modules' }).getByRole('button', { name: /^Docu-Flow/ }).click();
  await page.getByRole('navigation', { name: 'Docu-Flow' }).getByRole('menuitem', { name: /^Boîte de tâches/ }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/workflows/boite');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(REFUS)).toHaveCount(0);
});

test.describe('arrivée après connexion', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('TRV-44 sans le tableau de bord, la connexion mène au premier écran autorisé', async ({ api, page, loginAs, uniq }) => {
    const compte = await creerCompte(api, uniq, ['/search']);
    await loginAs(page, compte.username, compte.password);
    await expect(page).toHaveURL((u) => u.pathname === '/search');
    await expect(page.getByText(REFUS)).toHaveCount(0);
  });
});
