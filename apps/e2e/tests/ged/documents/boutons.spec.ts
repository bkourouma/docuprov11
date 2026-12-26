/**
 * GED — fiche document : après des actions répétées, aucun bouton ne reste en chargement ni ne garde
 * d'icône d'attente dans son nom (GED-88).
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { createPdfDocument, minimalPdf, pdfFile, type GedDocsApi } from '../_helpers/documents';

async function expectNoSpinner(page: Page): Promise<void> {
  await expect(page.locator('.ant-btn-loading')).toHaveCount(0);
  await expect(page.locator('.ant-btn .anticon-loading')).toHaveCount(0);
}

test.describe('Fiche document — boutons', () => {
  test('GED-88 vérifier, sceller et déposer des versions à répétition sans bouton figé', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(120_000);
    const doc = await createPdfDocument(api as GedDocsApi, uniq('GED-88 boutons'));
    await page.goto(`/documents/${doc.documentId}`);
    await page.getByRole('tab', { name: 'Sécurité et conformité', exact: true }).click();

    const click = async (name: string, path: string) => {
      const done = page.waitForResponse(
        (r) => r.url().endsWith(`/documents/${doc.documentId}/${path}`) && r.request().method() === 'POST',
      );
      await page.getByRole('button', { name, exact: true }).click();
      expect((await done).status()).toBeLessThan(300);
      await expectNoSpinner(page);
    };
    await click('Vérifier maintenant', 'integrity/verify');
    await click('Vérifier maintenant', 'integrity/verify');
    await click('Apposer le cachet', 'seal');
    await click('Renouveler le cachet', 'seal');
    await click('Renouveler le cachet', 'seal');
    await click('Vérifier maintenant', 'integrity/verify');

    await page.getByRole('tab', { name: 'Versions', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvelle version' });
    for (const n of [2, 3]) {
      await page.getByRole('button', { name: 'Nouvelle version', exact: true }).click();
      await dialog.locator('input[type="file"]').setInputFiles(pdfFile(`v${n}.pdf`, minimalPdf(`${doc.label} v${n}`)));
      await expectNoSpinner(page);
      await dialog.getByRole('button', { name: 'Créer la version', exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText(`Version ${n} créée`)).toBeVisible();
    }
    await page.getByRole('button', { name: 'Nouvelle version', exact: true }).click();
    await expectNoSpinner(page);
    await expect(dialog.getByRole('button', { name: 'Créer la version', exact: true })).toBeDisabled();
  });
});
