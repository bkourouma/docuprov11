/** Liste, ouverture et fiche des organisations dans la console exploitant. */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test, type E2EFixtures } from '../../fixtures';
import { createApiClient } from '../../support';
import { mailedLink, MEMBER_PASSWORD, openInvitedTenant, setTenantSuspended, tenantIdentity } from './_helpers';

const operatorPage = (openPage: E2EFixtures['openPage'], path = '/platform/tenants') =>
  openPage({ as: 'operator', path });

async function openForm(openPage: E2EFixtures['openPage']): Promise<Page> {
  const page = await operatorPage(openPage);
  await page.getByRole('link', { name: 'Ouvrir un tenant' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Ouvrir un tenant' })).toBeVisible();
  return page;
}

const submit = (page: Page) => page.getByRole('button', { name: 'Ouvrir le tenant' }).click();

async function search(page: Page, text: string): Promise<void> {
  const box = page.getByLabel('Rechercher par nom');
  await box.fill(text);
  await box.press('Enter');
}

test('PLA-10 ouvrir une organisation avec invitation par e-mail', async ({ mails, openPage }) => {
  const { name, slug, adminEmail } = tenantIdentity();
  const page = await openForm(openPage);
  await inspecterEcran(page, 'PLA-10 ouvrir un tenant');
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(name);
  await page.getByLabel('Identifiant court').fill(slug);
  await page.getByRole('radio', { name: 'Invitation par e-mail' }).check();
  await page.getByLabel('Nom de la personne invitée').fill('Mariama Essai');
  await page.getByLabel('Adresse e-mail de la personne invitée').fill(adminEmail);
  await submit(page);

  await expect(page.getByText(`Le tenant « ${name} » est ouvert.`)).toBeVisible();
  await expect(page.getByText('L’invitation du premier compte administrateur a été envoyée.')).toBeVisible();
  expect((await mailedLink(mails, adminEmail, '/accept-invitation')).mail.subject).toBe(`Invitation à rejoindre ${name}`);
  await inspecterEcran(page, 'PLA-10 tenant ouvert');

  await page.getByRole('link', { name: 'Retour à la liste' }).click();
  await search(page, name);
  await expect(page.getByRole('row').filter({ hasText: slug })).toContainText('Actif');
  await inspecterEcran(page, 'PLA-10 liste des tenants');
});

test('PLA-11 ouvrir une organisation avec un compte direct : mot de passe montré une seule fois', async ({ openPage }) => {
  const { name, slug } = tenantIdentity();
  const login = `adm-${slug}`;
  const page = await openForm(openPage);
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(name);
  await page.getByLabel('Identifiant court').fill(slug);
  await page.getByRole('radio', { name: 'Compte direct avec mot de passe généré' }).check();
  await page.getByRole('textbox', { name: 'Identifiant', exact: true }).fill(login);
  await page.getByLabel('Prénom').fill('Sekou');
  await page.getByLabel('Nom de famille').fill('Essai');
  await submit(page);

  const reveal = page.getByRole('dialog', { name: 'Mot de passe provisoire' });
  await expect(reveal.getByText('Ce mot de passe ne sera plus jamais affiché. Transmettez-le par un canal sûr.')).toBeVisible();
  const password = await reveal.getByRole('textbox', { name: 'Mot de passe provisoire' }).inputValue();
  expect(password.length).toBeGreaterThanOrEqual(12);
  await inspecterEcran(page, 'PLA-11 mot de passe provisoire');
  const close = reveal.getByRole('button', { name: 'Fermer', exact: true }).last();
  await expect(close).toBeDisabled();
  await reveal.getByRole('checkbox', { name: 'J’ai noté le mot de passe' }).check();
  await close.click();
  await expect(reveal).toBeHidden();
  await expect(page.getByText('Le premier compte administrateur est créé.')).toBeVisible();

  const anonymous = await createApiClient();
  const session = await anonymous.post<{ mustChangePwd: boolean; tenant: { name: string } }>('auth/login', {
    username: login,
    password,
  });
  await anonymous.dispose();
  expect(session.mustChangePwd).toBe(true);
  expect(session.tenant.name).toBe(name);
  const member = await openPage({ as: 'anonymous' });
  await member.goto('/login');
  await member.locator('input[autocomplete="username"]').fill(login);
  await member.locator('input[autocomplete="current-password"]').fill(password);
  await member.getByRole('button', { name: 'Se connecter' }).click();
  // Mot de passe provisoire : le changement est imposé avant toute session.
  await expect(member.getByRole('heading', { name: 'Changez votre mot de passe' })).toBeVisible();
  expect(await member.evaluate(() => window.localStorage.getItem('token'))).toBeNull();
  await inspecterEcran(member, 'PLA-11 changement impose');
  await member.getByLabel(/^Nouveau mot de passe/).fill(MEMBER_PASSWORD);
  await member.getByLabel('Confirmer le nouveau mot de passe').fill(MEMBER_PASSWORD);
  await member.getByRole('button', { name: 'Valider et continuer' }).click();
  await expect(member).not.toHaveURL(/\/login/);
});

test('PLA-12 ouverture : erreurs de saisie signalées sous les champs', async ({ openPage }) => {
  const page = await openForm(openPage);
  await submit(page);
  await expect(page.getByText('Le nom doit contenir au moins 2 caractères.')).toBeVisible();
  await expect(page.getByText('Saisissez l’identifiant court.')).toBeVisible();

  await page.getByLabel('Identifiant court').fill('-Pas Valide-');
  await page.getByLabel('Pays (code à deux lettres)').fill('1');
  await page.getByRole('radio', { name: 'Invitation par e-mail' }).check();
  await page.getByLabel('Adresse e-mail de la personne invitée').fill('pas-une-adresse');
  await submit(page);
  await expect(
    page.getByText('Identifiant court invalide : minuscules, chiffres et tirets, sans tiret au début ni à la fin.'),
  ).toBeVisible();
  await expect(page.getByText('Saisissez un code pays à deux lettres (ex. GN).')).toBeVisible();
  await expect(page.getByText('Saisissez le nom de la personne invitée.')).toBeVisible();
  await expect(page.getByText('Cette adresse e-mail n’est pas valide.')).toBeVisible();
  await expect(page).toHaveURL(/\/platform\/tenants\/nouveau$/);
  await inspecterEcran(page, 'PLA-12 erreurs de saisie');
});

test('PLA-13 ouverture : nom ou identifiant court déjà pris', async ({ newTenant, openPage }) => {
  const existing = await newTenant();
  const other = tenantIdentity();
  const page = await openForm(openPage);
  await page.getByRole('radio', { name: 'Invitation par e-mail' }).check();
  await page.getByLabel('Nom de la personne invitée').fill('Doublon Essai');
  await page.getByLabel('Adresse e-mail de la personne invitée').fill(other.adminEmail);

  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(existing.name);
  await page.getByLabel('Identifiant court').fill(other.slug);
  await submit(page);
  await expect(page.getByText('Un tenant porte déjà ce nom.').first()).toBeVisible();

  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(other.name);
  await page.getByLabel('Identifiant court').fill(existing.slug);
  await submit(page);
  await expect(page.getByText('Un tenant porte déjà cet identifiant court.').first()).toBeVisible();
  await inspecterEcran(page, 'PLA-13 doublons', { ignorer: [/^409 POST \/api\/platform\/tenants$/] });
});

test('PLA-14 liste : recherche, filtre par état et liste vide', async ({ newTenant, openPage, operatorApi }) => {
  const tenant = await newTenant();
  // La racine de la console mène à la liste des tenants.
  const page = await operatorPage(openPage, '/platform');
  await expect(page).toHaveURL(/\/platform\/tenants$/);
  await search(page, tenant.name);
  const found = page.getByRole('row').filter({ hasText: tenant.slug });
  await expect(found).toContainText('Actif');

  const filterBy = async (label: string) => {
    // La valeur affichée recouvre le champ de saisie : on clique la liste déroulante entière.
    await page
      .locator('.ant-select')
      .filter({ has: page.getByRole('combobox', { name: 'Filtrer par état' }) })
      .click();
    await page.getByTitle(label, { exact: true }).last().click();
  };
  await filterBy('Suspendus');
  await expect(page.getByText('Aucun tenant ne correspond à ces critères.')).toBeVisible();
  await inspecterEcran(page, 'PLA-14 liste vide');
  await setTenantSuspended(operatorApi, tenant.tenantId, true);
  await filterBy('Actifs');
  await filterBy('Suspendus');
  await expect(found).toContainText('Suspendu');
});

test('PLA-15 fiche : consultation et modification de l’identité', async ({ openPage, operatorApi }) => {
  const tenant = await openInvitedTenant(operatorApi);
  const page = await operatorPage(openPage);
  await search(page, tenant.name);
  await page.getByRole('link', { name: tenant.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: tenant.name })).toBeVisible();

  await inspecterEcran(page, 'PLA-15 fiche du tenant');
  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.getByLabel('Raison sociale').fill(`${tenant.name} SARL`);
  await page.getByLabel('Pays (code à deux lettres)').fill('gn');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Identité enregistrée.')).toBeVisible();

  await page.reload();
  await expect(page.getByText(`${tenant.name} SARL`)).toBeVisible();
  await expect(page.getByText('GN', { exact: true })).toBeVisible();
  await inspecterEcran(page, 'PLA-15 identite modifiee');
});

test('PLA-16 fiche d’une organisation inexistante', async ({ openPage }) => {
  const page = await operatorPage(openPage, '/platform/tenants/2000000000');
  await expect(page.getByText('Ce tenant est introuvable.')).toBeVisible();
  await inspecterEcran(page, 'PLA-16 tenant introuvable', { ignorer: [/^404 /] });
  await page.getByRole('link', { name: 'Retour à la liste' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Tenants' })).toBeVisible();
});
