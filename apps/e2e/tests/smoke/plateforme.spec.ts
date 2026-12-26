/**
 * Smoke — multi-tenant : console de l'exploitant, second espace, choix de l'organisation à la
 * connexion, changement de mot de passe imposé.
 */
import {
  expect,
  inspecterEcran,
  MAIN_TENANT,
  SECOND_ADMIN_PASSWORD,
  SECOND_ADMIN_USER,
  SECOND_TENANT,
  test,
  userMenu,
} from '../../fixtures';

test('SMK-20 exploitant : connexion par l’écran, puis chaque page de la console', async ({
  openPage,
  loginAsOperator,
}) => {
  const page = await openPage({ as: 'anonymous' });
  await loginAsOperator(page);
  await expect(page.getByRole('heading', { name: 'Tenants' })).toBeVisible();
  // La liste est paginée et d'autres tests ouvrent des organisations : chacune est cherchée par son
  // nom (la recherche porte sur le nom, pas sur l'identifiant).
  const recherche = page.getByRole('searchbox', { name: 'Rechercher par nom' });
  for (const tenant of [SECOND_TENANT, MAIN_TENANT]) {
    await recherche.fill(tenant.name);
    await recherche.press('Enter');
    await expect(page.getByRole('cell', { name: tenant.slug, exact: true })).toBeVisible();
  }
  await inspecterEcran(page, 'SMK-20 console tenants');

  const nav = page.getByRole('navigation', { name: 'Navigation de la console' });
  for (const [link, path] of [
    ['Exploitants', '/platform/operators'],
    ['Racines de connecteurs', '/platform/connector-roots'],
    ['Journal', '/platform/audit'],
  ] as const) {
    await nav.getByRole('link', { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(path));
    // Journal : le tableau peut dépasser la largeur de l'écran quand un détail est long.
    await inspecterEcran(
      page,
      `SMK-20 console ${link}`,
      link === 'Journal' ? { ignorer: [/^débordement horizontal/] } : {},
    );
  }
});

test('SMK-21 la console exploitant est fermée à l’administrateur d’un espace', async ({
  page,
  api,
}) => {
  await page.goto('/platform/tenants');
  await expect(
    page.getByText('Cette zone est réservée aux exploitants de la plateforme.'),
  ).toBeVisible();
  expect((await api.raw.get('platform/tenants')).status()).toBe(403);
});

test('SMK-22 second espace : son administrateur entre par l’écran et ne voit pas le premier', async ({
  openPage,
  loginAs,
  api,
  secondApi,
  secondTenant,
}) => {
  const page = await openPage({ as: 'anonymous' });
  await loginAs(page, SECOND_ADMIN_USER, SECOND_ADMIN_PASSWORD);
  await expect(page).toHaveURL(/\/dashboards/);
  await inspecterEcran(page, 'SMK-22 second espace');

  const tenantOf = async (client: typeof api) =>
    (await client.get<{ tenant: { tenantId: number } }>('auth/me')).tenant.tenantId;
  expect(await tenantOf(api)).toBe(MAIN_TENANT.tenantId);
  expect(await tenantOf(secondApi)).toBe(secondTenant.tenantId);
  const users = async (client: typeof api) => JSON.stringify(await client.get('users'));
  expect(await users(secondApi)).toContain(SECOND_ADMIN_USER);
  expect(await users(api)).not.toContain(SECOND_ADMIN_USER);
});

test('SMK-23 compte membre de deux organisations : choix à la connexion', async ({
  openPage,
  loginAs,
  sharedAccount,
}) => {
  const account = await sharedAccount();
  const page = await openPage({ as: 'anonymous' });
  await loginAs(page, account.email, account.password, { tenant: SECOND_TENANT.name });
  await expect(page).toHaveURL(/\/dashboards/);
  await expect(userMenu(page)).toBeVisible();
  await inspecterEcran(page, 'SMK-23 organisation choisie');
});

test('SMK-24 espace propre au test : ouvert par l’exploitant, page de son administrateur', async ({
  newTenant,
  openPage,
}) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/dashboards' });
  await expect(userMenu(page)).toBeVisible();
  await inspecterEcran(page, 'SMK-24 espace neuf');
});
