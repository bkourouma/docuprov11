/**
 * Smoke — chaque module s'ouvre (page administrateur par défaut) sans renvoi vers la connexion, et
 * l'écran passe le contrôle commun : ni réponse en erreur, ni exception, ni erreur console, ni
 * débordement horizontal, ni clé de traduction brute.
 */
import { expect, inspecterEcran, test, userMenu } from '../../fixtures';

const MODULE_PAGES: Array<{ id: string; name: string; path: string }> = [
  { id: 'SMK-10', name: 'tableaux de bord', path: '/dashboards' },
  { id: 'SMK-11', name: 'courriers : tableau de bord', path: '/courriers/tableau-de-bord' },
  { id: 'SMK-12', name: 'courriers : suivi', path: '/courriers/suivi' },
  { id: 'SMK-13', name: 'archives : acquisition', path: '/acquisition' },
  { id: 'SMK-14', name: 'archives : intercalaires', path: '/intercalaires' },
  { id: 'SMK-15', name: 'archives : recherche', path: '/search' },
  { id: 'SMK-16', name: 'archives : communiquer', path: '/archives/communiquer' },
  { id: 'SMK-17', name: 'GED : espaces documentaires', path: '/espaces' },
  { id: 'SMK-18', name: 'workflows', path: '/workflows' },
  { id: 'SMK-19', name: 'administration', path: '/admin' },
];

for (const { id, name, path } of MODULE_PAGES) {
  test(`${id} ouverture du module ${name} (${path})`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(path));
    await expect(userMenu(page)).toBeVisible();
    await expect(page.locator('.da-page')).toBeVisible();
    await expect(page.locator('.da-page')).not.toBeEmpty();
    await inspecterEcran(page, `${id} ${name}`);
  });
}
