/**
 * GED — éditeur : boîte « Enregistrer une version » et menu « Plus » après des actions répétées, dont
 * un échec : aucun bouton ne reste en chargement (GED-89).
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { createSpaceAndDocument, openEditor, openMoreMenu, typeAtEnd } from '../_helpers/editeur';

async function expectNoSpinner(page: Page): Promise<void> {
  await expect(page.locator('.ant-btn-loading')).toHaveCount(0);
  await expect(page.locator('.ant-btn .anticon-loading')).toHaveCount(0);
}

test.describe('Éditeur — boutons', () => {
  test('GED-89 enregistrer (échec puis réussites) et exporter à répétition sans bouton figé', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(120_000);
    const { documentId } = await createSpaceAndDocument(api, uniq, 'ged89');
    const box = await openEditor(page, expect, documentId);
    const open = page.getByRole('button', { name: 'Enregistrer une version', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Enregistrer une version' });
    const submit = dialog.getByRole('button', { name: 'Enregistrer', exact: true });
    const isSave = (url: URL) => url.pathname === `/api/collab/documents/${documentId}/versions`;

    await typeAtEnd(page, expect, box, 'Premier ajout.');
    await page.route(isSave, (route) => route.fulfill({ status: 500, json: { message: 'Panne simulée' } }));
    await open.click();
    await submit.click();
    await expect(page.locator('.ant-message-error')).toBeVisible();
    await expect(dialog).toBeVisible();
    await expectNoSpinner(page);
    await page.unroute(isSave);

    await submit.click();
    await expect(dialog).toBeHidden();
    await expectNoSpinner(page);
    for (const text of [' Deuxième ajout.', ' Troisième ajout.']) {
      await typeAtEnd(page, expect, box, text);
      await open.click();
      await expect(submit).toBeEnabled();
      await expectNoSpinner(page);
      await submit.click();
      await expect(dialog).toBeHidden();
    }
    await expect(page.getByText('Version 4 enregistrée.')).toBeVisible();

    for (let i = 0; i < 2; i++) {
      await openMoreMenu(page);
      const download = page.waitForEvent('download');
      await page.getByRole('menuitem', { name: 'Exporter en DOCX' }).click();
      await download;
      await expectNoSpinner(page);
    }
    await expect(page.getByRole('button', { name: 'Plus d’actions', exact: true })).toBeVisible();
  });
});
