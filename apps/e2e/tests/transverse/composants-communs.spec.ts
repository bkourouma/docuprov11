/** TRV-45 à TRV-47 — composants communs : fils d’Ariane, menu utilisateur, tableaux défilants. */
import { expect, test, userMenu } from '../../fixtures';

/** Écrans dont le fil de page répète la fin de celui de la barre. */
const ECRANS = ['/admin/organisation', '/admin/parametres/email'];

for (const chemin of ECRANS) {
  test(`TRV-45 ${chemin} : un seul fil d’Ariane à 1280 px, au texte entier`, async ({ openPage }) => {
    const page = await openPage({ as: 'main' });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(chemin);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.ant-breadcrumb')).toHaveCount(0);
    for (const miette of await page.locator('.da-crumbs > li:not(.da-crumb-sep)').all()) {
      await expect(miette).toHaveAttribute('title', (await miette.innerText()).trim());
    }
    // La barre cache son fil sous 992 px : celui de la page revient.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.ant-breadcrumb')).toBeVisible();
  });
}

test('TRV-46 le menu utilisateur reste à sa place quand la page défile', async ({ openPage }) => {
  const page = await openPage({ as: 'main', path: '/dashboards' });
  await page.setViewportSize({ width: 1280, height: 500 });
  await userMenu(page).click();
  const sortie = page.getByRole('menuitem', { name: 'Déconnexion' });
  await expect(sortie).toBeVisible();
  // Fin de l'animation d'ouverture.
  await expect(page.locator('.ant-dropdown-placement-topLeft:not([class*="slide-down-appear"])')).toBeVisible();
  const position = async () => Math.round((await sortie.boundingBox())!.y);
  const avant = await position();
  // Lue dans la même tâche que le défilement : aucun réalignement n'a pu la corriger.
  const apres = await sortie.evaluate((element) => {
    window.scrollTo(0, 200);
    return Math.round(element.getBoundingClientRect().y);
  });
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(apres).toBe(avant);
});

test('TRV-47 à 390 px, un tableau qui déborde se parcourt au clavier', async ({ openPage }) => {
  const page = await openPage({ as: 'main', viewport: { width: 390, height: 844 }, path: '/admin/users' });
  const zone = page.getByRole('region', { name: 'Tableau défilant' }).first();
  await expect(zone).toHaveAttribute('tabindex', '0');
  await zone.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => zone.evaluate((element) => Math.abs(element.scrollLeft))).toBeGreaterThan(0);
});
