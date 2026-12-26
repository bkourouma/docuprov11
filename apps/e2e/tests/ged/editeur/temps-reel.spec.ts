/**
 * GED — éditeur : deux navigateurs. Frappe simultanée (GED-80), coupure puis reprise d'un des deux
 * postes (GED-81), droit d'écriture ramené en lecture pendant la saisie (GED-82).
 */
import type { Locator, Page, WebSocketRoute } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import {
  COLLAB_TIMEOUT,
  PERMISSION,
  connectionStatus,
  createEditorUser,
  createSpaceAndDocument,
  docxText,
  editorBox,
  grantDocument,
  openEditor,
  openUserPage,
  typeAtEnd,
  waitSaved,
  type RawApi,
} from '../_helpers/editeur';

/** Texte des paragraphes sans les étiquettes des curseurs distants. */
function paragraphs(box: Locator): Promise<string[]> {
  return box.evaluate((el) =>
    [...el.querySelectorAll('p')].map((p) => {
      const copy = p.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('[class*="caret"]').forEach((n) => n.remove());
      return (copy.textContent ?? '').replace(/⁠/g, '');
    }),
  );
}

/** Deux paragraphes « A: » et « B: », puis le curseur de chacun au bout du sien. */
async function prepareTwoLines(a: Page, boxA: Locator, boxB: Locator, b: Page): Promise<void> {
  await boxA.click();
  await a.keyboard.type('A:');
  await a.keyboard.press('Enter');
  await a.keyboard.type('B:');
  await waitSaved(a, expect);
  await expect(boxB).toContainText('B:', { timeout: COLLAB_TIMEOUT });
  await boxA.locator('p').first().click();
  await a.keyboard.press('End');
  await boxB.locator('p').last().click();
  await b.keyboard.press('End');
}

const exportText = async (api: unknown, documentId: number) =>
  docxText(await (await (api as RawApi).raw.get(`/collab/documents/${documentId}/export.docx`)).body());

test.describe('Éditeur — deux navigateurs', () => {
  test('GED-80 frappe simultanée des deux côtés : les textes convergent sans perte', async ({
    page,
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    test.setTimeout(120_000);
    const { documentId } = await createSpaceAndDocument(api, uniq, 'ged80');
    const bob = await createEditorUser(api, apiAs, uniq('ged80'));
    await grantDocument(api, documentId, bob.userGroupId, PERMISSION.Modification);
    const boxA = await openEditor(page, expect, documentId);
    const { page: pageB, context } = await openUserPage(browser, loginAs, bob, test.info().project.use.baseURL);
    try {
      const boxB = await openEditor(pageB, expect, documentId);
      await prepareTwoLines(page, boxA, boxB, pageB);

      const fromA = ' le premier rédacteur écrit une phrase assez longue pour chevaucher.';
      const fromB = ' la seconde rédactrice tape en même temps que lui, sans attendre.';
      await Promise.all([
        page.keyboard.type(fromA, { delay: 25 }),
        pageB.keyboard.type(fromB, { delay: 25 }),
      ]);

      const expected = [`A:${fromA}`, `B:${fromB}`];
      await expect.poll(() => paragraphs(boxA), { timeout: COLLAB_TIMEOUT }).toEqual(expected);
      await expect.poll(() => paragraphs(boxB), { timeout: COLLAB_TIMEOUT }).toEqual(expected);
      await waitSaved(page, expect);
      await waitSaved(pageB, expect);
      const exported = await exportText(api, documentId);
      expect(exported).toContain(fromA.trim());
      expect(exported).toContain(fromB.trim());
    } finally {
      await context.close();
    }
  });

  test('GED-81 un poste coupé puis reconnecté : les saisies des deux côtés sont conservées', async ({
    page,
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    test.setTimeout(150_000);
    const { documentId } = await createSpaceAndDocument(api, uniq, 'ged81');
    const bob = await createEditorUser(api, apiAs, uniq('ged81'));
    await grantDocument(api, documentId, bob.userGroupId, PERMISSION.Modification);
    const boxA = await openEditor(page, expect, documentId);
    const { page: pageB, context } = await openUserPage(browser, loginAs, bob, test.info().project.use.baseURL);
    try {
      let cut = false;
      const sockets: WebSocketRoute[] = [];
      await pageB.routeWebSocket(/\/api\/collab/, (ws) => {
        if (cut) {
          void ws.close();
          return;
        }
        ws.connectToServer();
        sockets.push(ws);
      });
      const boxB = await openEditor(pageB, expect, documentId);
      await prepareTwoLines(page, boxA, boxB, pageB);

      cut = true;
      await Promise.all(sockets.splice(0).map((ws) => ws.close()));
      await expect(connectionStatus(pageB)).toContainText(/Hors ligne|Reconnexion…|Connexion…/);

      const online = ' écrit en ligne pendant la coupure';
      const offline = ' écrit hors ligne pendant la coupure';
      await page.keyboard.type(online);
      await pageB.keyboard.type(offline);
      await waitSaved(page, expect);
      await expect(connectionStatus(pageB)).toContainText('Modifications en attente de connexion');
      expect(await paragraphs(boxA)).not.toContain(`B:${offline}`);

      cut = false;
      const expected = [`A:${online}`, `B:${offline}`];
      await expect.poll(() => paragraphs(boxB), { timeout: 45_000 }).toEqual(expected);
      await expect.poll(() => paragraphs(boxA), { timeout: COLLAB_TIMEOUT }).toEqual(expected);
      await waitSaved(pageB, expect);
      const exported = await exportText(api, documentId);
      expect(exported).toContain(online.trim());
      expect(exported).toContain(offline.trim());
    } finally {
      await context.close();
    }
  });

  test('GED-82 droit ramené à la consultation pendant la saisie : l’écran passe en lecture seule et le dit', async ({
    page,
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    test.setTimeout(150_000);
    const { documentId } = await createSpaceAndDocument(api, uniq, 'ged82');
    const me = await api.get<{ userGroupId: number }>('/auth/me');
    await grantDocument(api, documentId, me.userGroupId, PERMISSION.Modification);
    const bob = await createEditorUser(api, apiAs, uniq('ged82'));
    const write = await api.post<{ documentPermissionId: number }>(`/documents/${documentId}/permissions`, {
      userGroupId: bob.userGroupId,
      permissionLevelId: PERMISSION.Modification,
    });
    const boxA = await openEditor(page, expect, documentId);
    const { page: pageB, context } = await openUserPage(browser, loginAs, bob, test.info().project.use.baseURL);
    try {
      const boxB = await openEditor(pageB, expect, documentId);
      await typeAtEnd(pageB, expect, boxB, 'Avant le retrait.');
      await expect(boxA).toContainText('Avant le retrait.', { timeout: COLLAB_TIMEOUT });

      await grantDocument(api, documentId, bob.userGroupId, PERMISSION.Consultation);
      await api.del(`/documents/${documentId}/permissions/${write.documentPermissionId}`);
      // Au-delà d'un balayage des droits (15 s), la saisie n'est plus acceptée par le serveur.
      await pageB.waitForTimeout(18_000);
      await boxB.click();
      await pageB.keyboard.press('Control+End');
      await pageB.keyboard.type(' APRES-RETRAIT');

      await expect(pageB.getByText('Lecture seule', { exact: true })).toBeVisible({ timeout: 30_000 });
      await expect(
        pageB.getByText('Vos droits ont changé : le document est désormais en lecture seule.'),
      ).toBeVisible();
      await expect(editorBox(pageB, true)).toHaveAttribute('contenteditable', 'false');
      await expect(editorBox(pageB, true)).toContainText('Avant le retrait.', { timeout: COLLAB_TIMEOUT });
      await expect(editorBox(pageB, true)).not.toContainText('APRES-RETRAIT');
      await expect(pageB.getByRole('button', { name: 'Enregistrer une version' })).toHaveCount(0);
      await expect(boxA).not.toContainText('APRES-RETRAIT');
    } finally {
      await context.close();
    }
  });
});
