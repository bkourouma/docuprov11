/**
 * Smoke — l'application s'ouvre dans ses quatre langues, l'arabe de droite à gauche.
 */
import { expect, inspecterEcran, test, type Langue } from '../../fixtures';

const LANGUES: Array<{ id: string; langue: Langue; connexion: string; dir: 'ltr' | 'rtl' }> = [
  { id: 'SMK-30', langue: 'fr', connexion: 'Se connecter', dir: 'ltr' },
  { id: 'SMK-31', langue: 'en', connexion: 'Sign in', dir: 'ltr' },
  { id: 'SMK-32', langue: 'es', connexion: 'Iniciar sesión', dir: 'ltr' },
  { id: 'SMK-33', langue: 'ar', connexion: 'تسجيل الدخول', dir: 'rtl' },
];

for (const { id, langue, connexion, dir } of LANGUES) {
  test.describe(`langue ${langue}`, () => {
    test.use({ langue });

    test(`${id} connexion et tableau de bord en « ${langue} »`, async ({ page, openPage }) => {
      const login = await openPage({ as: 'anonymous', path: '/login' });
      await expect(login.locator('html')).toHaveAttribute('lang', new RegExp(`^${langue}`));
      await expect(login.locator('html')).toHaveAttribute('dir', dir);
      await expect(login.getByRole('button', { name: connexion })).toBeVisible();
      await inspecterEcran(login, `${id} connexion ${langue}`);

      await page.goto('/dashboards');
      await expect(page.locator('html')).toHaveAttribute('dir', dir);
      await expect(page.locator('.da-page')).toBeVisible();
      const report = await inspecterEcran(page, `${id} tableau de bord ${langue}`);
      expect(report.langue.slice(0, 2)).toBe(langue);
      expect(report.textesNonTraduits).toEqual([]);
    });
  });
}
