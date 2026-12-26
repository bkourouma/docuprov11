/**
 * GED — éditeur : menu « Plus d’actions » et commentaires, états d'enregistrement de la barre d'état,
 * affichage en arabe. Scénarios GED-61, GED-62 et GED-68.
 * Sources : EditorShell.tsx, CommentsPanel.tsx, EditorToolbar.tsx, lib/editeur-ui.ts.
 */
import type { WebSocketRoute } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import {
  COLLAB_TIMEOUT,
  connectionStatus,
  createSpaceAndDocument,
  docxText,
  openEditor,
  openMoreMenu,
  typeAtEnd,
  type RawApi,
} from '../_helpers/editeur';

test.describe('Éditeur — panneaux et états', () => {
  test('GED-61 menu « Plus d’actions » : entrées proposées, commentaire ouvert puis résolu', async ({
    page,
    api,
    uniq,
  }) => {
    const { documentId } = await createSpaceAndDocument(api, uniq, 'ged61');
    const passage = `Passage à relire ${uniq('ged61')}`;
    const remark = `Remarque ${uniq('ged61')}`;
    const box = await openEditor(page, expect, documentId);
    await typeAtEnd(page, expect, box, passage);

    await openMoreMenu(page);
    for (const name of [/^Commentaires/, /^Historique/, /^Rédiger avec l’IA/, /^Importer un DOCX/, /^Exporter en DOCX/]) {
      await expect(page.getByRole('menuitem', { name })).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem', { name: /^Exporter en DOCX/ })).toBeHidden();

    // La fermeture du menu rend le focus après coup : la sélection est reprise jusqu'à être vue.
    const comment = page.getByRole('button', { name: 'Commenter la sélection' });
    await expect(async () => {
      await box.click();
      await page.keyboard.press('Control+End');
      await page.keyboard.press('Shift+Home');
      await expect(comment).toBeEnabled({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await comment.click();
    const panel = page.getByRole('complementary', { name: 'Commentaires' });
    await panel.getByRole('combobox', { name: 'Texte du commentaire' }).fill(remark);
    await panel.getByRole('button', { name: 'Commenter', exact: true }).click();
    await expect(panel.getByText(remark)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Plus d’actions, 1 commentaire ouvert' })).toBeVisible();

    await panel.getByRole('button', { name: 'Résoudre' }).click();
    await expect(page.getByRole('button', { name: 'Plus d’actions', exact: true })).toBeVisible();
    await panel.getByRole('button', { name: 'Fermer le panneau' }).click();
    await expect(panel).toHaveCount(0);
  });

  test('GED-62 connexion coupée : modifications en attente, puis enregistrées avec l’heure au retour', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(120_000);
    const { documentId } = await createSpaceAndDocument(api, uniq, 'ged62');
    const before = `Avant coupure ${uniq('ged62')}`;
    const during = `Pendant la coupure ${uniq('ged62')}`;

    // Relais du temps réel : permet de couper puis de rétablir la liaison à la demande.
    let cut = false;
    const sockets: WebSocketRoute[] = [];
    await page.routeWebSocket(/\/api\/collab/, (ws) => {
      if (cut) {
        void ws.close();
        return;
      }
      ws.connectToServer();
      sockets.push(ws);
    });

    const box = await openEditor(page, expect, documentId);
    await typeAtEnd(page, expect, box, before);

    cut = true;
    await Promise.all(sockets.splice(0).map((ws) => ws.close()));
    await expect(connectionStatus(page)).toContainText(/Hors ligne|Reconnexion…|Connexion…/);
    await box.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(` ${during}`);
    await expect(connectionStatus(page)).toContainText('Modifications en attente de connexion');

    cut = false;
    await expect(connectionStatus(page)).toContainText(/Connecté\s*·\s*Enregistré à \d{1,2}/, {
      timeout: 45_000,
    });
    const res = await (api as unknown as RawApi).raw.get(`/collab/documents/${documentId}/export.docx`);
    const text = docxText(await res.body());
    expect(text).toContain(before);
    expect(text).toContain(during);
  });
});

test.describe('Éditeur — arabe', () => {
  test.use({ langue: 'ar' });

  test('GED-68 l’éditeur en arabe se lit de droite à gauche', async ({ page, api, uniq }) => {
    const { documentId, label } = await createSpaceAndDocument(api, uniq, 'ged68');
    await page.goto(`/editeur/${documentId}`);

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.getByRole('heading', { name: label, level: 1 })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'محتوى الوثيقة', exact: true })).toBeVisible({
      timeout: COLLAB_TIMEOUT,
    });
    await expect(page.getByRole('status').filter({ hasText: 'متصل' })).toContainText('تم الحفظ', {
      timeout: COLLAB_TIMEOUT,
    });
    await expect(page.getByRole('button', { name: 'حفظ إصدار' })).toBeVisible();
    await expect(page.getByText('الإصدار 1', { exact: true })).toBeVisible();
  });
});
