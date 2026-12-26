import type { Locator, Page } from '@playwright/test';
import { auditerAccessibilite, inspecterEcran, type ApiClient } from '../../fixtures';
import { createApiClient, createTenant, loginApi, operatorClient, type TestTenant } from '../../support';
import { test, expect } from './_helpers/test';
import {
  ALL_COURRIER_MENUS,
  MENUS,
  createArrivee,
  createCourrierActor,
  imputer,
  openDropdown,
  toast,
  uploadScan,
  type CourrierActor,
} from './_helpers';
import { createInputationType } from './_helpers/workflow-t2';

/**
 * Contrôle à l'écran des 23 écrans du module (14 Docu-Courriers, 9 de paramétrage) : rendu avec des
 * données fictives réalistes, erreurs réseau et console, débordement, clés brutes, accessibilité
 * (WCAG 2.1 A/AA, gravité « serious » et au-delà), puis les états vide, chargement et panne, et une
 * passe en arabe et en 390 px.
 *
 * Les données vivent dans un espace propre à chaque worker (captures sans le bruit des autres
 * specs) ; les états vides dans un second espace neuf.
 *
 * Capture : `E2E_CAPTURES_DIR` (une image par écran, nommée d'après l'écran).
 */

/**
 * Écart d'accessibilité toléré : il vient d'Ant Design, hors des fichiers du module (détail dans le
 * rapport du lot). Retirer la ligne une fois corrigé. Le filtre porte sur la règle ET l'élément.
 */
const A11Y_HORS_MODULE: [regle: string, element: RegExp][] = [
  // Ant Design pose `aria-required` sur l'enveloppe d'un Select obligatoire.
  ['aria-allowed-attr', /ant-select/],
];

const LONG_TITLE =
  "Demande d'autorisation exceptionnelle de prolongation du marché de fourniture et d'installation " +
  'des équipements informatiques et de vidéoprotection des directions préfectorales (lots 1 à 4, ' +
  'exercice 2026)';

interface Seed {
  tenant: TestTenant;
  chef: CourrierActor;
  directeur: CourrierActor;
  aControler: number;
  impute: number;
  archive: number;
  depart: number;
  entityLabel: string;
  roleName: string;
}

const isoIn = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function tenantClient(tenant: TestTenant): Promise<ApiClient> {
  return createApiClient({ token: tenant.token });
}

async function newSpace(): Promise<TestTenant> {
  const operator = await operatorClient();
  try {
    return await createTenant(operator);
  } finally {
    await operator.dispose();
  }
}

async function seed(): Promise<Seed> {
  const tenant = await newSpace();
  const api = await tenantClient(tenant);
  const REF = '/courriers/referentials';

  const extType = await api.post<{ externalEntityTypeId: number }>(`${REF}/external-entity-types`, {
    label: 'Administration publique',
  });
  const entity = await api.post<{ externalEntityId: number; label: string }>(`${REF}/external-entities`, {
    label: 'Ministère de l’Économie et des Finances — Direction générale du budget et des marchés publics',
    externalEntityTypeId: extType.externalEntityTypeId,
    email: 'courrier@budget.exemple.test',
    phone: '+224 620 00 00 00',
  });
  await api.post(`${REF}/external-entities`, {
    label: 'Société Nouvelle de Distribution',
    externalEntityTypeId: extType.externalEntityTypeId,
  });
  const nature = await api.post<{ mailNatureId: number }>(`${REF}/natures`, { label: 'Officiel' });
  const objet = await api.post<{ mailObjetId: number }>(`${REF}/objets`, {
    label: 'Demande d’autorisation',
  });
  const conf = await api.post<{ mailConfidentialiteId: number }>(`${REF}/confidentialites`, {
    label: 'Confidentiel',
  });
  const departType = await api.post<{ mailDepartTypeId: number }>(`${REF}/depart-types`, {
    label: 'Lettre de transmission',
  });
  const consigne = await createInputationType(api, 'Pour avis et projet de réponse');

  const root = await api.post<{ organigrammeId: number }>('/courriers/organigramme', {
    label: 'Direction générale',
  });
  const daf = await api.post<{ organigrammeId: number }>('/courriers/organigramme', {
    label: 'Direction administrative et financière',
    parentId: root.organigrammeId,
  });
  await api.post('/courriers/organigramme', {
    label: 'Service du courrier et de la documentation',
    parentId: daf.organigrammeId,
  });

  const chef = await createCourrierActor(api, {
    prefix: 'Secrétariat général',
    menus: ALL_COURRIER_MENUS,
    fullName: 'Aminata Diallo',
  });
  const directeur = await createCourrierActor(api, {
    prefix: 'Direction financière',
    menus: ALL_COURRIER_MENUS,
    fullName: 'Mamadou Condé',
  });
  await api.patch(`/courriers/organigramme/roles/${chef.roleId}`, { organigrammeId: root.organigrammeId });

  const base = {
    externalEntityId: entity.externalEntityId,
    mailNatureId: nature.mailNatureId,
    mailObjetId: objet.mailObjetId,
    confidentialiteId: conf.mailConfidentialiteId,
  };
  const scan = async (name: string) => (await uploadScan(api, { name })).mailScannedDocumentId;

  const aControler = await createArrivee(api, {
    ...base,
    title: LONG_TITLE,
    destinataireRoleId: chef.roleId,
    reference: 'MEF/DGB/2026/00412-CAB',
    description: 'Transmission du dossier de prolongation avec ses annexes financières.',
    date: isoIn(-12),
    dateButoire: isoIn(-5),
    scannedDocumentId: await scan('demande-prolongation-marche.pdf'),
  });
  await createArrivee(api, {
    ...base,
    title: 'Invitation à la conférence annuelle des finances publiques',
    destinataireRoleId: chef.roleId,
    reference: 'INV-2026-77',
    date: isoIn(-2),
    dateButoire: isoIn(10),
  });

  const impute = await createArrivee(api, {
    ...base,
    title: 'Réclamation relative au règlement de la facture F-2026-0931 et pénalités de retard',
    destinataireRoleId: directeur.roleId,
    reference: 'SND/2026/118',
    date: isoIn(-20),
    dateButoire: isoIn(-3),
    scannedDocumentId: await scan('reclamation-facture.pdf'),
  });
  const directeurApi = await createApiClient({
    token: await loginApi(directeur.username, directeur.password),
  });
  await imputer(directeurApi, {
    mailId: impute.mailId,
    userGroupId: chef.userGroupId,
    mailInputationTypeId: consigne.mailInputationTypeId,
    instructions: 'Vérifier le bon de livraison et préparer un projet de réponse avant la fin de semaine.',
    deadline: `${isoIn(-1)}T17:00:00.000Z`,
  });

  const archive = await createArrivee(api, {
    ...base,
    title: 'Notification de l’arrêté portant nomination du comptable public',
    destinataireRoleId: chef.roleId,
    reference: 'ARR-2026-019',
    date: isoIn(-40),
    scannedDocumentId: await scan('arrete-nomination.pdf'),
  });
  await api.post(`/courriers/${archive.mailId}/archiver`, {});

  const chefApi = await createApiClient({
    token: await loginApi(chef.username, chef.password),
  });
  const depart = await chefApi.post<{ mailId: number }>('/courriers/depart', {
    title: 'Réponse à la demande de prolongation du marché d’équipements informatiques',
    mailDepartTypeId: departType.mailDepartTypeId,
    externalEntityId: entity.externalEntityId,
    date: isoIn(-1),
    scannedDocumentId: (await uploadScan(chefApi, { name: 'reponse-prolongation.pdf' })).mailScannedDocumentId,
  });

  await uploadScan(api, {
    name: 'numerisation-guichet-courrier-recommande-avec-accuse-de-reception-2026-12-26.pdf',
    machineName: 'SCAN-ACCUEIL-01',
  });

  await directeurApi.dispose();
  await chefApi.dispose();
  await api.dispose();
  return {
    tenant,
    chef,
    directeur,
    aControler: aControler.mailId,
    impute: impute.mailId,
    archive: archive.mailId,
    depart: depart.mailId,
    entityLabel: entity.label,
    roleName: directeur.roleName,
  };
}

let seeded: Promise<Seed> | undefined;
/** Un seul peuplement par worker, au premier test qui en a besoin. */
const data = () => (seeded ??= seed());

const heading = (page: Page, name: string | RegExp) => page.getByRole('heading', { level: 1, name });

/** Inspection puis audit d'accessibilité (assertions souples : tous les écrans sont relevés). */
async function controle(page: Page, nom: string): Promise<void> {
  await inspecterEcran(page, nom);
  const violations = (await auditerAccessibilite(page)).flatMap((v) => {
    const elements = v.elements.filter(
      (e) => !A11Y_HORS_MODULE.some(([regle, element]) => regle === v.regle && element.test(e)),
    );
    return elements.length ? [`${v.regle} : ${elements.slice(0, 4).join(' | ')}`] : [];
  });
  expect
    .soft(
      violations,
      `accessibilité « ${nom} »`,
    )
    .toEqual([]);
}

async function visit(page: Page, url: string, ready: Locator, nom: string): Promise<void> {
  await page.goto(url);
  await expect(ready).toBeVisible();
  await controle(page, nom);
}

test.describe('Contrôle des écrans Docu-Courriers', () => {
  test.describe.configure({ timeout: 240_000 });

  test('COU-ECR-01 — saisie : tableau de bord, enregistrement, départ, décharge, scans', async ({
    page,
    loginAs,
  }) => {
    const s = await data();
    await loginAs(page, s.chef.username, s.chef.password);

    await visit(page, MENUS.tableauDeBord, heading(page, 'Tableau de bord courrier'), 'tableau-de-bord');

    await visit(page, MENUS.enregistrement, heading(page, "Enregistrement d'un courrier"), 'enregistrement');
    await page.getByRole('button', { name: 'Créer un expéditeur' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvel expéditeur (entité externe)' });
    await expect(dialog).toBeVisible();
    await controle(page, 'enregistrement-nouvel-expediteur');
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toBeHidden();

    await visit(page, MENUS.depart, heading(page, 'Courrier de départ'), 'depart');
    await visit(page, MENUS.integrationDecharge, heading(page, 'Intégration décharge'), 'integration-decharge');
    await visit(page, MENUS.documentsScannes, heading(page, 'Documents scannés'), 'documents-scannes');
  });

  test('COU-ECR-02 — files : contrôle, parapheur, suivi, validation, recherche', async ({ page, loginAs }) => {
    const s = await data();
    await loginAs(page, s.chef.username, s.chef.password);

    await visit(page, MENUS.controle, heading(page, 'Courriers arrivés'), 'controle');
    await visit(page, MENUS.parapheur, heading(page, 'Courriers Imputés'), 'parapheur');
    await visit(page, MENUS.suivi, heading(page, 'Suivi des courriers'), 'suivi');
    await page.getByRole('button', { name: /^Fiche d'imputation du courrier/ }).first().click();
    const fiche = page.getByRole('dialog');
    await expect(fiche).toBeVisible();
    await controle(page, 'suivi-fiche-imputation');
    await fiche.getByRole('button', { name: /close|fermer/i }).first().click();
    await expect(fiche).toBeHidden();

    await visit(page, MENUS.validation, heading(page, 'Validation'), 'validation');
    await page.locator('.ant-table-tbody tr.ant-table-row').first().locator('.da-objet-open').click();
    const viewer = page.getByRole('dialog');
    await expect(viewer).toBeVisible();
    await controle(page, 'validation-visualiseur');

    await page.goto(MENUS.recherche);
    await expect(heading(page, 'Recherche courrier')).toBeVisible();
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    await expect(page.getByText('Notification de l’arrêté', { exact: false })).toBeVisible();
    await controle(page, 'recherche');
  });

  test('COU-ECR-03 — fiches : contrôle, parapheur, suivi, recherche', async ({ page, loginAs }) => {
    const s = await data();
    await loginAs(page, s.chef.username, s.chef.password);
    const tab = () => page.getByRole('tab', { name: /^Imputations \(\d+\)$/ });

    await visit(page, `${MENUS.controle}/${s.aControler}`, tab(), 'controle-fiche');
    await visit(page, `${MENUS.parapheur}/${s.impute}`, tab(), 'parapheur-fiche');
    await tab().click();
    await controle(page, 'parapheur-fiche-imputations');
    await visit(page, `${MENUS.suivi}/${s.impute}`, tab(), 'suivi-fiche');
    await visit(page, `${MENUS.recherche}/${s.archive}`, tab(), 'recherche-fiche');
  });

  test('COU-ECR-04 — paramétrage : les neuf écrans', async ({ page, loginAs }) => {
    const s = await data();
    await loginAs(page, s.tenant.admin.username, s.tenant.admin.password);
    const screens: [string, string, string][] = [
      ['/admin/courriers/natures', 'Officiel', 'admin-natures'],
      ['/admin/courriers/objets', 'Demande d’autorisation', 'admin-objets'],
      ['/admin/courriers/confidentialites', 'Confidentiel', 'admin-confidentialites'],
      [MENUS.adminTypesDepart, 'Lettre de transmission', 'admin-types-depart'],
      [MENUS.adminTypesEntitesExternes, 'Administration publique', 'admin-types-entites-externes'],
      [MENUS.adminTypesImputation, 'Pour avis et projet de réponse', 'admin-types-imputation'],
      [MENUS.adminEntitesExternes, s.entityLabel, 'admin-entites-externes'],
      [MENUS.adminOrganigrammes, 'Service du courrier et de la documentation', 'admin-organigrammes'],
      [MENUS.adminRoleOrganigramme, s.roleName, 'admin-role-organigramme'],
    ];
    for (const [url, text, nom] of screens) {
      await page.goto(url);
      await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
      await controle(page, nom);
    }
  });

  test('COU-ECR-05 — saisie réelle : référentiels plats ajoutés par le formulaire', async ({ page, loginAs }) => {
    const s = await data();
    await loginAs(page, s.tenant.admin.username, s.tenant.admin.password);
    const cases: [string, string, string][] = [
      ['/admin/courriers/confidentialites', 'Diffusion restreinte', 'Confidentiel'],
      [MENUS.adminTypesDepart, 'Note de service', 'Lettre de transmission'],
      [MENUS.adminTypesEntitesExternes, 'Organisation non gouvernementale', 'Administration publique'],
    ];
    for (const [url, label, existing] of cases) {
      await page.goto(url);
      await expect(page.getByText(existing, { exact: true }).first()).toBeVisible();
      const add = page.getByRole('button', { name: 'Ajouter', exact: true });
      const field = page.getByRole('textbox', { name: /^Libellé/ });
      await field.fill(`${label} ${test.info().workerIndex}-${test.info().repeatEachIndex}`);
      await add.click();
      await expect(toast(page, 'Élément créé')).toBeVisible();
      await expect(field).toHaveValue('');
    }
  });

  test('COU-ECR-06 — saisie réelle : liste de répartition et pas de temps du tableau de bord', async ({
    page,
    loginAs,
  }) => {
    const s = await data();
    await loginAs(page, s.chef.username, s.chef.password);
    await page.goto(MENUS.tableauDeBord);
    await expect(heading(page, 'Tableau de bord courrier')).toBeVisible();

    const dimension = page.locator('.ant-card', { hasText: 'Répartition' }).locator('.ant-select').first();
    await dimension.click();
    await openDropdown(page).getByTitle('Correspondant', { exact: true }).click();
    await expect(dimension).toContainText('Correspondant');

    const semaine = page.locator('.ant-segmented-item', { hasText: 'Semaine' });
    await semaine.click();
    await expect(semaine).toHaveClass(/ant-segmented-item-selected/);
    await inspecterEcran(page, 'tableau-de-bord-repartition');
  });

  test('COU-ECR-07 — états vides dans un espace neuf', async ({ page, loginAs }) => {
    const tenant = await newSpace();
    await loginAs(page, tenant.admin.username, tenant.admin.password);
    const screens: [string, string][] = [
      [MENUS.tableauDeBord, 'tableau-de-bord-vide'],
      [MENUS.controle, 'controle-vide'],
      [MENUS.parapheur, 'parapheur-vide'],
      [MENUS.suivi, 'suivi-vide'],
      [MENUS.validation, 'validation-vide'],
      [MENUS.documentsScannes, 'documents-scannes-vide'],
      [MENUS.integrationDecharge, 'integration-decharge-vide'],
      [MENUS.enregistrement, 'enregistrement-vide'],
      [MENUS.depart, 'depart-vide'],
      ['/admin/courriers/natures', 'admin-natures-vide'],
      ['/admin/courriers/objets', 'admin-objets-vide'],
      [MENUS.adminTypesDepart, 'admin-types-depart-vide'],
      [MENUS.adminEntitesExternes, 'admin-entites-externes-vide'],
      [MENUS.adminOrganigrammes, 'admin-organigrammes-vide'],
      [MENUS.adminRoleOrganigramme, 'admin-role-organigramme-vide'],
      [MENUS.adminTypesImputation, 'admin-types-imputation-vide'],
    ];
    for (const [url, nom] of screens) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await controle(page, nom);
    }
    await page.goto(MENUS.recherche);
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    await expect(page.getByText('Aucun courrier archivé ne correspond', { exact: false })).toBeVisible();
    await controle(page, 'recherche-vide');
  });

  test('COU-ECR-08 — chargement puis panne : files, scans, fiche, référentiel', async ({ page, loginAs }) => {
    const s = await data();
    await loginAs(page, s.chef.username, s.chef.password);

    // Réponse retenue : l'écran doit montrer un chargement, jamais « aucun courrier ».
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const listUrl = /\/api\/courriers\/controle(\?.*)?$/;
    await page.route(listUrl, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(MENUS.controle);
    await expect(heading(page, 'Courriers arrivés')).toBeVisible();
    await expect(page.locator('.ant-skeleton, .ant-spin-spinning').first()).toBeVisible();
    await expect(page.getByText('Aucun courrier', { exact: false })).toHaveCount(0);
    const dir = process.env.E2E_CAPTURES_DIR;
    await page.screenshot({
      path: dir ? `${dir}/controle-chargement.png` : test.info().outputPath('controle-chargement.png'),
      animations: 'disabled',
    });
    release();
    await expect(page.getByText(LONG_TITLE)).toBeVisible();
    await page.unroute(listUrl);

    const pannes: [string, RegExp, string, string][] = [
      [MENUS.controle, listUrl, 'La liste n’a pas pu être chargée', 'controle-erreur'],
      [
        MENUS.documentsScannes,
        /\/api\/courriers\/documents-scannes(\?.*)?$/,
        'La file des documents scannés n’a pas pu être chargée.',
        'documents-scannes-erreur',
      ],
      [`${MENUS.parapheur}/${s.impute}`, new RegExp(`/api/courriers/${s.impute}(\\?.*)?$`), '', 'parapheur-fiche-erreur'],
    ];
    for (const [url, api, message, nom] of pannes) {
      await page.route(api, (route) => route.fulfill({ status: 500, body: '' }));
      await page.goto(url);
      if (message) await expect(page.getByText(message)).toBeVisible();
      else await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
      await inspecterEcran(page, nom, { ignorer: [/500/] });
      await page.unroute(api);
    }

    await loginAs(page, s.tenant.admin.username, s.tenant.admin.password);
    await page.route('**/api/courriers/referentials/natures*', (route) =>
      route.fulfill({ status: 500, body: '' }),
    );
    await page.goto('/admin/courriers/natures');
    await expect(page.getByRole('button', { name: 'Réessayer' })).toBeVisible();
    await inspecterEcran(page, 'admin-natures-erreur', { ignorer: [/500/] });
  });

  for (const variante of [
    { code: 'ar', langue: 'ar' as const, viewport: { width: 1280, height: 800 } },
    { code: 'm390', langue: 'fr' as const, viewport: { width: 390, height: 844 } },
  ]) {
    test(`COU-ECR-09 — passe rapide ${variante.code} : saisies et listes`, async ({ openPage, loginAs }) => {
      const s = await data();
      const view = await openPage({ as: 'anonymous', langue: variante.langue, viewport: variante.viewport });
      await loginAs(view, s.chef.username, s.chef.password);
      for (const [url, nom] of [
        [MENUS.tableauDeBord, 'tableau-de-bord'],
        [MENUS.enregistrement, 'enregistrement'],
        [MENUS.depart, 'depart'],
        [MENUS.integrationDecharge, 'integration-decharge'],
        [MENUS.documentsScannes, 'documents-scannes'],
        [MENUS.controle, 'controle'],
        [MENUS.parapheur, 'parapheur'],
        [MENUS.suivi, 'suivi'],
        [MENUS.validation, 'validation'],
        [MENUS.recherche, 'recherche'],
        [`${MENUS.parapheur}/${s.impute}`, 'parapheur-fiche'],
      ]) {
        await view.goto(url!);
        await expect(view.getByRole('heading').first()).toBeVisible();
        const report = await inspecterEcran(view, `${variante.code}-${nom}`);
        if (variante.langue === 'ar') {
          await expect(view.locator('html')).toHaveAttribute('dir', 'rtl');
          if (report.textesNonTraduits.length) {
            console.log(`non traduits ${nom} : ${report.textesNonTraduits.join(' | ')}`);
          }
        }
      }
    });
  }

  test('COU-ECR-10 — en arabe, un objet saisi en français se tronque par la fin', async ({ openPage, loginAs }) => {
    const s = await data();
    const view = await openPage({ as: 'anonymous', langue: 'ar' });
    await loginAs(view, s.chef.username, s.chef.password);
    await view.goto(MENUS.controle);
    await expect(view.locator('html')).toHaveAttribute('dir', 'rtl');

    // L'élément qui tronque suit le sens du texte ; la colonne reste alignée comme la page.
    const objet = view.locator('.da-objet-line', { hasText: LONG_TITLE });
    await expect(objet).toHaveAttribute('dir', 'auto');
    await expect(objet).toHaveCSS('direction', 'ltr');
    await expect(objet).toHaveCSS('text-align', 'right');
  });
});
