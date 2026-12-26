/**
 * Contrôle visuel et d'accessibilité des écrans d'acquisition : `/intercalaires`, `/acquisition`
 * (assistant, progression, fenêtre d'indexation avec avertissement QR) et `/search`.
 * Les captures vont dans E2E_CAPTURES_DIR (défaut : `test-results/_captures`).
 */
import type { Locator, Page } from '@playwright/test';
import { auditerAccessibilite, expect, inspecterEcran, test } from '../../fixtures';
import {
  creerDocumentArchive,
  lignesResultat,
  ouvrirRecherche,
  rechercherTexte,
} from './_helpers/documents';
import { fabriquerLot, fichierPdf, genererIntercalaires } from './_helpers/lot-pdf';
import {
  DELAI_WORKER,
  activerModeIntercalaires,
  choisirOption,
  creerTypeDocument,
  creerTypeParametre,
  fenetreIndexation,
  lancerAcquisitionParEcran,
  selectParInvite,
} from './_helpers/lots';

test.describe.configure({ timeout: 240_000 });

async function sansViolationGrave(page: Page, ecran: string, dans?: string): Promise<void> {
  // Hors périmètre de ces écrans : `aria-required` qu'un Select AntD reporte sur son enveloppe.
  const violations = (await auditerAccessibilite(page, dans ? { dans } : {}))
    .map((v) =>
      v.regle === 'aria-allowed-attr'
        ? {
            ...v,
            elements: v.elements.filter((e) => !/\.ant-(tree-)?select(-focused)?\b/.test(e)),
          }
        : v,
    )
    .filter((v) => v.elements.length > 0);
  expect
    .soft(
      violations.map((v) => `${v.impact} ${v.regle} : ${v.elements.slice(0, 5).join(' | ')}`),
      `accessibilité « ${ecran} »`,
    )
    .toEqual([]);
}

/** Le bouton tient entièrement dans la fenêtre du navigateur, sans défilement. */
async function dansLaFenetre(page: Page, bouton: Locator): Promise<void> {
  await expect(bouton).toBeInViewport({ ratio: 1 });
  const cadre = await bouton.boundingBox();
  expect(cadre, 'bouton mesurable').not.toBeNull();
  expect(cadre!.y + cadre!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
}

test('écran Intercalaires', async ({ page, api, uniq }) => {
  const u = uniq('ECR-INT');
  const type = await creerTypeDocument(api, `${u} Facture fournisseur`);
  await creerTypeDocument(api, `${u} Contrat de bail`);

  await page.goto('/intercalaires');
  await expect(page.getByRole('heading', { name: 'Génération d’intercalaires' })).toBeVisible();
  await page.getByRole('button', { name: 'Type de document', exact: true }).click();
  await page.getByRole('textbox', { name: 'Filtrer les éléments…' }).fill(u);
  await page.getByText(type.label, { exact: true }).click();
  await expect(page.getByText('1 élément sélectionné', { exact: true })).toBeVisible();
  await inspecterEcran(page, 'intercalaires');
  await sansViolationGrave(page, 'intercalaires');
});

test('écran Acquisition : assistant et progression', async ({ page, api, uniq }) => {
  const u = uniq('ECR-ACQ');
  const { type } = await creerTypeParametre(api, u);

  await page.goto('/acquisition');
  await expect(page.getByRole('heading', { name: 'Acquisition par lot' })).toBeVisible();
  await choisirOption(
    page,
    selectParInvite(page, 'Sélectionnez le type de document du lot'),
    type.label,
  );
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeEnabled();
  await inspecterEcran(page, 'acquisition');
  await sansViolationGrave(page, 'acquisition : destination');

  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('heading', { name: 'Ajoutez les fichiers scannés' })).toBeVisible();
  await inspecterEcran(page, 'acquisition-fichiers');
  await sansViolationGrave(page, 'acquisition : fichiers');

  // Progression : le statut est tenu « en cours » le temps de la capture.
  await page.route(/\/api\/batches\/\d+$/, (route) =>
    route.fulfill({
      json: { status: 0, fileCount: 3, documentCount: 0, processedFiles: 1, batchId: 0 },
    }),
  );
  await page.locator('input[type="file"]').setInputFiles([
    fichierPdf(
      `${u}-a`,
      await fabriquerLot([{ contenu: 'Page de la liasse en cours de traitement.' }]),
    ),
  ]);
  await page.getByRole('button', { name: 'Lancer le traitement' }).click();
  await expect(page.getByText(/^Lot #\d+$/)).toBeVisible();
  await inspecterEcran(page, 'acquisition-progression');
  await sansViolationGrave(page, 'acquisition : progression');
});

test('fenêtre d’indexation avec avertissement QR : rien ne sort de l’écran', async ({
  page,
  api,
  secondApi,
  uniq,
}) => {
  const u = uniq('ECR-IDX');
  const { type } = await creerTypeParametre(api, u);
  const etranger = await creerTypeDocument(secondApi, `${u} type d’un autre espace`);
  const feuille = await genererIntercalaires(secondApi, 'TYPE_DOCUMENT', [etranger.id]);
  const vierge = await genererIntercalaires(api, 'BLANK');
  const liasse = await fabriquerLot([
    { contenu: 'Premier courrier de la liasse, page une.' },
    { feuille: vierge },
    { feuille: feuille },
    { contenu: 'Second courrier de la liasse, page une.' },
    { feuille: vierge },
    { contenu: 'Troisieme courrier de la liasse, page une.' },
  ]);
  await activerModeIntercalaires(page);
  const creation = await lancerAcquisitionParEcran(page, type.label, [
    fichierPdf(`${u}-liasse`, liasse),
  ]);
  const { batchId } = (await creation.json()) as { batchId: number };
  const fenetre = fenetreIndexation(page, batchId);
  await expect(fenetre).toBeVisible({ timeout: DELAI_WORKER });
  await expect(fenetre.getByRole('alert')).toContainText('1 intercalaire QR ignoré');
  await inspecterEcran(page, 'acquisition-indexation');
  expect(page.viewportSize()).toEqual({ width: 1280, height: 720 });
  for (const nom of ['Précédent', 'Suivant', 'Enregistrer', 'Valider tout le lot']) {
    await dansLaFenetre(page, fenetre.getByRole('button', { name: nom, exact: true }));
  }
  await sansViolationGrave(page, 'acquisition : indexation', '.ant-modal');

  await fenetre.getByRole('button', { name: 'Close' }).click();
  await inspecterEcran(page, 'acquisition-resultat');
  await sansViolationGrave(page, 'acquisition : résultat');
});

test('écran Recherche : résultats et aucun résultat', async ({ page, api, uniq }) => {
  const u = uniq('ECRSEARCH');
  await creerDocumentArchive(api, { label: `${u} Facture fournisseur` });
  await creerDocumentArchive(api, { label: `${u} Contrat de bail` });

  await ouvrirRecherche(page);
  await rechercherTexte(page, u);
  await expect(lignesResultat(page, u)).toHaveCount(2);
  await inspecterEcran(page, 'search');
  await sansViolationGrave(page, 'recherche');

  await rechercherTexte(page, `${u}introuvable`);
  await expect(lignesResultat(page, u)).toHaveCount(0);
  await inspecterEcran(page, 'search-vide');
  await sansViolationGrave(page, 'recherche sans résultat');
});
