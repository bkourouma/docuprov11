/** Retour arrière du navigateur vers un écran d'une session close entre-temps. */
import { expect, test } from '../../fixtures';

test('TRV-48 retour arrière après une déconnexion dans un autre onglet : connexion, aucun écran repris', async ({
  openPage,
}) => {
  const page = await openPage({ as: 'main', path: '/dashboards' });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto('about:blank');

  const autre = await page.context().newPage();
  await autre.goto('/dashboards');
  await expect(autre.getByRole('heading', { level: 1 })).toBeVisible();
  await autre.evaluate(() => localStorage.removeItem('token'));

  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator('#contenu')).toHaveCount(0);
});
