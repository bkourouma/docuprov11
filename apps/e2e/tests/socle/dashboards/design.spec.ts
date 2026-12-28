import { test, expect } from '../../../fixtures';

/**
 * Galerie du design system (`/design`) : écran de vérification de la refonte, hors navigation,
 * sans appel de données propre (SOC-96).
 */
test('SOC-96 la galerie du design system s’ouvre par son adresse et affiche ses sections', async ({
  page,
}) => {
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));

  await page.goto('/design');
  await expect(page.getByRole('heading', { name: 'Design system Registre', exact: true })).toBeVisible();
  for (const section of [
    'Palette (thème clair — les valeurs sombres sont dans colorsDark)',
    'Typographie — Archivo',
    'Signatures du thème',
    'Tables — deux densités (§4.4)',
  ]) {
    await expect(page.getByText(section, { exact: true })).toBeVisible();
  }
  expect(erreurs, 'exceptions non rattrapées').toEqual([]);
});
