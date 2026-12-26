/**
 * Sécurité Documentaire — « Confidentialité des utilisateurs »
 * (`/admin/securite/confidentialite-utilisateurs`) : affectation EN MASSE de l'habilitation via
 * `PATCH /users/confidentialite`, ouverte au menu « Utilisateurs » OU à ce menu-ci. Le niveau d'un
 * administrateur n'est changé que par un administrateur.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { anyConfidentialite, createRestrictedUser, createRole, createUser } from '../_helpers/accounts';
import {
  ACCESS_DENIED_TEXT,
  SECURITY_MENU,
  UNKNOWN_ID,
  confirmPopover,
  findUser,
  openModule,
  pickOption,
  waitApi,
} from '../_helpers/securite';

const PAGE = '/admin/securite/confidentialite-utilisateurs';
/** Compte super-admin du seed, que l'écran ne propose pas. */
const PROTECTED_ADMIN = 'admin';

async function openPage(page: Page) {
  const users = waitApi(page, 'GET', '/users');
  await page.goto(PAGE);
  expect((await users).status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Confidentialité des utilisateurs' })).toBeVisible();
}

/** Restreint la table aux deux comptes du test (préfixe commun) et les coche. */
async function selectPair(page: Page, prefix: string, usernames: string[]) {
  await page.getByLabel('Rechercher').fill(prefix);
  for (const username of usernames) {
    const row = page.getByRole('row', { name: new RegExp(username) });
    await expect(row).toBeVisible();
    await row.getByRole('checkbox').check();
  }
  await expect(page.getByRole('button', { name: `Appliquer (${usernames.length})` })).toBeEnabled();
}

test('SOC-47 affecter un niveau à plusieurs utilisateurs en une fois', async ({ page, api, uniq }) => {
  const level = await anyConfidentialite(api, uniq);
  const prefix = uniq('soc47');
  const a = await createUser(api, { username: `${prefix}-a` });
  const b = await createUser(api, { username: `${prefix}-b` });

  await openPage(page);
  await selectPair(page, prefix, [a.username, b.username]);
  await pickOption(page, page.getByLabel('Niveau à appliquer'), level.label);
  await page.getByRole('button', { name: 'Appliquer (2)' }).click();
  const patched = waitApi(page, 'PATCH', '/users/confidentialite');
  await confirmPopover(page, 'Appliquer');
  expect((await patched).status()).toBe(200);
  await expect(page.getByText('Niveau appliqué à 2 utilisateurs.')).toBeVisible();
  // Sélection remise à zéro, colonne « Confidentialité actuelle » à jour.
  await expect(page.getByRole('button', { name: 'Appliquer (0)' })).toBeDisabled();
  await expect(page.getByRole('row', { name: new RegExp(a.username) })).toContainText(level.label);

  for (const u of [a, b]) {
    expect((await findUser(api, u.userId)).confidentialiteId).toBe(level.confidentialiteId);
  }
});

test('SOC-48 retirer l’habilitation (aucun niveau) : avertissement puis retrait effectif', async ({
  page,
  api,
  uniq,
}) => {
  const level = await anyConfidentialite(api, uniq);
  const prefix = uniq('soc48');
  const a = await createUser(api, { username: `${prefix}-a`, confidentialiteId: level.confidentialiteId });
  const b = await createUser(api, { username: `${prefix}-b`, confidentialiteId: level.confidentialiteId });

  await openPage(page);
  await selectPair(page, prefix, [a.username, b.username]);
  await expect(page.getByText('Aucun niveau sélectionné')).toBeVisible();
  await expect(page.getByText(/RETIRERA l’habilitation de 2 utilisateurs/)).toBeVisible();

  await page.getByRole('button', { name: 'Appliquer (2)' }).click();
  const patched = waitApi(page, 'PATCH', '/users/confidentialite');
  await confirmPopover(page, 'Retirer');
  expect((await patched).status()).toBe(200);
  await expect(page.getByText('Niveau appliqué à 2 utilisateurs.')).toBeVisible();

  for (const u of [a, b]) expect((await findUser(api, u.userId)).confidentialiteId).toBeNull();
});

test('SOC-49 le compte « admin » n’est pas proposé à l’écran', async ({ page }) => {
  await openPage(page);
  await page.getByLabel('Rechercher').fill(PROTECTED_ADMIN);
  await expect(page.getByRole('cell', { name: PROTECTED_ADMIN, exact: true })).toHaveCount(0);
});

test('SOC-49 non-administrateur : changer le niveau d’un administrateur est réservé aux administrateurs', async ({
  api,
  apiAs,
  uniq,
}) => {
  const level = await anyConfidentialite(api, uniq);
  const holder = await createRestrictedUser(api, uniq, [SECURITY_MENU.userConfidentiality]);
  const boss = await createUser(api, { username: uniq('soc49-adm'), isAdmin: true });
  const target = await createUser(api, { username: uniq('soc49-usr') });
  const as = await apiAs(holder.username, holder.password);

  const res = await as.raw.patch('/users/confidentialite', {
    userIds: [boss.userId, target.userId],
    confidentialiteId: level.confidentialiteId,
  });
  expect(res.status()).toBe(403);
  expect(((await res.json()) as { errorCode?: string }).errorCode).toBe('ADMIN_REQUIRED');
  // Toute la demande est refusée : aucun des deux comptes n'est modifié.
  expect((await findUser(api, boss.userId)).confidentialiteId).toBeNull();
  expect((await findUser(api, target.userId)).confidentialiteId).toBeNull();
});

test.describe('SOC-49 écran d’un non-administrateur', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('SOC-49 les administrateurs ne sont pas sélectionnables, ni un à un ni par « Sélectionner tout »', async ({
    page,
    api,
    loginAs,
    uniq,
  }) => {
    const holder = await createRestrictedUser(api, uniq, [SECURITY_MENU.userConfidentiality]);
    const prefix = uniq('soc49ui');
    const boss = await createUser(api, { username: `${prefix}-adm`, isAdmin: true });
    const target = await createUser(api, { username: `${prefix}-usr` });
    await loginAs(page, holder.username, holder.password);
    await expect(page).toHaveURL(new RegExp(`${PAGE}$`));

    await openPage(page);
    await page.getByLabel('Rechercher').fill(prefix);
    const bossBox = page.getByRole('row', { name: new RegExp(boss.username) }).getByRole('checkbox');
    const targetBox = page.getByRole('row', { name: new RegExp(target.username) }).getByRole('checkbox');
    await expect(bossBox).toBeDisabled();
    await expect(targetBox).toBeEnabled();
    await expect(page.getByText(/ces comptes ne sont pas sélectionnables/)).toBeVisible();

    await page.getByRole('button', { name: 'Sélectionner tout le monde (1)' }).click();
    await expect(targetBox).toBeChecked();
    await expect(bossBox).not.toBeChecked();
    await expect(page.getByRole('button', { name: 'Appliquer (1)' })).toBeEnabled();
  });
});

test('SOC-50 titulaire du seul menu de cet écran : il habilite ; le rôle et les autres champs ne changent pas', async ({
  api,
  apiAs,
  uniq,
}) => {
  const level = await anyConfidentialite(api, uniq);
  const holder = await createRestrictedUser(api, uniq, [SECURITY_MENU.userConfidentiality]);
  const otherRole = await createRole(api, { name: uniq('soc50-role'), menuKeys: [] });
  const target = await createUser(api, { username: uniq('soc50-cible') });
  const as = await apiAs(holder.username, holder.password);

  // Lecture de l'annuaire : permise par ce menu (l'écran en a besoin).
  expect((await as.raw.get('/users')).status()).toBe(200);

  // Champs étrangers au schéma (`bulkConfidentialiteSchema`) : ignorés, jamais appliqués.
  const res = await as.raw.patch('/users/confidentialite', {
    userIds: [target.userId, holder.userId],
    confidentialiteId: level.confidentialiteId,
    isAdmin: true,
    roleId: otherRole.roleId,
    password: 'Autre-1234!',
  });
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ updated: 2 });

  const t = await findUser(api, target.userId);
  expect(t).toMatchObject({ isAdmin: false, roleId: null, confidentialiteId: level.confidentialiteId });
  const h = await findUser(api, holder.userId);
  expect(h).toMatchObject({ isAdmin: false, roleId: holder.roleId });
  // Le mot de passe n'a pas changé : l'ancien fonctionne toujours.
  await expect(apiAs(target.username, target.password)).resolves.toBeTruthy();

  // Les écritures du menu « Utilisateurs » lui restent fermées.
  expect((await as.raw.patch(`/users/${target.userId}`, { isAdmin: true })).status()).toBe(403);
  expect((await as.raw.patch(`/users/${holder.userId}`, { roleId: otherRole.roleId })).status()).toBe(403);
  expect(
    (
      await as.raw.post('/users', {
        username: uniq('soc50-autre'),
        firstName: 'Autre',
        lastName: 'E2E',
        email: 'autre@e2e.test',
        password: 'Init-1234!',
        isAdmin: true,
      })
    ).status(),
  ).toBe(403);
});

test('SOC-51 saisies invalides : refus en 400', async ({ api, uniq }) => {
  const target = await createUser(api, { username: uniq('soc51') });
  const cases: Array<[string, unknown]> = [
    ['liste vide', { userIds: [], confidentialiteId: null }],
    ['niveau absent (le null doit être explicite)', { userIds: [target.userId] }],
    ['identifiant non entier', { userIds: ['x'], confidentialiteId: null }],
    ['niveau non entier', { userIds: [target.userId], confidentialiteId: 'Secret' }],
  ];
  for (const [name, body] of cases) {
    expect((await api.raw.patch('/users/confidentialite', body)).status(), name).toBe(400);
  }
});

test('SOC-51 niveau inexistant : refus 404 lisible, rien d’écrit', async ({
  api,
  uniq,
}) => {
  const target = await createUser(api, { username: uniq('soc51-fk') });
  const res = await api.raw.patch('/users/confidentialite', {
    userIds: [target.userId],
    confidentialiteId: UNKNOWN_ID,
  });
  expect(res.status()).toBe(404);
  expect(JSON.stringify(await res.json())).toContain('Niveau de confidentialité introuvable');
  expect((await findUser(api, target.userId)).confidentialiteId).toBeNull();
});

test('SOC-52 sans le menu : annuaire et affectation refusés (403)', async ({ api, apiAs, uniq }) => {
  const restricted = await createRestrictedUser(api, uniq, ['/admin/dossiers']);
  const as = await apiAs(restricted.username, restricted.password);
  expect((await as.raw.get('/users')).status()).toBe(403);
  expect(
    (await as.raw.patch('/users/confidentialite', { userIds: [restricted.userId], confidentialiteId: null })).status(),
  ).toBe(403);
});

test.describe('SOC-52 interface pour un utilisateur sans le menu', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('SOC-52 menu absent de la barre latérale', async ({ page, api, loginAs, uniq }) => {
    const restricted = await createRestrictedUser(api, uniq, ['/admin/dossiers']);
    await loginAs(page, restricted.username, restricted.password);
    await expect(page).toHaveURL(/\/admin\/dossiers$/);
    const panel = await openModule(page, 'Réglages');
    await expect(panel.getByText('Paramétrage Archives', { exact: true })).toBeVisible();
    await expect(panel.getByText('Sécurité Documentaire', { exact: true })).toHaveCount(0);
  });

  // L'annuaire et l'affectation sont refusés par l'API (403, test précédent). L'écran ouvert par son
  // adresse doit afficher le refus dès l'ouverture plutôt qu'une liste vide : décision utilisateur,
  // règle portée par `AuthShell`.
  test(`SOC-52 écran ouvert par URL sans le menu : « Accès refusé » dès l'ouverture`, async ({
    page,
    api,
    loginAs,
    uniq,
  }) => {
    const restricted = await createRestrictedUser(api, uniq, ['/admin/dossiers']);
    await loginAs(page, restricted.username, restricted.password);
    await page.goto(PAGE);
    await expect(page.getByText(ACCESS_DENIED_TEXT)).toBeVisible();
  });
});
