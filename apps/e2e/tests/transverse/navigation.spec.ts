/** Navigation : rail, panneau, tiroir mobile, palette de commandes, historique, page inconnue. */
import type { Page } from '@playwright/test';
import { expect, test, userMenu } from '../../fixtures';

const rail = (page: Page) => page.getByRole('navigation', { name: 'Modules' });
const ariane = (page: Page) => page.getByRole('navigation', { name: 'Fil d’Ariane' }).locator('[aria-current="page"]');
const saisie = (page: Page) => page.getByRole('combobox', { name: 'Rechercher un écran ou une action' });

/** Ouvre la palette au clavier, saisit, valide le premier résultat. */
async function allerPar(page: Page, texte: string): Promise<void> {
  await page.keyboard.press('Control+k');
  await expect(saisie(page)).toBeFocused();
  await saisie(page).fill(texte);
  await page.keyboard.press('Enter');
}

test('TRV-10 le rail feuillette un module sans naviguer, le panneau mène à l’écran et se replie', async ({ page }) => {
  await page.goto('/dashboards');
  await expect(userMenu(page)).toBeVisible();
  // Sous 1300 px de large, le panneau démarre replié : le rail le rouvre.
  await expect(page.getByRole('button', { name: 'Déplier le panneau des écrans' })).toBeVisible();
  await rail(page).getByRole('button', { name: /^Docu-Courriers/ }).click();
  const panneau = page.getByRole('navigation', { name: 'Docu-Courriers' });
  await expect(panneau).toBeVisible();
  await expect(page).toHaveURL((u) => u.pathname === '/dashboards');
  await panneau.getByRole('menuitem', { name: /^Suivi des courriers/ }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/courriers/suivi');
  await expect(ariane(page)).toHaveText('Suivi des courriers');
  await page.getByRole('button', { name: 'Replier le panneau des écrans' }).click();
  await expect(panneau).toBeHidden();
  await expect(page.getByRole('button', { name: 'Déplier le panneau des écrans' })).toBeVisible();
});

test('TRV-11 tiroir mobile : ouvrir, fermer au clavier, naviguer, il se referme', async ({ openPage }) => {
  const page = await openPage({ viewport: { width: 375, height: 812 }, path: '/dashboards' });
  const ouvrir = page.getByRole('button', { name: 'Ouvrir le menu' });
  const tiroir = page.getByRole('dialog').filter({ has: rail(page) });

  await ouvrir.click();
  await expect(tiroir).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tiroir).toBeHidden();

  await ouvrir.click();
  await tiroir.getByRole('button', { name: /^Docu-Courriers/ }).click();
  await tiroir.getByRole('menuitem', { name: /^Suivi des courriers/ }).click();
  await expect(page).toHaveURL((u) => u.pathname === '/courriers/suivi');
  await expect(tiroir).toBeHidden();
});

test('TRV-12 palette : Ctrl+K, saisie, flèches, Entrée', async ({ page }) => {
  await page.goto('/dashboards');
  await expect(userMenu(page)).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(saisie(page)).toBeFocused();
  await saisie(page).fill('courrier');
  const options = page.getByRole('listbox', { name: 'Commandes' }).getByRole('option');
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'false');
  await page.keyboard.press('ArrowUp');
  await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');
  await saisie(page).fill('plan de classement');
  await expect(options.first()).toContainText('Plan de classement');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL((u) => u.pathname === '/admin/classification-plans');
  await expect(saisie(page)).toBeHidden();
});

test('TRV-13 palette : Échap ferme et rend le focus au déclencheur', async ({ page }) => {
  await page.goto('/dashboards');
  await expect(userMenu(page)).toBeVisible();
  const declencheur = page.getByRole('button', { name: 'Aller à un écran (Ctrl+K)' });
  await declencheur.focus();
  await page.keyboard.press('Control+k');
  await expect(saisie(page)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(saisie(page)).toBeHidden();
  await expect(declencheur).toBeFocused();
});

test('TRV-14 retour arrière et avance du navigateur', async ({ page }) => {
  await page.goto('/dashboards');
  await expect(userMenu(page)).toBeVisible();
  await allerPar(page, 'plan de classement');
  await expect(page).toHaveURL((u) => u.pathname === '/admin/classification-plans');
  await allerPar(page, 'suivi des courriers');
  await expect(page).toHaveURL((u) => u.pathname === '/courriers/suivi');

  await page.goBack();
  await expect(page).toHaveURL((u) => u.pathname === '/admin/classification-plans');
  await expect(ariane(page)).toHaveText('Plan de classement');
  await page.goBack();
  await expect(page).toHaveURL((u) => u.pathname === '/dashboards');
  await expect(ariane(page)).toHaveText('Tableaux de bord');
  await page.goForward();
  await expect(page).toHaveURL((u) => u.pathname === '/admin/classification-plans');
  await expect(ariane(page)).toHaveText('Plan de classement');
});

test('TRV-15 adresse inconnue : écran « not-found » et retour à l’accueil', async ({ page }) => {
  await page.goto('/trv-page-inconnue');
  await expect(page.getByText('Cette page n’existe pas')).toBeVisible();
  const retour = page.getByRole('link', { name: 'Retour à l’accueil' });
  await expect(retour).toHaveAttribute('href', '/');
  await retour.click();
  await expect(page).toHaveURL((u) => u.pathname === '/dashboards');
  await expect(page.getByText('Cette page n’existe pas')).toHaveCount(0);
});
