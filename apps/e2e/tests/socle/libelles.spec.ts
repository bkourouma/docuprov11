/**
 * Champs de formulaire atteints par leur libellé (SOC-98) : ce que lit un lecteur d'écran.
 */
import { test, expect } from '../../fixtures';
import { createUser, loginToken } from './_helpers/accounts';
import { contextWithToken } from './_helpers/session';

test('SOC-98 profil : identité et preuve d’adresse remplies par leur libellé', async ({
  browser,
  baseURL,
  api,
  uniq,
}) => {
  // Identifiant libre (pas une adresse) : seul cas où le bloc de preuve d'adresse apparaît.
  const user = await createUser(api, { username: uniq('soc98') });
  const { accessToken } = await loginToken(user.username, user.password);
  const { context, page } = await contextWithToken(browser, baseURL, accessToken);
  try {
    await page.goto('/profil');

    const firstName = page.getByLabel('Prénom', { exact: true });
    await firstName.fill('Awa');
    await expect(firstName).toHaveValue('Awa');
    const lastName = page.getByLabel('Nom de famille', { exact: true });
    await lastName.fill('Traoré');
    await expect(lastName).toHaveValue('Traoré');

    const proof = page
      .locator('.ant-card')
      .filter({ has: page.getByText('Prouver mon adresse e-mail', { exact: true }) });
    const email = proof.getByLabel('Adresse e-mail', { exact: true });
    await email.fill('awa@exemple.test');
    await expect(email).toHaveValue('awa@exemple.test');
    const password = proof.getByLabel('Mot de passe actuel', { exact: true });
    await password.fill(user.password);
    await expect(password).toHaveValue(user.password);
  } finally {
    await context.close();
  }
});

test('SOC-98 galerie du design : champs atteints par leur libellé', async ({ page }) => {
  await page.goto('/design');

  const saisie = page.getByLabel('Saisie', { exact: true });
  await saisie.fill('essai');
  await expect(saisie).toHaveValue('essai');

  const objet = page.getByLabel('Objet du courrier', { exact: true });
  await objet.fill('Demande fictive');
  await expect(objet).toHaveValue('Demande fictive');

  await page.getByLabel('Type de document', { exact: true }).click();
  await page.locator('.ant-select-item-option').filter({ hasText: 'Contrat' }).click();
  await expect(page.locator('.ant-select-selection-item').filter({ hasText: 'Contrat' })).toBeVisible();

  const date = page.getByLabel('Date du courrier', { exact: true });
  await date.fill('15/03/2026');
  await date.press('Enter');
  await expect(date).toHaveValue('15/03/2026');
});

test('SOC-98 confidentialité des utilisateurs : cases de sélection nommées', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const user = await createUser(api, { username: uniq('soc98') });
  const page = await openPage({ as: tenant, path: '/admin/securite/confidentialite-utilisateurs' });

  const row = page.getByRole('row').filter({ hasText: user.username });
  const box = row.getByLabel(/^Sélectionner /);
  await box.check();
  await expect(box).toBeChecked();

  // En-tête visible : le tableau répète ce libellé dans sa ligne de mesure, masquée.
  const all = page.locator('thead').getByLabel('Sélectionner tous les comptes de la page', { exact: true });
  await all.check();
  await expect(all).toBeChecked();
});
