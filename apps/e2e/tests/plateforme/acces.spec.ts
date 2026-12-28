/** Refus d'accès, à l'écran et par l'API. */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test } from '../../fixtures';
import { createApiClient, loginApi } from '../../support';
import { createMember, expectRefusal, MEMBER_PASSWORD } from './_helpers';

const DENIED = 'Cette zone est réservée aux exploitants de la plateforme.';

const CONSOLE_PATHS = [
  '/platform',
  '/platform/tenants',
  '/platform/tenants/nouveau',
  '/platform/tenants/1',
  '/platform/tenants/1/ai',
  '/platform/operators',
  '/platform/connector-roots',
  '/platform/audit',
];

/** Appels à l'API de plateforme partis de la page. */
function platformCalls(page: Page): string[] {
  const calls: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/platform')) calls.push(`${request.method()} ${pathname}`);
  });
  return calls;
}

test('PLA-57 un administrateur d’organisation n’ouvre aucun écran de la console', async ({ page }) => {
  test.slow();
  const calls = platformCalls(page);
  for (const path of CONSOLE_PATHS) {
    await page.goto(path);
    await expect(page.getByText(DENIED), path).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navigation de la console' }), path).toHaveCount(0);
    await inspecterEcran(page, `PLA-57 refus ${path}`, { ignorer: [/^403 GET \/api\//] });
    expect(calls, path).toEqual([]);
  }
});

test('PLA-72 sans session, chaque écran de la console mène à la connexion', async ({ openPage }) => {
  test.slow();
  const page = await openPage({ as: 'anonymous' });
  const calls = platformCalls(page);
  for (const path of CONSOLE_PATHS) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/login/);
    await expect(page.getByRole('button', { name: 'Se connecter' }), path).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Navigation de la console' }), path).toHaveCount(0);
    expect(calls, path).toEqual([]);
  }
});

test('PLA-58 API de plateforme refusée sans session d’exploitant', async ({ api }) => {
  const anonymous = await createApiClient();
  for (const path of ['platform/tenants', 'platform/operators', 'platform/connector-roots', 'platform/audit']) {
    await expectRefusal(await anonymous.raw.get(path), 401);
    await expectRefusal(await api.raw.get(path), 403, 'PLATFORM_TOKEN_REQUIRED');
  }
  await anonymous.dispose();
});

test('PLA-59 la session de plateforme n’ouvre pas les données d’une organisation', async ({ operatorApi }) => {
  for (const path of ['tenant/profile', 'scan-agent-keys', 'users']) {
    await expectRefusal(await operatorApi.raw.get(path), 403, 'TENANT_TOKEN_REQUIRED');
  }
});

test('PLA-70 un membre non administrateur n’administre pas l’organisation', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const username = await createMember(tenant);
  const token = await loginApi(username, MEMBER_PASSWORD);

  // Sans le menu dans son profil, la garde commune refuse avant l'écran ; l'écran lui-même a son
  // propre message pour un profil qui aurait le menu sans être administrateur.
  const expectDenied = async (): Promise<void> => {
    const refusal = page
      .getByText('Accès refusé. Votre niveau d’accès ne permet pas de consulter cet écran.')
      .or(page.getByText('Réservé aux administrateurs de l’organisation.'));
    await expect(refusal).toBeVisible();
    await expect(page.getByRole('button', { name: 'Enregistrer' })).toHaveCount(0);
    await expect(page.locator('#contenu').getByRole('textbox')).toHaveCount(0);
  };

  const page = await openPage({ as: { token }, path: '/admin/organisation' });
  await expectDenied();
  await inspecterEcran(page, 'PLA-70 organisation membre', { ignorer: [/^403 GET \/api\//] });
  await page.goto('/admin/organisation/ia');
  await expectDenied();
  await inspecterEcran(page, 'PLA-70 reglages IA membre', { ignorer: [/^403 GET \/api\//] });

  const member = await createApiClient({ token });
  for (const path of ['tenant/profile', 'scan-agent-keys']) {
    await expectRefusal(await member.raw.get(path), 403);
  }
  await member.dispose();
});
