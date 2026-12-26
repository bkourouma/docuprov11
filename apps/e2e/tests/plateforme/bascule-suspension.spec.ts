/** Compte présent dans deux organisations, suspension et réactivation. */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test, type E2EFixtures } from '../../fixtures';
import { createApiClient, createSharedAccount } from '../../support';
import { expectRefusal, setTenantSuspended } from './_helpers';

const SUSPENDED = "L'accès de votre organisation est suspendu.";

async function submitLogin(page: Page, username: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.locator('input[autocomplete="username"]').fill(username);
  await page.locator('input[autocomplete="current-password"]').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

const switcher = (page: Page, current: string) =>
  page.getByRole('button', { name: `Changer d’organisation : ${current}` });

/** Un même compte administrateur dans deux organisations propres au test. */
async function twoTenantAccount(newTenant: E2EFixtures['newTenant'], mails: E2EFixtures['mails']) {
  const first = await newTenant();
  const second = await newTenant();
  const admins = [await createApiClient({ token: first.token }), await createApiClient({ token: second.token })];
  try {
    return { ...(await createSharedAccount(admins, mails)), first, second };
  } finally {
    await Promise.all(admins.map((admin) => admin.dispose()));
  }
}

test('PLA-35 deux organisations : choix à la connexion puis bascule', async ({ newTenant, mails, openPage }) => {
  const account = await twoTenantAccount(newTenant, mails);
  const page = await openPage({ as: 'anonymous' });

  await submitLogin(page, account.email, account.password);
  await expect(page.getByRole('heading', { name: 'Choisissez une organisation' })).toBeVisible();
  await page.getByRole('button').filter({ hasText: account.first.name }).click();
  await expect(switcher(page, account.first.name)).toBeVisible();

  await switcher(page, account.first.name).click();
  // La bascule recharge le document, et l’adresse est déjà /dashboards : attendre le rechargement.
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('menuitem').filter({ hasText: account.second.name }).click(),
  ]);
  await expect(page).toHaveURL(/\/dashboards/);
  await expect(switcher(page, account.second.name)).toBeVisible();
});

test('PLA-40 suspendre depuis la fiche : motif, historique et connexion refusée', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const reason = `Contrat à revoir ${tenant.slug}`;
  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await operator.getByRole('button', { name: 'Suspendre', exact: true }).click();
  const dialog = operator.getByRole('dialog', { name: 'Suspendre ce tenant' });
  const confirm = dialog.getByRole('button', { name: 'Suspendre l’accès' });
  await dialog.getByLabel('Motif').fill('ab');
  await dialog.getByLabel('Motif').blur();
  await expect(dialog.getByText('Le motif doit contenir au moins 3 caractères.')).toBeVisible();
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Motif').fill(reason);
  await dialog.getByRole('checkbox', { name: 'Je confirme la suspension de l’accès de tous les collaborateurs.' }).check();
  await inspecterEcran(operator, 'PLA-40 fenetre de suspension');
  await confirm.click();
  await expect(operator.getByText('Tenant suspendu.')).toBeVisible();
  await expect(operator.getByText(reason)).toBeVisible();
  await inspecterEcran(operator, 'PLA-40 fiche suspendue');

  const anonymous = await createApiClient();
  await expectRefusal(await anonymous.raw.post('auth/login', { ...tenant.admin }), 403, 'TENANT_SUSPENDED');
  await anonymous.dispose();
  const page = await openPage({ as: 'anonymous' });
  await submitLogin(page, tenant.admin.username, tenant.admin.password);
  await expect(page.getByRole('alert').filter({ hasText: SUSPENDED })).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await inspecterEcran(page, 'PLA-40 connexion refusee', { ignorer: [/^403 POST \/api\/auth\/login$/] });
});

test('PLA-41 une session déjà ouverte est fermée par la suspension', async ({ newTenant, openPage, operatorApi }) => {
  test.setTimeout(150_000);
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/admin/organisation' });
  await expect(page.getByRole('heading', { level: 1, name: 'Organisation' })).toBeVisible();

  await setTenantSuspended(operatorApi, tenant.tenantId, true);
  // Le produit annonce une prise d'effet en moins d'une minute : on recharge jusqu'à la sortie.
  await expect(async () => {
    await page.goto('/admin/organisation');
    await expect(page).toHaveURL(/\/login/, { timeout: 5_000 });
  }).toPass({ timeout: 75_000 });
  await expect(page.getByText(SUSPENDED)).toBeVisible();
  await inspecterEcran(page, 'PLA-41 session fermee', { ignorer: [/^(401|403) /] });
});

test('PLA-42 réactiver depuis la fiche : l’accès revient', async ({ newTenant, openPage, operatorApi }) => {
  const tenant = await newTenant();
  await setTenantSuspended(operatorApi, tenant.tenantId, true);

  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await operator.getByRole('button', { name: 'Réactiver', exact: true }).click();
  const dialog = operator.getByRole('dialog', { name: 'Réactiver ce tenant' });
  await dialog.getByLabel('Motif').fill('Situation régularisée');
  await dialog.getByRole('button', { name: 'Réactiver l’accès' }).click();
  await expect(operator.getByText('Tenant réactivé.')).toBeVisible();
  await inspecterEcran(operator, 'PLA-42 fiche reactivee');

  const page = await openPage({ as: 'anonymous' });
  await submitLogin(page, tenant.admin.username, tenant.admin.password);
  await expect(page).not.toHaveURL(/\/login/);
});

test('PLA-43 une organisation suspendue sur deux : avis et entrée dans l’organisation active', async ({
  newTenant,
  mails,
  openPage,
  operatorApi,
}) => {
  const account = await twoTenantAccount(newTenant, mails);
  await setTenantSuspended(operatorApi, account.second.tenantId, true);

  const page = await openPage({ as: 'anonymous' });
  await submitLogin(page, account.email, account.password);
  await expect(page).not.toHaveURL(/\/login/);
  await expect(page.getByText("L'accès à certaines de vos organisations est suspendu.")).toBeVisible();
  await expect(
    page.getByText(`Organisations suspendues : ${account.second.name}. Vous êtes entré dans une organisation active.`),
  ).toBeVisible();
  await inspecterEcran(page, 'PLA-43 avis de suspension');
});
