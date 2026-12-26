/**
 * GED — contrôle des écrans de la fiche et de l'éditeur : aucune erreur, aucune clé brute, aucun
 * débordement, aucune violation d'accessibilité grave (GED-20 pour la fiche, GED-61 pour l'éditeur).
 */
import type { Page } from '@playwright/test';
import { test, expect, inspecterEcran, auditerAccessibilite } from '../../../fixtures';
import { applySeal, createPdfDocument, createVersion, minimalPdf, verifyIntegrity, type GedDocsApi } from '../_helpers/documents';
import { chooseMoreItem, createSpace, createSpaceAndDocument, openEditor, typeAtEnd } from '../_helpers/editeur';

/** Contraste texte / fond propre de chaque pastille visible (couleurs calculées). */
async function contrastePastilles(page: Page): Promise<number[]> {
  return page.locator('.ant-avatar:visible').evaluateAll((pastilles) =>
    pastilles.map((pastille) => {
      const style = getComputedStyle(pastille);
      const [texte, fond] = [style.color, style.backgroundColor].map((couleur) => {
        const [r, v, b] = (couleur.match(/[\d.]+/g) ?? []).slice(0, 3).map((c) => {
          const x = Number(c) / 255;
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r! + 0.7152 * v! + 0.0722 * b!;
      });
      return (Math.max(texte!, fond!) + 0.05) / (Math.min(texte!, fond!) + 0.05);
    }),
  );
}

/** Fin des transitions (onglets, tiroirs) ; les animations sans fin sont ignorées. */
async function attendreTransitions(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      // Classes de mouvement d'Ant Design : posées avant le début de la transition, retirées après.
      !Array.from(document.querySelectorAll('[class]')).some((e) =>
        /-(appear|enter|leave)(-active|-prepare|-start)?(\s|$)/.test(e.getAttribute('class') ?? ''),
      ) &&
      document
        .getAnimations()
        .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  );
}

/** Aperçu peint : couche texte posée, et la première page porte de l'encre sombre sur fond clair. */
async function attendreApercu(page: Page): Promise<void> {
  const premiere = page.getByRole('dialog').locator('.da-pdf__page[data-page="1"]');
  await expect(premiere.locator('.textLayer span').first()).toBeAttached();
  await expect
    .poll(() =>
      premiere.locator('canvas').evaluate((toile: HTMLCanvasElement) => {
        const { data } = toile.getContext('2d')!.getImageData(0, 0, toile.width, toile.height);
        let clair = false;
        let sombre = false;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i]! > 200) clair = true;
          else if (data[i]! < 100) sombre = true;
        }
        return clair && sombre;
      }),
    )
    .toBe(true);
}

async function controle(page: Page, nom: string): Promise<void> {
  await expect(page.locator('.ant-skeleton, .ant-spin-spinning')).toHaveCount(0);
  await attendreTransitions(page);
  await inspecterEcran(page, nom);
  // Un champ désactivé n'est pas tenu au contraste minimal.
  const axe = (await auditerAccessibilite(page, { exclure: ['.ant-select-disabled'] }))
    // Ant Design pose `aria-required` sur l'enveloppe d'un Select obligatoire : composant commun.
    .filter((v) => !(v.regle === 'aria-allowed-attr' && v.elements.every((e) => e.includes('ant-select'))))
    // Initiales de la barre latérale collante : axe leur prête le fond de la page. Le contraste
    // réel est mesuré ci-dessous à la place.
    .filter((v) => !(v.regle === 'color-contrast' && v.elements.every((e) => e === '.ant-avatar-string')));
  for (const ratio of await contrastePastilles(page)) expect.soft(ratio, `initiales ${nom}`).toBeGreaterThanOrEqual(4.5);
  expect.soft(axe.map((v) => `${v.regle} : ${v.elements.join(' | ')}`), `accessibilité ${nom}`).toEqual([]);
}

const TABS = [
  ['information', 'Information'],
  ['indexation', 'Indexation'],
  ['cycle-de-vie', 'Cycle de vie'],
  ['acces-utilisateur', 'Accès par utilisateur'],
  ['acces-profil', 'Accès par profil'],
  ['securite', 'Sécurité et conformité'],
  ['versions', 'Versions'],
  ['historique', 'Historique'],
] as const;

test.describe('Contrôle des écrans', () => {
  test('GED-20 contrôle : chaque onglet de la fiche, puis l’aperçu', async ({ page, api, uniq }) => {
    test.setTimeout(180_000);
    const docs = api as GedDocsApi;
    const doc = await createPdfDocument(docs, uniq('Rapport annuel du service'));
    await createVersion(docs, doc.documentId, {
      pdf: minimalPdf('Rapport annuel du service, version relue'),
      changeSummary: 'Page 2 corrigée après relecture',
    });
    await verifyIntegrity(api, doc.documentId);
    await applySeal(api, doc.documentId);
    await page.goto(`/documents/${doc.documentId}`);
    for (const [nom, label] of TABS) {
      await page.getByRole('tab', { name: label, exact: true }).click();
      await controle(page, `fiche-${nom}`);
    }
    await page.getByRole('button', { name: 'Visualiser le document' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await attendreApercu(page);
    await controle(page, 'fiche-apercu');
  });

  test('GED-61 contrôle : création et éditeur, chaque panneau', async ({ page, api, uniq }) => {
    test.setTimeout(180_000);
    await createSpace(api, `Espace ${uniq('controle')}`);
    await page.goto('/editeur/nouveau');
    await controle(page, 'editeur-nouveau');
    await page.getByRole('button', { name: 'Créer le document' }).click();
    await expect(page.getByText('Saisissez un titre.')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Importer un DOCX' }).check();
    await controle(page, 'editeur-nouveau-erreurs');

    const { documentId } = await createSpaceAndDocument(api, uniq, 'controle');
    const box = await openEditor(page, expect, documentId);
    await controle(page, 'editeur-vide');
    await chooseMoreItem(page, /^Commentaires/);
    await controle(page, 'editeur-commentaires-vide');
    await chooseMoreItem(page, /^Commentaires/);
    await typeAtEnd(page, expect, box, 'Le comité s’est réuni le 12 mars.');
    await page.keyboard.press('Enter');
    await page.keyboard.type('تقرير اللجنة السنوي.');
    await page.keyboard.press('Shift+Home');
    await page.getByRole('button', { name: 'Commenter la sélection' }).click();
    const panel = page.getByRole('complementary', { name: 'Commentaires' });
    await panel.getByRole('combobox', { name: 'Texte du commentaire' }).fill('Merci de vérifier la date.');
    await panel.getByRole('button', { name: 'Commenter', exact: true }).click();
    await expect(panel.getByText('Merci de vérifier la date.')).toBeVisible();
    await controle(page, 'editeur-commentaires');
    await chooseMoreItem(page, /^Historique/);
    await controle(page, 'editeur-historique');
    await chooseMoreItem(page, /^Rédiger avec l’IA/);
    await controle(page, 'editeur-redaction-sans-ia');
    await page.getByRole('button', { name: 'Fermer le panneau' }).click();
    await page.getByRole('button', { name: 'Enregistrer une version' }).click();
    await expect(page.getByRole('dialog', { name: 'Enregistrer une version' })).toBeVisible();
    await controle(page, 'editeur-enregistrer-version');
  });

  test('GED-83 contrôle : panneau de rédaction avec proposition de l’IA', async ({ ai, newTenant, openPage, uniq }) => {
    test.setTimeout(150_000);
    const { createApiClient } = await import('../../../support');
    const tenant = await newTenant();
    const api = await createApiClient({ token: tenant.token });
    const { documentId } = await createSpaceAndDocument(api, uniq, 'controle-ia');
    await api.dispose();
    await ai.enable(tenant);
    ai.respond({ html: '<h2>Note de classement</h2><p>Les dossiers sont classés par année.</p>' });
    const page = await openPage({ as: tenant });
    await openEditor(page, expect, documentId);
    await chooseMoreItem(page, /^Rédiger avec l’IA/);
    const panel = page.getByRole('complementary', { name: 'Rédiger avec l’IA' });
    await panel.getByLabel('Consigne', { exact: true }).fill('Rédige une note sur le classement');
    await panel.getByRole('button', { name: 'Générer un brouillon' }).click();
    await expect(panel.getByText('Proposition de l’IA — non insérée')).toBeVisible();
    await controle(page, 'editeur-redaction-proposition');
  });
});

test.describe('Contrôle des écrans — arabe', () => {
  test.use({ langue: 'ar' });

  test('GED-68 contrôle : éditeur et fiche en arabe', async ({ page, api, uniq }) => {
    test.setTimeout(150_000);
    const doc = await createPdfDocument(api as GedDocsApi, uniq('تقرير اللجنة'));
    await page.goto(`/documents/${doc.documentId}`);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await controle(page, 'fiche-arabe');
    const { documentId } = await createSpaceAndDocument(api, uniq, 'controle-ar');
    await page.goto(`/editeur/${documentId}`);
    await expect(page.getByRole('textbox', { name: 'محتوى الوثيقة', exact: true })).toBeVisible();
    await page.getByRole('textbox', { name: 'محتوى الوثيقة', exact: true }).click();
    await page.keyboard.type('اجتمعت اللجنة في 12 مارس.');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Version française du paragraphe.');
    await page.getByRole('button', { name: 'حفظ إصدار' }).waitFor();
    await controle(page, 'editeur-arabe');
    await page.goto('/editeur/nouveau');
    await controle(page, 'editeur-nouveau-arabe');
  });
});
