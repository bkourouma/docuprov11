/** Journal d'audit de la plateforme. */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test, uniq } from '../../fixtures';
import { setTenantSuspended } from './_helpers';

/** Les codes d'action (`tenant.suspend`) sont affichés tels quels : ce ne sont pas des clés oubliées. */
const ACTION_CODES = [/^[a-z_]+(\.[a-z_]+)+$/];

async function filterByTenant(page: Page, tenantId: number): Promise<void> {
  await page.getByLabel('Numéro du tenant').fill(String(tenantId));
  await page.getByRole('button', { name: 'Filtrer', exact: true }).click();
}

test('PLA-49 journal : un détail long ne fait déborder aucune largeur', async ({ newTenant, openPage, operatorApi }) => {
  const tenant = await newTenant();
  const root = await operatorApi.post<{ connectorRootId: number }>('platform/connector-roots', {
    tenantId: tenant.tenantId,
    kind: 'folder',
    value: `/srv/e2e-plateforme/${uniq('long')}/${'dossier'.repeat(90)}`,
  });
  try {
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
    ]) {
      const page = await openPage({ as: 'operator', viewport, path: '/platform/audit' });
      await filterByTenant(page, tenant.tenantId);
      const row = page.getByRole('row').filter({ hasText: 'connector_root.create' });
      await expect(row).toBeVisible();
      await expect(page.getByRole('row').filter({ hasText: 'tenant.suspend' })).toHaveCount(0);
      await row.locator('button.ant-table-row-expand-icon').click();
      const details = page.locator('pre');
      await expect(details).toBeVisible();
      await inspecterEcran(page, `PLA-49 detail long ${viewport.width}`, { ignorer: ACTION_CODES });

      const excess = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(excess, `page en ${viewport.width} px`).toBeLessThanOrEqual(1);
      const box = (await details.boundingBox())!;
      expect(box.x + box.width, `détail déplié en ${viewport.width} px`).toBeLessThanOrEqual(viewport.width + 1);
    }
  } finally {
    await operatorApi.del(`platform/connector-roots/${root.connectorRootId}`);
  }
});

test('PLA-50 les actions d’une organisation sont journalisées et filtrables', async ({
  newTenant,
  openPage,
  operatorApi,
}) => {
  const tenant = await newTenant();
  const reason = `Audit ${tenant.slug}`;
  await setTenantSuspended(operatorApi, tenant.tenantId, true, reason);
  await setTenantSuspended(operatorApi, tenant.tenantId, false, `Reprise ${tenant.slug}`);

  const page = await openPage({ as: 'operator', path: '/platform/audit' });
  await expect(page.getByRole('heading', { level: 1, name: 'Journal' })).toBeVisible();
  await filterByTenant(page, tenant.tenantId);
  await expect(page.getByText('tenant.suspend', { exact: true })).toBeVisible();
  await expect(page.getByText('tenant.reactivate', { exact: true })).toBeVisible();
  await expect(page.getByText(reason)).toBeVisible();
  await inspecterEcran(page, 'PLA-50 journal filtre', { ignorer: ACTION_CODES });

  await page.getByLabel('Code de l’action').fill('tenant.suspend');
  await page.getByRole('button', { name: 'Filtrer', exact: true }).click();
  await expect(page.getByText('tenant.suspend', { exact: true })).toBeVisible();
  await expect(page.getByText('tenant.reactivate', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: 'Réinitialiser les filtres' }).click();
  await expect(page.getByLabel('Numéro du tenant')).toHaveValue('');
});

test('PLA-51 journal : filtre invalide et résultat vide', async ({ openPage }) => {
  const page = await openPage({ as: 'operator', path: '/platform/audit' });
  await page.getByLabel('Numéro du tenant').fill('-3');
  await page.getByRole('button', { name: 'Filtrer', exact: true }).click();
  await expect(page.getByText('Le numéro du tenant doit être un entier positif.')).toBeVisible();

  await page.getByLabel('Numéro du tenant').fill('2000000000');
  await page.getByRole('button', { name: 'Filtrer', exact: true }).click();
  await expect(page.getByText('Aucune entrée ne correspond à ces filtres.')).toBeVisible();
  await inspecterEcran(page, 'PLA-51 journal vide', { ignorer: ACTION_CODES });
});
