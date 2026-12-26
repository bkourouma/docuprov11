/**
 * GED-93 et GED-94 — Connecteurs : synchronisation suivie à l'écran, boutons après actions répétées.
 *
 * Dossier surveillé temporaire sous la racine autorisée ; la passe est traitée par le worker de la pile.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { asT4, isApiCall } from '../_helpers/ia';
import { createFilesystemConnector, makeWatchedDir } from '../_helpers/connecteurs';

/** Aucun bouton ne garde un état de chargement (classe Ant Design ni icône restée en place). */
async function expectNoButtonLoading(page: Page): Promise<void> {
  await expect(page.locator('.ant-btn-loading')).toHaveCount(0);
  await expect(page.locator('button .anticon-loading')).toHaveCount(0);
}

test.describe('Connecteurs — à l’écran', () => {
  test('GED-93 « Synchroniser maintenant » : la passe puis le fichier apparaissent sans recharger', async ({
    page,
    api,
    uniq,
  }) => {
    test.slow();
    expect(process.env.E2E_WORKER, 'le worker BullMQ de la pile doit tourner (E2E_WORKER=1)').toBe(
      '1',
    );
    const watched = await makeWatchedDir({ 'releve-e2e.txt': `Relevé de test ${uniq('ecr')}` });
    try {
      const c = await createFilesystemConnector(asT4(api), {
        label: uniq('Synchro écran E2E'),
        rootPath: watched.dir,
        mode: 1,
      });
      await page.goto(`/connecteurs/${c.gedSourceConnectorId}`);
      await expect(page.getByText('Aucune synchronisation', { exact: true })).toBeVisible();

      const sync = page.getByRole('button', { name: /Synchroniser maintenant/ });
      await sync.click();
      await expect(
        page.locator('.ant-message').getByText(`Synchronisation de « ${c.label} » terminée.`),
      ).toBeVisible({ timeout: 60_000 });
      const runs = page.getByRole('tabpanel', { name: 'Synchronisations' });
      await expect(runs.getByRole('row').filter({ hasText: 'Réussie' })).toHaveCount(1);
      await expect(sync).toBeEnabled();
      await expectNoButtonLoading(page);

      await page.getByRole('tab', { name: 'Éléments et provenance' }).click();
      await expect(
        page
          .getByRole('tabpanel', { name: 'Éléments et provenance' })
          .getByRole('row')
          .filter({ hasText: 'releve-e2e.txt' }),
      ).toBeVisible();
    } finally {
      await watched.cleanup();
    }
  });

  test('GED-95 à 390 px, le libellé du connecteur reste lisible et s’ouvre d’un toucher', async ({
    api,
    openPage,
    uniq,
  }) => {
    const watched = await makeWatchedDir();
    try {
      const c = await createFilesystemConnector(asT4(api), {
        label: uniq('Étroit E2E'),
        rootPath: watched.dir,
      });
      const page = await openPage({ path: '/connecteurs', viewport: { width: 390, height: 844 } });
      // Une colonne figée par-dessus le libellé intercepterait le clic.
      await page.getByRole('link', { name: c.label }).click({ timeout: 5_000 });
      await expect(page).toHaveURL(new RegExp(`/connecteurs/${c.gedSourceConnectorId}$`));
    } finally {
      await watched.cleanup();
    }
  });

  test('GED-94 actions répétées sur la fiche et la liste : aucun bouton ne reste en chargement', async ({
    page,
    api,
    uniq,
  }) => {
    test.slow();
    const watched = await makeWatchedDir();
    try {
      const c = await createFilesystemConnector(asT4(api), {
        label: uniq('Répétition E2E'),
        rootPath: watched.dir,
      });
      const base = `/ged/connectors/${c.gedSourceConnectorId}`;

      await page.goto(`/connecteurs/${c.gedSourceConnectorId}`);
      const test_ = page.getByRole('button', { name: /Tester$/ });
      for (let i = 0; i < 3; i += 1) {
        const done = page.waitForResponse(isApiCall('POST', `${base}/test`));
        await test_.click();
        await done;
        await expect(test_).toHaveAccessibleName('Tester');
        await expectNoButtonLoading(page);
      }
      for (let i = 0; i < 2; i += 1) {
        await page.getByRole('button', { name: 'Désactiver', exact: true }).click();
        const off = page.waitForResponse(isApiCall('POST', `${base}/deactivate`));
        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Désactiver', exact: true })
          .click();
        await off;
        await expect(page.getByRole('dialog')).toBeHidden();
        const on = page.waitForResponse(isApiCall('POST', `${base}/activate`));
        await page.getByRole('button', { name: 'Activer', exact: true }).click();
        await on;
        await expect(page.getByRole('button', { name: 'Désactiver', exact: true })).toBeVisible();
        await expectNoButtonLoading(page);
      }

      await page.goto('/connecteurs');
      const row = page.getByRole('row').filter({ hasText: c.label });
      const more = row.getByRole('button', { name: `Plus d’actions pour ${c.label}`, exact: true });
      for (let i = 0; i < 3; i += 1) {
        await more.click();
        const done = page.waitForResponse(isApiCall('POST', `${base}/test`));
        await page.getByRole('menuitem', { name: 'Tester', exact: true }).click();
        await done;
        await expect(more).toHaveAccessibleName(`Plus d’actions pour ${c.label}`);
        await expectNoButtonLoading(page);
      }
      for (let i = 0; i < 2; i += 1) {
        await more.click();
        await page.getByRole('menuitem', { name: 'Désactiver', exact: true }).click();
        const off = page.waitForResponse(isApiCall('POST', `${base}/deactivate`));
        await page
          .getByRole('dialog')
          .getByRole('button', { name: 'Désactiver', exact: true })
          .click();
        await off;
        await expect(page.getByRole('dialog')).toBeHidden();
        // La ligne change de bouton principal : « Tester » quand le connecteur est inactif.
        await expect(row.getByRole('button', { name: `Tester — ${c.label}` })).toBeVisible();
        await expectNoButtonLoading(page);
        await more.click();
        const on = page.waitForResponse(isApiCall('POST', `${base}/activate`));
        await page.getByRole('menuitem', { name: 'Activer', exact: true }).click();
        await on;
        await expect(
          row.getByRole('button', { name: `Synchroniser maintenant — ${c.label}` }),
        ).toBeEnabled();
        await expectNoButtonLoading(page);
      }
    } finally {
      await watched.cleanup();
    }
  });
});
