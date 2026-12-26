/**
 * Contrôle d'écran des archives : les sept écrans opérationnels (`/archives/*`) et les huit écrans
 * de paramétrage (`/admin/archives/*`). Scénarios ARC-90 à ARC-96.
 *
 * Chaque test ouvre son propre espace : les captures ne montrent que ses données fictives, et l'état
 * vide est réellement vide. Chaque écran est inspecté (`inspecterEcran`) puis audité (axe).
 */
import type { Page } from '@playwright/test';
import {
  test,
  expect,
  auditerAccessibilite,
  inspecterEcran,
  type ApiClient,
  type E2EFixtures,
  type InspectOptions,
  type TestTenant,
} from '../../fixtures';
import {
  compteGroupeDe,
  creerDocumentArchive,
  creerDossier,
  creerPlan,
  creerTypeDocument,
} from './_helpers/documents';
import {
  creerMotifPret,
  creerPret,
  jourIso,
  panneDeLecture,
  poserDua,
  rendre,
} from './_helpers/archives-data';

test.describe.configure({ timeout: 480_000 });
// Une quinzaine de pages par test : l'enregistrement des traces ferait dépasser la fermeture.
test.use({ trace: 'off' });

const LARGE = { width: 1440, height: 900 };
const ETROIT = { width: 1280, height: 800 };

interface Espace {
  tenant: TestTenant;
  api: ApiClient;
}

async function espaceNeuf(
  newTenant: E2EFixtures['newTenant'],
  apiAs: E2EFixtures['apiAs'],
): Promise<Espace> {
  const tenant = await newTenant({ name: 'Archives Démonstration ' + Date.now().toString(36) });
  return { tenant, api: await apiAs(tenant.admin.username, tenant.admin.password) };
}

/**
 * Élément commun à toute l'application, hors des écrans contrôlés ici. L'exception vise une règle
 * ET un élément : la même règle reste vérifiée partout ailleurs.
 */
const HORS_PERIMETRE: ReadonlyArray<{ regle: string; element: RegExp }> = [
  // `aria-required` recopié par AntD sur l'enveloppe des listes déroulantes.
  { regle: 'aria-allowed-attr', element: /ant-(tree-)?select/ },
];

/** Capture, contrôle et audit d'accessibilité de l'écran affiché. */
async function voir(page: Page, nom: string, options: InspectOptions = {}): Promise<void> {
  const bilan = await inspecterEcran(page, nom, options);
  if (bilan.textesNonTraduits.length > 0) {
    console.log(`[non traduit] ${nom} : ${JSON.stringify(bilan.textesNonTraduits)}`);
  }
  const violations = (await auditerAccessibilite(page))
    .map((v) => ({
      ...v,
      elements: v.elements.filter(
        (el) => !HORS_PERIMETRE.some((h) => h.regle === v.regle && h.element.test(el)),
      ),
    }))
    .filter((v) => v.elements.length > 0);
  if (violations.length > 0) console.log(`[axe] ${nom} : ${JSON.stringify(violations)}`);
  expect.soft(violations, `accessibilité « ${nom} »`).toEqual([]);
}

type Ouvrir = E2EFixtures['openPage'];

function ouvrir(
  openPage: Ouvrir,
  e: Espace,
  path: string,
  extra: Parameters<Ouvrir>[0] = {},
): Promise<Page> {
  return openPage({ as: e.tenant, path, viewport: LARGE, ...extra });
}

/** Choisit une option d'un Select / TreeSelect AntD repéré par son libellé. */
async function choisir(page: Page, libelle: RegExp, option: string): Promise<void> {
  const combo = page.getByRole('combobox', { name: libelle }).first();
  await combo.locator('xpath=ancestor::div[contains(@class,"ant-select-selector")]').click();
  if (await combo.isEditable()) await combo.fill(option);
  await page
    .locator('.ant-select-dropdown:visible')
    .getByTitle(option, { exact: true })
    .first()
    .click();
}

/** Lecture des listes en panne : l'écran doit le dire. */
async function voirPanne(page: Page, chemins: string[], nom: string): Promise<void> {
  const retablir = [];
  for (const chemin of chemins) retablir.push(await panneDeLecture(page, chemin));
  await page.reload();
  await voir(page, nom, { ignorer: [/500/] });
  for (const r of retablir) await r();
}

/** Lecture ralentie : capture de l'attente, sans attendre le calme du réseau. */
async function voirChargement(page: Page, chemin: string, nom: string): Promise<void> {
  let liberer: () => void = () => undefined;
  const attente = new Promise<void>((resolve) => {
    liberer = resolve;
  });
  const cible = (url: URL) => url.pathname.endsWith(`/api${chemin}`);
  await page.route(cible, async (route) => {
    await attente;
    await route.continue();
  });
  await page.reload();
  await expect(page.locator('.ant-skeleton').first()).toBeVisible();
  await page.screenshot({
    path: `${process.env.E2E_CAPTURES_DIR ?? 'test-results/_captures'}/${nom}.png`,
    fullPage: true,
  });
  liberer();
  await page.waitForLoadState('networkidle');
  await page.unroute(cible);
}

test.describe('Contrôle des écrans d’archives', () => {
  test('ARC-90 Communiquer un document : vide, saisie réelle, panne, arabe', async ({
    newTenant,
    apiAs,
    openPage,
  }) => {
    const e = await espaceNeuf(newTenant, apiAs);

    const vide = await ouvrir(openPage, e, '/archives/communiquer');
    await expect(vide.getByRole('heading', { name: 'Communiquer un document' })).toBeVisible();
    await voir(vide, 'communiquer-vide');

    const dossier = 'Marchés publics 2019';
    const dossierId = await creerDossier(e.api, dossier);
    for (const label of [
      'Contrat de fourniture de mobilier',
      'Procès-verbal de réception des travaux',
      'Bordereau des prix unitaires',
    ]) {
      await creerDocumentArchive(e.api, { label, dossierId, documentDate: '2019-03-12' });
    }
    await creerDossier(e.api, 'Dossier sans pièce');
    await creerMotifPret(e.api, 'Contrôle interne');
    const me = (await e.api.get('/auth/me')) as { userId: number };
    await compteGroupeDe(e.api, apiAs, { ...e.tenant.admin, userId: me.userId });

    const page = await ouvrir(openPage, e, '/archives/communiquer');
    await choisir(page, /^Dossier/, 'Dossier sans pièce');
    await voir(page, 'communiquer-dossier-vide');
    await choisir(page, /^Dossier/, dossier);
    await page.getByRole('row', { name: /Contrat de fourniture/ }).getByRole('checkbox').check();
    await page.getByRole('row', { name: /Procès-verbal/ }).getByRole('checkbox').check();
    await choisir(page, /^Bénéficiaire/, 'Admin Espace');
    await choisir(page, /^Motif/, 'Contrôle interne');
    await voir(page, 'communiquer');
    await page.setViewportSize(ETROIT);
    await voir(page, 'communiquer-1280');

    const ar = await ouvrir(openPage, e, '/archives/communiquer', { langue: 'ar' });
    await voir(ar, 'communiquer-ar');

    await voirPanne(ar, ['/courriers/actors'], 'communiquer-panne-ar');

    await page.getByRole('button', { name: 'Communiquer', exact: true }).click();
    await page.waitForURL('**/archives/documents-communiques');
    await expect(page.getByText('Contrat de fourniture de mobilier')).toBeVisible();
    await voir(page, 'communiquer-apres-envoi');
  });

  test('ARC-91 Communications en cours, les miennes, historique', async ({
    newTenant,
    apiAs,
    openPage,
  }) => {
    const e = await espaceNeuf(newTenant, apiAs);
    const ecrans = [
      ['documents-communiques', '/archives/lendings/out'],
      ['mes-documents-communiques', '/archives/lendings/mine'],
      ['historique-communications', '/archives/lendings/history'],
    ] as const;
    for (const [nom] of ecrans) {
      const vide = await ouvrir(openPage, e, `/archives/${nom}`);
      await voir(vide, `${nom}-vide`);
    }

    const me = (await e.api.get('/auth/me')) as { userId: number };
    const moi = await compteGroupeDe(e.api, apiAs, { ...e.tenant.admin, userId: me.userId });
    const motif = await creerMotifPret(e.api, 'Instruction d’un recours');
    const dossierId = await creerDossier(e.api, 'Personnel');
    const ids: number[] = [];
    for (const label of [
      'Dossier individuel — recrutement et affectations successives de l’agent comptable principal',
      'Arrêté de nomination',
      'Attestation de service fait',
    ]) {
      ids.push((await creerDocumentArchive(e.api, { label, dossierId })).documentId);
    }
    const [enRetard, aJour, rendu] = ids as [number, number, number];
    const commun = { userGroupId: moi, lendingMotiveId: motif.lendingMotiveId };
    await creerPret(e.api, {
      ...commun,
      documentIds: [enRetard],
      startDate: jourIso(-30),
      projectedReturnDate: jourIso(-9),
    });
    await creerPret(e.api, { ...commun, documentIds: [aJour] });
    const clos = await creerPret(e.api, {
      ...commun,
      documentIds: [rendu],
      startDate: jourIso(-20),
      projectedReturnDate: jourIso(-5),
    });
    await rendre(e.api, clos.details[0]!.lendingDocumentDetailId);

    for (const [nom, chemin] of ecrans) {
      const page = await ouvrir(openPage, e, `/archives/${nom}`);
      await expect(page.getByRole('row').nth(1)).toBeVisible();
      await voir(page, nom);
      await page.setViewportSize(ETROIT);
      await voir(page, `${nom}-1280`);
      const ar = await ouvrir(openPage, e, `/archives/${nom}`, { langue: 'ar' });
      await voir(ar, `${nom}-ar`);
      await voirPanne(ar, [chemin], `${nom}-panne-ar`);
    }

    // Saisie réelle : retour d'un document depuis la liste, puis recherche sans résultat.
    const page = await ouvrir(openPage, e, '/archives/documents-communiques');
    await page
      .getByRole('row', { name: /Arrêté de nomination/ })
      .getByRole('button', { name: 'Retourner' })
      .click();
    await voir(page, 'documents-communiques-confirmation');
    await page.getByRole('button', { name: 'Enregistrer le retour' }).click();
    await expect(page.getByText('Arrêté de nomination')).toHaveCount(0);
    await voir(page, 'documents-communiques-apres-retour');
    const champ = page.getByRole('searchbox').or(page.getByPlaceholder(/Rechercher un document/));
    await champ.first().fill('introuvable');
    await champ.first().press('Enter');
    await expect(page.getByText('Arrêté', { exact: false })).toHaveCount(0);
    await voir(page, 'documents-communiques-recherche-vide');
  });

  test('ARC-92 DUA expirés puis documents épurés', async ({ newTenant, apiAs, openPage }) => {
    const e = await espaceNeuf(newTenant, apiAs);
    for (const nom of ['dua-expirees', 'documents-epures']) {
      const vide = await ouvrir(openPage, e, `/archives/${nom}`);
      await voir(vide, `${nom}-vide`);
    }

    const typeId = await creerTypeDocument(e.api, 'Pièce comptable');
    const dossierId = await creerDossier(e.api, 'Comptabilité 2014');
    await e.api.post('/archives/settings/final-fates', { labels: ['Élimination'] });
    await e.api.post('/archives/settings/destruction-modes', { labels: ['Broyage'] });
    const sorts = (await e.api.get('/archives/settings/final-fates')) as { finalFateId: number }[];
    const modes = (await e.api.get('/archives/settings/destruction-modes')) as {
      destructionModeId: number;
    }[];
    await e.api.put('/archives/settings/life-cycles', {
      documentTypeId: typeId,
      usefulnessLifespan: 120,
      complianceLifespan: 240,
      finalFateId: sorts[0]!.finalFateId,
      destructionModeId: modes[0]!.destructionModeId,
    });
    const docs: number[] = [];
    for (const label of [
      'Facture fournisseur — fournitures de bureau, exercice 2014, lot numéro 7',
      'Relevé bancaire de décembre',
      'Bon de commande',
      'Quittance de loyer',
    ]) {
      const doc = await creerDocumentArchive(e.api, {
        label,
        dossierId,
        documentTypeId: typeId,
        documentDate: '2014-02-03',
      });
      docs.push(doc.documentId);
    }
    await poserDua(e.api, docs[1]!, 0);
    await poserDua(e.api, docs[2]!, 45);
    await poserDua(e.api, docs[3]!, -400);

    const page = await ouvrir(openPage, e, '/archives/dua-expirees');
    await expect(page.getByRole('row', { name: /Quittance/ })).toBeVisible();
    await voir(page, 'dua-expirees');
    await choisir(page, /Fenêtre d’échéance/, 'Échu dans les 3 mois');
    await expect(page.getByRole('row', { name: /Bon de commande/ })).toBeVisible();
    await voir(page, 'dua-expirees-3-mois');
    await page.setViewportSize(ETROIT);
    await voir(page, 'dua-expirees-1280');
    const ar = await ouvrir(openPage, e, '/archives/dua-expirees', { langue: 'ar' });
    await voir(ar, 'dua-expirees-ar');
    await voirChargement(ar, '/archives/dua-expired', 'dua-expirees-chargement-ar');
    await voirPanne(ar, ['/archives/dua-expired'], 'dua-expirees-panne-ar');

    // Saisie réelle : sélection, confirmation, épuration.
    await page.getByRole('row', { name: /Quittance/ }).getByRole('checkbox').check();
    await page.getByRole('row', { name: /Relevé bancaire/ }).getByRole('checkbox').check();
    await voir(page, 'dua-expirees-selection');
    await page.getByRole('button', { name: 'Épurer la sélection' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await voir(page, 'dua-expirees-confirmation');
    await page.getByRole('dialog').getByRole('button', { name: 'Épurer', exact: true }).click();
    await expect(page.getByRole('row', { name: /Quittance/ })).toHaveCount(0);

    const epures = await ouvrir(openPage, e, '/archives/documents-epures');
    await expect(epures.getByRole('row', { name: /Quittance/ })).toBeVisible();
    await voir(epures, 'documents-epures');
    await epures.setViewportSize(ETROIT);
    await voir(epures, 'documents-epures-1280');
    const epAr = await ouvrir(openPage, e, '/archives/documents-epures', { langue: 'ar' });
    await voir(epAr, 'documents-epures-ar');
    await voirPanne(epAr, ['/archives/purged'], 'documents-epures-panne-ar');
  });

  test('ARC-93 Intégrité du fonds : vide, contrôle, scellement, panne', async ({
    newTenant,
    apiAs,
    openPage,
  }) => {
    const e = await espaceNeuf(newTenant, apiAs);
    const vide = await ouvrir(openPage, e, '/archives/integrite');
    await voir(vide, 'integrite-vide');

    for (const label of ['Registre des délibérations', 'Convention de partenariat']) {
      await creerDocumentArchive(e.api, { label });
    }
    const page = await ouvrir(openPage, e, '/archives/integrite');
    await voir(page, 'integrite-avant-controle');
    await page.getByRole('button', { name: 'Contrôler tout le fonds' }).click();
    await expect(page.getByText(/^Fonds contrôlé/)).toBeVisible();
    await voir(page, 'integrite');
    await page.setViewportSize(ETROIT);
    await voir(page, 'integrite-1280');
    const cartes = await page
      .locator('.da-figure')
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect.soft(new Set(cartes).size, 'les cinq indicateurs sur une seule rangée à 1280').toBe(1);

    const sceller = page.getByRole('button', { name: 'Sceller les documents non scellés' });
    if (await sceller.isEnabled()) {
      await sceller.click();
      await voir(page, 'integrite-confirmation');
      await page.getByRole('dialog').getByRole('button', { name: 'Sceller', exact: true }).click();
      await voir(page, 'integrite-scelle');
    }
    const ar = await ouvrir(openPage, e, '/archives/integrite', { langue: 'ar' });
    await voir(ar, 'integrite-ar');
    await voirChargement(ar, '/documents/integrity/coverage', 'integrite-chargement-ar');
    await voirPanne(ar, ['/documents/integrity/coverage'], 'integrite-panne-ar');
  });

  test('ARC-94 Modes de destruction, sorts finaux, motifs de prêt', async ({
    newTenant,
    apiAs,
    openPage,
  }) => {
    const e = await espaceNeuf(newTenant, apiAs);
    const ecrans = [
      ['modes-destruction', 'destruction-modes', 'Incinération contrôlée', 'Broyage'],
      ['sorts-finaux', 'final-fates', 'Conservation définitive', 'Élimination'],
      ['motifs-pret', 'lending-motives', 'Audit externe', 'Consultation'],
    ] as const;
    for (const [nom, chemin, saisie, autre] of ecrans) {
      const page = await ouvrir(openPage, e, `/admin/archives/${nom}`);
      await voir(page, `${nom}-vide`);
      const champ = page.getByRole('textbox', { name: /Libellé/ });
      await champ.fill(saisie);
      await page.getByRole('button', { name: 'Ajouter' }).click();
      await expect(page.getByRole('table').getByText(saisie)).toBeVisible();
      await e.api.post(`/archives/settings/${chemin}`, { labels: [autre] });
      await page.reload();
      await voir(page, nom);
      await page.getByRole('row').nth(1).getByRole('checkbox').check();
      await voir(page, `${nom}-selection`);
      await page.setViewportSize(ETROIT);
      await voir(page, `${nom}-1280`);
      const ar = await ouvrir(openPage, e, `/admin/archives/${nom}`, { langue: 'ar' });
      await voir(ar, `${nom}-ar`);
      await voirPanne(ar, [`/archives/settings/${chemin}`], `${nom}-panne-ar`);
    }
  });

  test('ARC-95 Cycles de vie et paramétrage des types', async ({ newTenant, apiAs, openPage }) => {
    const e = await espaceNeuf(newTenant, apiAs);
    for (const nom of ['cycles-de-vie', 'parametrage-types']) {
      const vide = await ouvrir(openPage, e, `/admin/archives/${nom}`);
      await voir(vide, `${nom}-vide`);
    }
    await creerTypeDocument(e.api, 'Contrat de travail');
    await creerTypeDocument(e.api, 'Procès-verbal de réunion du conseil d’administration');
    await creerDossier(e.api, 'Ressources humaines');
    await creerPlan(e.api, 'Gestion du personnel');
    await e.api.post('/referentials/confidentialites', { label: 'Restreint' });
    await e.api.post('/archives/settings/final-fates', { labels: ['Conservation définitive'] });
    await e.api.post('/archives/settings/destruction-modes', { labels: ['Broyage'] });

    const cycles = await ouvrir(openPage, e, '/admin/archives/cycles-de-vie');
    await cycles.getByRole('button', { name: 'Nouvelle règle' }).click();
    await voir(cycles, 'cycles-de-vie-formulaire');
    await choisir(cycles, /^Type de document/, 'Contrat de travail');
    await choisir(cycles, /^Sort final/, 'Conservation définitive');
    await choisir(cycles, /^Mode de destruction/, 'Broyage');
    await cycles.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(cycles.getByRole('row', { name: /Contrat de travail/ })).toBeVisible();
    await voir(cycles, 'cycles-de-vie');
    await cycles.setViewportSize(ETROIT);
    await voir(cycles, 'cycles-de-vie-1280');

    const types = await ouvrir(openPage, e, '/admin/archives/parametrage-types');
    await types.getByRole('button', { name: 'Nouveau paramétrage' }).click();
    await choisir(types, /^Type de document/, 'Procès-verbal de réunion du conseil d’administration');
    await choisir(types, /^Dossier/, 'Ressources humaines');
    await choisir(types, /^Plan de classement/, 'Gestion du personnel');
    await choisir(types, /^Confidentialité/, 'Restreint');
    await voir(types, 'parametrage-types-formulaire');
    await types.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(types.getByRole('row', { name: /Procès-verbal/ })).toBeVisible();
    await voir(types, 'parametrage-types');
    await types.setViewportSize(ETROIT);
    await voir(types, 'parametrage-types-1280');

    for (const [nom, chemin] of [
      ['cycles-de-vie', '/archives/settings/life-cycles'],
      ['parametrage-types', '/archives/settings/document-types'],
    ] as const) {
      const ar = await ouvrir(openPage, e, `/admin/archives/${nom}`, { langue: 'ar' });
      await voir(ar, `${nom}-ar`);
      await voirPanne(ar, [chemin], `${nom}-panne-ar`);
    }
  });

  test('ARC-96 Métadonnées, éléments des listes, métadonnées par type', async ({
    newTenant,
    apiAs,
    openPage,
  }) => {
    const e = await espaceNeuf(newTenant, apiAs);
    for (const nom of ['metadonnees', 'elements-listes', 'metadonnees-types']) {
      const vide = await ouvrir(openPage, e, `/admin/archives/${nom}`);
      await voir(vide, `${nom}-vide`);
    }

    const meta = await ouvrir(openPage, e, '/admin/archives/metadonnees');
    await meta.getByRole('textbox', { name: /Libellé/ }).fill('État d’avancement');
    await choisir(meta, /^Type de saisie/, 'Liste de valeurs');
    await meta.getByRole('button', { name: 'Ajouter' }).click();
    await expect(meta.getByRole('table').getByText('État d’avancement')).toBeVisible();
    await e.api.post('/archives/settings/metadatas', {
      metaDatas: [
        { label: 'Montant du marché', dataType: 2 },
        { label: 'Date de signature', dataType: 3 },
      ],
    });
    await meta.reload();
    await voir(meta, 'metadonnees');

    const elements = await ouvrir(openPage, e, '/admin/archives/elements-listes');
    await choisir(elements, /^Métadonnée \(type Liste\)/, 'État d’avancement');
    await elements.getByRole('textbox', { name: /^Valeur/ }).fill('En cours d’instruction');
    await elements.getByRole('button', { name: 'Ajouter' }).click();
    await expect(elements.getByRole('table').getByText('En cours d’instruction')).toBeVisible();
    await voir(elements, 'elements-listes');

    await creerTypeDocument(e.api, 'Marché public');
    const assoc = await ouvrir(openPage, e, '/admin/archives/metadonnees-types');
    await choisir(assoc, /^Types de documents/, 'Marché public');
    await assoc.keyboard.press('Escape');
    for (const label of ['État d’avancement — Liste de valeurs', 'Montant du marché — Nombre entier']) {
      await choisir(assoc, /^Métadonnées/, label);
      await assoc.keyboard.press('Escape');
    }
    await assoc.getByRole('button', { name: 'Associer', exact: true }).click();
    await expect(assoc.getByRole('row', { name: /Marché public/ })).toBeVisible();
    await assoc.getByRole('button', { name: /Expand row|Développer/ }).first().click();
    await voir(assoc, 'metadonnees-types');

    for (const [nom, page, chemin] of [
      ['metadonnees', meta, '/archives/settings/metadatas'],
      ['elements-listes', elements, '/archives/settings/metadata-list-items'],
      ['metadonnees-types', assoc, '/archives/settings/metadata-document-types'],
    ] as const) {
      await page.setViewportSize(ETROIT);
      await voir(page, `${nom}-1280`);
      const ar = await ouvrir(openPage, e, `/admin/archives/${nom}`, { langue: 'ar' });
      await voir(ar, `${nom}-ar`);
      await voirPanne(ar, [chemin], `${nom}-panne-ar`);
    }
  });
});
