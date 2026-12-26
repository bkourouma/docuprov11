/**
 * Écran de connexion, étape de changement de mot de passe imposé, session par jeton et navigation.
 *
 * Pourquoi pas le fixture `loginAs` ? Il ne connaît pas (en phase A) l'étape de changement imposé
 * à la première connexion : ces aides pilotent le formulaire elles-mêmes et laissent le test
 * vérifier où l'on arrive.
 *
 * Libellés lus dans `apps/web/app/login/page.tsx`, `login/FirstLoginStep.tsx`,
 * `components/AuthShell.tsx` (rail des modules et panneau) et `components/UserMenu.tsx`.
 */
import {
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';

/** Échappe une chaîne pour l'insérer dans une RegExp (identifiants produits par `uniq`). */
export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Champs et bouton de l'écran de connexion. */
export function loginForm(page: Page) {
  return {
    username: page.getByLabel("Nom d'utilisateur", { exact: true }),
    password: page.getByLabel('Mot de passe', { exact: true }),
    submit: page.getByRole('button', { name: 'Se connecter' }),
  };
}

/** Ouvre /login, saisit les identifiants et valide. N'attend AUCUNE destination. */
export async function submitLogin(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/login');
  const f = loginForm(page);
  await f.username.fill(username);
  await f.password.fill(password);
  await f.submit.click();
}

/** Étape imposée de première connexion (`FirstLoginStep`). */
export function firstLoginStep(page: Page) {
  return {
    heading: page.getByRole('heading', { name: 'Changez votre mot de passe', exact: true }),
    newPassword: page.getByLabel('Nouveau mot de passe', { exact: true }),
    confirm: page.getByLabel('Confirmer le nouveau mot de passe', { exact: true }),
    submit: page.getByRole('button', { name: 'Valider et continuer' }),
    cancel: page.getByRole('button', { name: 'Utiliser un autre compte' }),
  };
}

/** Remplit et valide l'étape de changement imposé, puis attend l'arrivée dans l'application. */
export async function completeFirstLogin(
  page: Page,
  newPassword: string,
  // Un compte sans menu (le cas par défaut de createUser) arrive sur son profil.
  arrivee: RegExp = /\/workflows\/boite$/,
): Promise<void> {
  const step = firstLoginStep(page);
  await expect(step.heading).toBeVisible();
  await step.newPassword.fill(newPassword);
  await step.confirm.fill(newPassword);
  const changed = page.waitForResponse(
    (r) => r.url().endsWith('/api/auth/change-password') && r.request().method() === 'POST',
  );
  await step.submit.click();
  expect((await changed).status()).toBe(200);
  await expect(page).toHaveURL(arrivee);
}

/** Jeton de session lu dans le navigateur (`localStorage['token']`). */
export function storedToken(page: Page): Promise<string | null> {
  return page.evaluate(() => window.localStorage.getItem('token'));
}

/**
 * Nouveau contexte navigateur dont la session est le jeton fourni (posé dans `localStorage` de
 * l'origine de l'application), ou sans session si `token` est `null`.
 */
export async function contextWithToken(
  browser: Browser,
  baseURL: string | undefined,
  token: string | null,
): Promise<{ context: BrowserContext; page: Page }> {
  if (!baseURL) throw new Error('baseURL requis pour poser le jeton sur la bonne origine');
  const origin = new URL(baseURL).origin;
  const context = await browser.newContext({
    baseURL,
    storageState: {
      cookies: [],
      origins: token ? [{ origin, localStorage: [{ name: 'token', value: token }] }] : [],
    },
  });
  return { context, page: await context.newPage() };
}

/** Navigation desktop (`<aside class="da-nav">` de `AuthShell` : rail des modules et panneau). */
export function sidebar(page: Page): Locator {
  return page.locator('aside.da-nav');
}

/** Bouton du menu utilisateur, au pied du rail (son nom accessible porte le nom du compte). */
export function userMenuButton(page: Page): Locator {
  return page.getByRole('button', { name: /^Menu utilisateur/ });
}

/**
 * Écrans VISIBLES dans la navigation, par module : `{ 'Docu-Archives': ['Tableaux de bord', …] }`.
 *
 * Le rail porte un bouton par module accessible ; un clic affiche ses écrans dans le panneau (et le
 * rouvre s'il est replié, cas par défaut sous 1300 px de large) sans naviguer. Les titres de groupe
 * du panneau ne sont pas des `menuitem`.
 */
export async function visibleMenus(page: Page): Promise<Record<string, string[]>> {
  // Profil chargé : le menu utilisateur porte le nom du compte, les droits sont donc connus.
  await expect(
    page.getByRole('button', { name: /^Menu utilisateur : (?!—)/ }),
  ).toBeVisible();
  const buttons = page
    .getByRole('navigation', { name: 'Modules', exact: true })
    .locator('button.da-rail-btn');
  await expect(buttons.first()).toBeVisible();
  const result: Record<string, string[]> = {};
  for (let i = 0; i < (await buttons.count()); i += 1) {
    const button = buttons.nth(i);
    // `title` = libellé complet du module, sans compteur.
    const name = (await button.getAttribute('title')) ?? '';
    await button.click();
    const panel = page.getByRole('navigation', { name, exact: true });
    const items = panel.getByRole('menuitem');
    await expect(items.first()).toBeVisible();
    result[name] = (await items.allInnerTexts()).map((s) => s.trim());
  }
  return result;
}

/** Ouvre le menu utilisateur et clique « Déconnexion ». */
export async function logoutFromTopBar(page: Page): Promise<void> {
  await userMenuButton(page).click();
  await page.getByRole('menuitem', { name: 'Déconnexion' }).click();
}
