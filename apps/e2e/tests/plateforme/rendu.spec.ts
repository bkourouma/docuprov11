/** Rendu des écrans de la console et de l'organisation : mise en page étroite, arabe, lisibilité. */
import { auditerAccessibilite, expect, test } from '../../fixtures';
import { createApiClient, createSharedAccount, loginApi } from '../../support';
import { openInvitedTenant, tenantIdentity } from './_helpers';

const PHONE = '+224 600 00 00 01';
const NARROW = { width: 390, height: 844 };

test('PLA-80 console à 390 px : la navigation tient en ligne, sous le titre', async ({ openPage }) => {
  const page = await openPage({ as: 'operator', viewport: NARROW, path: '/platform/tenants' });
  const nav = page.getByRole('navigation', { name: 'Navigation de la console' });
  const first = await nav.getByRole('link', { name: 'Tenants' }).boundingBox();
  const second = await nav.getByRole('link', { name: 'Exploitants' }).boundingBox();
  expect(Math.abs(first!.y - second!.y)).toBeLessThan(2);
});

test('PLA-81 en arabe, un numéro de téléphone reste écrit de gauche à droite', async ({ newTenant, openPage }) => {
  const tenant = await newTenant({ extra: { contactPhone: PHONE } });
  const operator = await openPage({ as: 'operator', langue: 'ar', path: `/platform/tenants/${tenant.tenantId}` });
  await expect(operator.locator('bdi[dir="ltr"]').filter({ hasText: PHONE })).toBeVisible();

  const admin = await openPage({ as: tenant, langue: 'ar', path: '/admin/organisation' });
  const field = admin.locator('input[type="tel"]');
  await expect(field).toHaveValue(PHONE);
  await expect(field).toHaveCSS('direction', 'ltr');
});

test('PLA-82 ouverture et fiche neuve : aucune violation d’accessibilité sérieuse', async ({ openPage, operatorApi }) => {
  const invited = await openInvitedTenant(operatorApi);
  const page = await openPage({ as: 'operator', path: '/platform/tenants/nouveau' });
  await expect(page.getByRole('button', { name: 'Ouvrir le tenant' })).toBeVisible();
  expect(await auditerAccessibilite(page)).toEqual([]);
  await page.goto(`/platform/tenants/${invited.tenantId}`);
  await expect(page.getByText('Aucune suspension.')).toBeVisible();
  expect(await auditerAccessibilite(page)).toEqual([]);
});

test('PLA-83 adresse refusée par le serveur : la phrase n’est écrite qu’une fois', async ({ openPage }) => {
  const { name, slug } = tenantIdentity();
  const page = await openPage({ as: 'operator', path: '/platform/tenants/nouveau' });
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill(name);
  await page.getByLabel('Identifiant court').fill(slug);
  await page.getByLabel('Nom de la personne invitée').fill('Aïssatou Essai');
  await page.getByLabel('Adresse e-mail de la personne invitée').fill(`a..b-${slug}@docupro-e2e.test`);
  await page.getByRole('button', { name: 'Ouvrir le tenant' }).click();
  await expect(page.getByText(/Adresse e-mail invalide/)).toHaveCount(1);
});

test('PLA-84 sélecteur d’organisation : la pastille est séparée du nom', async ({ newTenant, mails, openPage }) => {
  const first = await newTenant();
  const second = await newTenant();
  const admins = [await createApiClient({ token: first.token }), await createApiClient({ token: second.token })];
  const account = await createSharedAccount(admins, mails);
  await Promise.all(admins.map((admin) => admin.dispose()));
  const token = await loginApi(account.email, account.password, { tenantId: first.tenantId });
  const page = await openPage({ as: { token }, path: '/admin/organisation' });
  await page.getByRole('button', { name: `Changer d’organisation : ${first.name}` }).click();
  const badge = page.getByRole('menuitem').filter({ hasText: second.name }).locator('.ant-dropdown-menu-item-icon');
  await expect(badge).toHaveCSS('margin-right', '8px');
});

test('PLA-85 fiche en arabe à 390 px : le titre des administrateurs n’est pas tronqué', async ({ openPage, operatorApi }) => {
  const invited = await openInvitedTenant(operatorApi);
  const page = await openPage({ as: 'operator', langue: 'ar', viewport: NARROW, path: `/platform/tenants/${invited.tenantId}` });
  await expect(page.locator('.ant-card-head-title')).toHaveCount(3);
  const clipped = await page
    .locator('.ant-card-head-title')
    .evaluateAll((titles) => titles.filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent));
  expect(clipped).toEqual([]);
});

test('PLA-86 fiche à 390 px : aucun mot des libellés d’identité n’est coupé', async ({ openPage, newTenant }) => {
  // Des valeurs longues resserrent la colonne des libellés.
  const invited = await newTenant({
    extra: {
      legalName: 'Cabinet Diallo et Associés, société à responsabilité limitée de conseil juridique et fiscal de Conakry',
      contactEmail: 'contact@cabinet-diallo.test',
      contactPhone: PHONE,
      address: 'Quartier Almamya, immeuble Nimba, Kaloum, Conakry',
    },
  });
  const page = await openPage({ as: 'operator', viewport: NARROW, path: `/platform/tenants/${invited.tenantId}` });
  await expect(page.getByText(PHONE)).toBeVisible();
  // Un mot coupé occupe deux lignes : deux rectangles pour sa seule étendue de texte.
  const split = await page.locator('.ant-descriptions-item-label').evaluateAll((cells) =>
    cells.flatMap((cell) => {
      const found: string[] = [];
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const word of (node.textContent ?? '').matchAll(/[\p{L}]+/gu)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          if (range.getClientRects().length > 1) found.push(word[0]);
        }
      }
      return found;
    }),
  );
  expect(split).toEqual([]);
});
