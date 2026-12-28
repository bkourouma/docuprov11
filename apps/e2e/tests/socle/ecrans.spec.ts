/**
 * Contrôle visuel et d'accessibilité de chaque écran du socle (SOC-97).
 *
 * Chaque test qui montre des données travaille dans un espace neuf (`newTenant`) : les listes ne
 * contiennent que ce qu'il y a créé, la ligne attendue est donc toujours en première page. Les
 * violations axe sont relevées en assertion souple : un seul passage les donne toutes.
 */
import type { Page } from '@playwright/test';
import { test, expect, inspecterEcran, auditerAccessibilite, type ApiClient } from '../../fixtures';
import { createRole, createUser, TEST_PASSWORD } from './_helpers/accounts';
import { tinyPng } from './_helpers/fichiers';
import { openRef, SCREENS } from './_helpers/referentiels';
import {
  createActorUser,
  createConfidentialite,
  createDocumentType,
  grantType,
  LEVEL,
  openTypePage,
} from './_helpers/securite';
import { firstLoginStep, loginForm } from './_helpers/session';

const PHONE = { width: 390, height: 844 };

/** L’aperçu d’e-mail est un cadre isolé sans script, où axe ne peut pas entrer. */
const HORS_AUDIT = ['iframe'];

/** Attend la fin des animations d’entrée : mesurer un texte à demi transparent fausse le contraste. */
async function animationsFinies(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    [...document.querySelectorAll('h1, h2, h3, button')].every((element) => {
      for (let noeud: Element | null = element; noeud; noeud = noeud.parentElement) {
        const opacite = Number(getComputedStyle(noeud).opacity);
        if (opacite > 0 && opacite < 0.99 && !element.matches(':disabled')) return false;
      }
      return true;
    }),
  );
}

/** Capture et bilan de l’écran, puis audit axe (règles toutes actives). */
async function controler(page: Page, ecran: string): Promise<void> {
  const nom = `socle-${ecran}`;
  await animationsFinies(page);
  // Le cadre d’aperçu refuse les scripts d’outillage injectés par le test : ce message vient d’eux.
  await inspecterEcran(page, nom, { ignorer: [/Blocked script execution in 'about:srcdoc'/] });
  const violations = await auditerAccessibilite(page, { exclure: HORS_AUDIT });
  expect
    .soft(
      violations.flatMap((v) => v.elements.map((e) => `${v.regle} (${v.impact}) : ${e}`)),
      `accessibilité « ${nom} »`,
    )
    .toEqual([]);
}

/** Première ligne de données d'une table AntD. */
const firstRow = (page: Page) => page.locator('.ant-table-tbody tr.ant-table-row').first();

async function submitCredentials(page: Page, username: string, password: string): Promise<void> {
  const form = loginForm(page);
  await form.username.fill(username);
  await form.password.fill(password);
  await form.submit.click();
}

/* ------------------------------------------------------------------ connexion --------------- */

test('SOC-97 écran de connexion (anonyme)', async ({ openPage }) => {
  const page = await openPage({ as: 'anonymous', path: '/login' });
  await expect(loginForm(page).submit).toBeVisible();
  await controler(page, 'connexion');
});

test('SOC-97 changement imposé du mot de passe provisoire', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const user = await createUser(api, { username: uniq('soc97'), mustChangePwd: 'keep' });
  const page = await openPage({ as: 'anonymous', path: '/login' });
  await submitCredentials(page, user.username, TEST_PASSWORD);
  await expect(firstLoginStep(page).heading).toBeVisible();
  await controler(page, 'mot-de-passe-provisoire');
});

test('SOC-97 choix de l’organisation', async ({ openPage, sharedAccount }) => {
  const account = await sharedAccount();
  const page = await openPage({ as: 'anonymous', path: '/login' });
  await submitCredentials(page, account.email, account.password);
  await expect(
    page.getByRole('heading', { name: 'Choisissez une organisation', exact: true }),
  ).toBeVisible();
  await controler(page, 'choix-organisation');
});

/* ------------------------------------------------------------------ compte et accueil ------- */

test('SOC-97 mon profil', async ({ openPage, newTenant }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/profil' });
  await expect(page.getByLabel('Nouveau mot de passe', { exact: true })).toBeVisible();
  await controler(page, 'profil');
});

test('SOC-97 racine puis écran d’arrivée', async ({ openPage, newTenant }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/' });
  await expect(page).toHaveURL(/\/dashboards$/);
  await expect(page.locator('[data-widget="kpis"]')).toBeVisible();
  await controler(page, 'accueil');
});

/* ------------------------------------------------------------------ référentiels ------------ */

/** Un parent et un enfant : l'arbre et la table ont de quoi s'afficher. */
async function seedTree(api: ApiClient, resource: string, idKey: string, label: string) {
  const root = await api.post<Record<string, number>>(`referentials/${resource}`, {
    label: `${label} racine`,
    code: 'R1',
  });
  await api.post(`referentials/${resource}`, {
    label: `${label} enfant`,
    code: 'R1-1',
    parentId: root[idKey],
  });
}

test('SOC-97 /admin mène au plan de classement', async ({ openPage, newTenant, apiAs }) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  await seedTree(api, 'plans', 'planId', 'Plan');
  const page = await openPage({ as: tenant, path: '/admin' });
  await expect(page).toHaveURL(/\/admin\/classification-plans$/);
  await expect(page.getByText('Plan racine').first()).toBeVisible();
  await controler(page, 'admin');
});

test('SOC-97 types de document', async ({ openPage, newTenant, apiAs }) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  await createDocumentType(api, 'Facture fictive');
  const page = await openPage({ as: tenant });
  await openRef(page, SCREENS.documentTypes);
  await expect(page.getByText('Facture fictive').first()).toBeVisible();
  await controler(page, 'types-document');
});

const TREE_SCREENS = [
  { titre: 'dossiers', ecran: 'dossiers', screen: SCREENS.dossiers, label: 'Dossier' },
  { titre: 'plan de classement', ecran: 'plans-classement', screen: SCREENS.plans, label: 'Plan' },
  { titre: 'géolocalisation', ecran: 'geolocalisation', screen: SCREENS.locations, label: 'Lieu' },
];

for (const { titre, ecran, screen, label } of TREE_SCREENS) {
  test(`SOC-97 ${titre}`, async ({ openPage, newTenant, apiAs }) => {
    const tenant = await newTenant();
    const api = await apiAs(tenant.admin.username, tenant.admin.password);
    await seedTree(api, screen.resource, screen.idKey, label);
    const page = await openPage({ as: tenant });
    await openRef(page, screen);
    await expect(page.getByText(`${label} racine`).first()).toBeVisible();
    await controler(page, ecran);
  });
}

/* ------------------------------------------------------------------ comptes et rôles -------- */

test('SOC-97 utilisateurs : liste puis fiche ouverte', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const user = await createUser(api, { username: uniq('soc97'), firstName: 'Awa' });
  const page = await openPage({ as: tenant, path: '/admin/users' });
  const edit = page.getByRole('button', { name: `Modifier ${user.username}`, exact: true });
  await expect(edit).toBeVisible();
  await controler(page, 'utilisateurs');

  await edit.click();
  await expect(page.getByRole('dialog', { name: `Modifier « ${user.username} »` })).toBeVisible();
  await controler(page, 'utilisateurs-fiche');
});

test('SOC-97 rôles : liste puis formulaire ouvert', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const role = await createRole(api, {
    name: uniq('Agent'),
    description: 'Rôle fictif',
    menuKeys: ['/dashboards', '/search'],
  });
  const page = await openPage({ as: tenant, path: '/admin/roles' });
  const open = page.getByRole('button', {
    name: `Permissions du rôle ${role.name}`,
    exact: true,
  });
  await expect(open).toBeVisible();
  await controler(page, 'roles');

  await open.click();
  await expect(page.getByText('Modifier le rôle')).toBeVisible();
  await controler(page, 'roles-formulaire');
});

/* ------------------------------------------------------------------ paramétrage e-mail ------ */

test('SOC-97 paramétrage e-mail avec logo', async ({ openPage, newTenant, apiAs }) => {
  test.setTimeout(120_000);
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  await api.put('parametres/email-template', {
    orgName: 'Organisation fictive',
    contactEmail: 'contact@exemple.ci',
    websiteUrl: 'https://exemple.ci',
  });
  await api.upload('parametres/email-template/logo', { file: tinyPng() });
  const page = await openPage({ as: tenant, path: '/admin/parametres/email' });
  await expect(page.getByRole('button', { name: 'Remplacer', exact: true })).toBeVisible();
  await controler(page, 'parametres-email');
});

/* ------------------------------------------------------------------ sécurité ---------------- */

test('SOC-97 sécurité : type de document par rôle', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const role = await createRole(api, { name: uniq('Agent'), menuKeys: ['/search'] });
  const type = await createDocumentType(api, 'Contrat fictif');
  await grantType(api, {
    documentTypeId: type.documentTypeId,
    permissionLevelId: LEVEL.CONSULTATION,
    roleId: role.roleId,
  });
  const page = await openPage({ as: tenant });
  await openTypePage(page, 'role');
  await expect(firstRow(page)).toBeVisible();
  await controler(page, 'securite-type-par-profil');
});

test('SOC-97 sécurité : type de document par utilisateur', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const actor = await createActorUser(api, apiAs, uniq);
  const type = await createDocumentType(api, 'Contrat fictif');
  await grantType(api, {
    documentTypeId: type.documentTypeId,
    permissionLevelId: LEVEL.CONSULTATION,
    userGroupId: actor.userGroupId,
  });
  const page = await openPage({ as: tenant });
  await openTypePage(page, 'user');
  await expect(firstRow(page)).toBeVisible();
  await controler(page, 'securite-type-par-utilisateur');
});

test('SOC-97 sécurité : confidentialité des utilisateurs', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const level = await createConfidentialite(api, 'Secret fictif');
  const user = await createUser(api, {
    username: uniq('soc97'),
    confidentialiteId: level.confidentialiteId,
  });
  const page = await openPage({ as: tenant, path: '/admin/securite/confidentialite-utilisateurs' });
  await expect(page.getByRole('row').filter({ hasText: user.username })).toBeVisible();
  await controler(page, 'securite-confidentialite-utilisateurs');
});

test('SOC-97 sécurité : niveaux de confidentialité', async ({ openPage, newTenant, apiAs }) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  await createConfidentialite(api, 'Secret fictif');
  const page = await openPage({ as: tenant, path: '/admin/securite/confidentialites' });
  await expect(page.getByText('Secret fictif').first()).toBeVisible();
  await controler(page, 'securite-confidentialites');
});

/* ------------------------------------------------------- tableaux de bord et design --------- */

test('SOC-97 tableaux de bord', async ({ openPage, newTenant }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/dashboards' });
  await expect(page.locator('[data-widget="evolution"]')).toBeVisible();
  await controler(page, 'dashboards');
});

test('SOC-97 galerie du design system', async ({ page }) => {
  await page.goto('/design');
  await expect(
    page.getByRole('heading', { name: 'Design system Registre', exact: true }),
  ).toBeVisible();
  await controler(page, 'design');
});

/* ------------------------------------------------------------------ arabe et vue étroite ---- */

test('SOC-97 tableaux de bord en arabe', async ({ openPage, newTenant }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, langue: 'ar', path: '/dashboards' });
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'لوحات المعلومات', exact: true })).toBeVisible();
  await expect(page.locator('[data-widget="kpis"]')).toBeVisible();
  await controler(page, 'dashboards-ar');
});

test('SOC-97 utilisateurs en arabe', async ({ openPage, newTenant, apiAs, uniq }) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const user = await createUser(api, { username: uniq('soc97') });
  const page = await openPage({ as: tenant, langue: 'ar', path: '/admin/users' });
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'المستخدمون', exact: true })).toBeVisible();
  await expect(page.getByText(user.username, { exact: true }).first()).toBeVisible();
  await controler(page, 'utilisateurs-ar');
});

test('SOC-97 tableaux de bord en vue étroite', async ({ openPage, newTenant }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, viewport: PHONE, path: '/dashboards' });
  await expect(page.locator('[data-widget="kpis"]')).toBeVisible();
  await controler(page, 'dashboards-etroit');
});

test('SOC-97 utilisateurs en vue étroite', async ({ openPage, newTenant, apiAs, uniq }) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const user = await createUser(api, { username: uniq('soc97') });
  const page = await openPage({ as: tenant, viewport: PHONE, path: '/admin/users' });
  await expect(page.getByText(user.username, { exact: true }).first()).toBeVisible();
  await controler(page, 'utilisateurs-etroit');
});
