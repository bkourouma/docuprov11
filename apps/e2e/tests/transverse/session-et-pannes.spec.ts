/** Session expirée, coupure réseau, identité illisible, langue conservée. */
import type { Locator, Page } from '@playwright/test';
import { ADMIN_PASSWORD, ADMIN_USER, expect, test, userMenu } from '../../fixtures';

/**
 * Choisit une langue une fois le menu ouvert ET immobile. Sur une entrée encore animée, Playwright
 * réessaie en imposant un défilement à la page (`scrollIntoView`) : le menu, qui suit son bouton
 * dans la barre fixe, se replace alors entre l'appui et le relâchement du clic.
 */
async function choisirLangue(page: Page, bouton: Locator, langue: string) {
  await bouton.click();
  const menu = page.locator('.ant-dropdown:visible');
  await expect(menu).toBeInViewport({ ratio: 1 });
  await expect(menu).not.toHaveClass(/-(appear|enter)/);
  await menu.getByRole('menuitem', { name: langue }).click();
}

test('TRV-20 jeton invalidé en cours d’usage : connexion « session expirée », puis retour à la page', async ({ page }) => {
  await page.goto('/admin/roles');
  await expect(userMenu(page)).toBeVisible();
  await page.evaluate(() => window.localStorage.setItem('token', 'jeton.devenu.invalide'));
  await page.keyboard.press('Control+k');
  const saisie = page.getByRole('combobox', { name: 'Rechercher un écran ou une action' });
  await saisie.fill('utilisateurs');
  await expect(page.getByRole('option').first()).toContainText('Utilisateurs');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(
    (u) => u.pathname === '/login' && u.searchParams.get('expired') === '1' && u.searchParams.get('next') === '/admin/users',
  );
  await expect(page.getByText('Votre session a expiré.')).toBeVisible();
  // Saisie sur place : `loginAs` repartirait de /login et perdrait la page demandée.
  await page.locator('input[autocomplete="username"]').fill(ADMIN_USER);
  await page.locator('input[autocomplete="current-password"]').fill(ADMIN_PASSWORD);
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL((u) => u.pathname === '/admin/users');
  await expect(userMenu(page)).toBeVisible();
});

test('TRV-21 jeton effacé puis rechargement : connexion, avec la page à retrouver', async ({ page }) => {
  await page.goto('/admin/roles');
  await expect(userMenu(page)).toBeVisible();
  await page.evaluate(() => window.localStorage.removeItem('token'));
  await page.reload();
  await expect(page).toHaveURL((u) => u.pathname === '/login' && u.searchParams.get('next') === '/admin/roles');
});

test('TRV-22 coupure réseau : l’échec est dit et « Réessayer » recharge', async ({ page }) => {
  const coupee = (u: URL) => u.pathname.startsWith('/api/') && u.pathname !== '/api/auth/me';
  await page.route(coupee, (route) => route.abort('connectionfailed'));
  await page.goto('/admin/roles');
  const echec = page.getByText('Les rôles n’ont pas pu être chargés');
  await expect(echec).toBeVisible();
  await page.unroute(coupee);
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(echec).toHaveCount(0);
  await expect(page.locator('.ant-table-tbody tr.ant-table-row').first()).toBeVisible();
});

test('TRV-23 /auth/me en erreur 500 : écran d’échec, aucun menu, puis reprise', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 500, json: { message: 'panne simulée' } }));
  await page.goto('/dashboards');
  await expect(page.getByText('Votre session n’a pas pu être chargée')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Modules' })).toHaveCount(0);
  await expect(page.getByRole('menuitem')).toHaveCount(0);
  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'Réessayer' }).click();
  await expect(userMenu(page)).toBeVisible();
});

test('TRV-24 langue changée, conservée après rechargement', async ({ newTenant, openPage }) => {
  // Espace neuf : le choix de langue est enregistré sur le profil du compte.
  const page = await openPage({ as: await newTenant(), path: '/dashboards' });
  await choisirLangue(page, page.getByRole('button', { name: 'Langue : Français' }), 'العربية');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(html).toHaveAttribute('lang', /^ar/);
  await expect(html).toHaveAttribute('dir', 'rtl');
  await choisirLangue(page, page.getByRole('button', { name: /: العربية$/ }), 'English');
  await expect(html).toHaveAttribute('dir', 'ltr');
  await page.reload();
  await expect(html).toHaveAttribute('lang', /^en/);
  await expect(page.getByRole('button', { name: 'Language : English' })).toBeVisible();
});
