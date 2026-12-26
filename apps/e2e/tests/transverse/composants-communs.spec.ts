/** TRV-45 — composants communs : fils d’Ariane (page et barre). */
import { expect, test } from '../../fixtures';

/** Écrans dont le fil de page répète la fin de celui de la barre. */
const ECRANS = ['/admin/organisation', '/admin/parametres/email', '/archives/integrite'];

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
