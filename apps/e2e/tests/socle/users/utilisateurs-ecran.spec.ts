/**
 * Écran « Utilisateurs » (`apps/web/app/admin/users/UsersPanel.tsx`) : parcours d'un administrateur.
 * Scénarios SOC-20 à SOC-28 et SOC-93 à SOC-95 (le smoke de connexion est dans `tests/smoke`).
 *
 * Libellés repris du code : onglets « Comptes » / « Invitations », bouton « Ajouter un utilisateur »,
 * modale « Nouvel utilisateur » / « Modifier « <identifiant> » », boutons « Créer » / « Enregistrer »,
 * action de ligne « Modifier <identifiant> », menu « Autres actions pour <identifiant> ».
 */
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import {
  createRole,
  createUser,
  loginToken,
  rawGet,
  TEST_PASSWORD,
} from '../_helpers/accounts';
import { contextWithToken } from '../_helpers/session';
import {
  afterReload,
  anyConfidentialite,
  escapeRe,
  getUser,
  login,
  rawLogin,
  roleName,
  pickOption,
  type ApiLike,
  type Me,
} from '../_helpers/tache-a';

/** Ouvre l'écran et attend la liste des comptes. */
async function openUsers(page: Page) {
  await afterReload(page, '/users', () => page.goto('/admin/users'));
  await expect(page.getByRole('heading', { name: 'Utilisateurs', exact: true })).toBeVisible();
}

/** Filtre l'annuaire (paginé par 10) sur un identifiant et renvoie sa ligne. */
async function rowOf(page: Page, username: string) {
  await page.getByRole('textbox', { name: 'Rechercher un compte' }).fill(username);
  return page.getByRole('row', { name: new RegExp(escapeRe(username)) });
}

/** Ouvre la fiche « Modifier » d'un compte. */
async function openEdit(page: Page, username: string) {
  const row = await rowOf(page, username);
  await row.getByRole('button', { name: `Modifier ${username}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: `Modifier « ${username} »` });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Choisit une action du menu « Autres actions » d'un compte. */
async function rowAction(page: Page, username: string, action: string) {
  const row = await rowOf(page, username);
  await row.getByRole('button', { name: `Autres actions pour ${username}`, exact: true }).click();
  await page.getByRole('menuitem', { name: action, exact: true }).click();
}

/** Attend la réponse d'un POST/DELETE sur `/api/users/...`. */
function userCall(page: Page, method: 'POST' | 'DELETE', path: string) {
  return page.waitForResponse(
    (r) => r.request().method() === method && new URL(r.url()).pathname === `/api/users/${path}`,
  );
}

const PASSWORD_LABEL = 'Mot de passe provisoire (6 caractères min.)';
const EDIT_PASSWORD_LABEL = 'Mot de passe provisoire (laisser vide pour ne pas changer)';

/** Enregistre la fiche ouverte et attend la réponse du PATCH. */
async function saveEdit(page: Page, dialog: Locator, userId: number) {
  const patched = page.waitForResponse(
    (r) => r.request().method() === 'PATCH' && new URL(r.url()).pathname === `/api/users/${userId}`,
  );
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();
  expect((await patched).status()).toBe(200);
  // `.last()` : un test peut enregistrer deux fois de suite, le premier message n'a pas encore disparu.
  await expect(page.getByText('Utilisateur modifié').last()).toBeVisible();
  await expect(dialog).toBeHidden();
}

test.describe('Écran Utilisateurs', () => {
  test('SOC-20 liste des comptes : onglets, colonnes, recherche, compte du seed non listé', async ({
    page,
    api,
    uniq,
  }) => {
    const role = await createRole(api, { name: roleName(uniq, 'SOC20'), menuKeys: ['/search'] });
    const user = await createUser(api, { roleId: role.roleId, mustChangePwd: 'keep' });

    await openUsers(page);
    await expect(page.getByRole('tab', { name: 'Comptes', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('tab', { name: 'Invitations', exact: true })).toBeVisible();
    for (const col of [
      'Nom d’utilisateur',
      'Nature de l’identifiant',
      'Adresse e-mail',
      'Rôle',
      'État',
      'Dernière connexion',
    ]) {
      await expect(page.getByRole('columnheader', { name: col, exact: true })).toBeVisible();
    }

    const row = await rowOf(page, user.username);
    await expect(row).toHaveCount(1);
    await expect(row.getByText(role.name)).toBeVisible();
    await expect(row.getByText('Identifiant libre', { exact: true })).toBeVisible();
    await expect(row.getByText('Actif', { exact: true })).toBeVisible();
    await expect(row.getByText('Jamais', { exact: true })).toBeVisible();

    // Le compte `admin` du seed n'est pas listé par l'écran.
    await page.getByRole('textbox', { name: 'Rechercher un compte' }).fill('admin');
    await expect(
      page.getByRole('row').filter({ has: page.getByText('admin', { exact: true }) }),
    ).toHaveCount(0);

    // Recherche sans résultat : état vide explicite.
    await page.getByRole('textbox', { name: 'Rechercher un compte' }).fill(uniq('introuvable'));
    await expect(page.getByText('Aucun compte trouvé')).toBeVisible();
  });

  test('SOC-21 création nominale : le compte se connecte et doit changer son mot de passe', async ({
    page,
    api,
    uniq,
    request,
  }) => {
    const role = await createRole(api, { name: roleName(uniq, 'SOC21'), menuKeys: ['/search'] });
    const username = uniq('e2e-soc21');

    await openUsers(page);
    await page.getByRole('button', { name: 'Ajouter un utilisateur' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvel utilisateur' });
    // La fenêtre place le focus sur le premier champ à la fin de son ouverture : saisir ensuite.
    await expect(dialog.getByLabel('Nom d’utilisateur')).toBeFocused();
    await expect(dialog).toBeVisible();
    // La modale place elle-même le curseur une fois ouverte : on l’attend avant de saisir.
    await expect(dialog.getByLabel('Nom d’utilisateur')).toBeFocused();
    await dialog.getByLabel('Nom d’utilisateur').fill(username);
    await dialog.getByLabel('Prénom').fill('Awa');
    await dialog.getByLabel(/^Nom\W*$/).fill('Koné');
    await dialog.getByLabel('Adresse e-mail').fill(`${username}@exemple.test`);
    await dialog.getByLabel(PASSWORD_LABEL).fill(TEST_PASSWORD);
    await pickOption(page, dialog.getByLabel('Rôle', { exact: true }), role.name);

    const created = page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/users',
    );
    await dialog.getByRole('button', { name: 'Créer' }).click();
    expect((await created).status()).toBe(201);
    await expect(page.getByText('Utilisateur créé')).toBeVisible();
    await expect(dialog).toBeHidden();

    const row = await rowOf(page, username);
    await expect(row).toHaveCount(1);
    await expect(row.getByText(role.name)).toBeVisible();
    await expect(row.getByText(`${username}@exemple.test`)).toBeVisible();

    // Connexion : mot de passe provisoire, changement exigé. (L'étape de changement imposée à la
    // première connexion côté écran — `login/FirstLoginStep.tsx` — relève des specs de l'écran de
    // connexion, pas de celles-ci.)
    const session = await login(request, username, TEST_PASSWORD);
    expect(session.mustChangePwd).toBe(true);
    expect(session.isAdmin).toBe(false);
    const me = await request.get('/api/auth/me', {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    const self = (await me.json()) as Me;
    expect(self.mustChangePwd).toBe(true);
    expect((await getUser(api, self.userId)).mustChangePwd).toBe(true);
  });

  test('SOC-21 mot de passe provisoire : la connexion signale le changement à faire', async ({
    request,
    api,
  }) => {
    const user = await createUser(api, { mustChangePwd: 'keep' });
    const body = await login(request, user.username, user.password);
    expect(body.mustChangePwd).toBe(true);
    const me = await request.get('/api/auth/me', { headers: { Authorization: `Bearer ${body.accessToken}` } });
    expect(me.status()).toBe(200);
    expect(((await me.json()) as { mustChangePwd: boolean }).mustChangePwd).toBe(true);
  });

  test('SOC-22 erreurs de saisie : champs obligatoires, e-mail, mot de passe ; adresse facultative', async ({
    page,
    api,
    uniq,
  }) => {
    const username = uniq('e2e-soc22');
    let posts = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/users') posts += 1;
    });
    await openUsers(page);
    await page.getByRole('button', { name: 'Ajouter un utilisateur' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvel utilisateur' });
    // La fenêtre place le focus sur le premier champ à la fin de son ouverture : saisir ensuite.
    await expect(dialog.getByLabel('Nom d’utilisateur')).toBeFocused();
    const create = dialog.getByRole('button', { name: 'Créer', exact: true });
    const email = dialog.getByLabel('Adresse e-mail');
    const password = dialog.getByLabel(PASSWORD_LABEL);

    await test.step('tout vide : chaque champ obligatoire est signalé', async () => {
      await create.click();
      for (const message of [
        'Saisissez un nom d’utilisateur.',
        'Saisissez le prénom.',
        'Saisissez le nom.',
        'Saisissez un mot de passe.',
      ]) {
        await expect(dialog.getByText(message, { exact: true })).toBeVisible();
      }
    });

    await dialog.getByLabel('Nom d’utilisateur').fill(username);
    await dialog.getByLabel('Prénom').fill('Awa');
    await dialog.getByLabel(/^Nom\W*$/).fill('Koné');

    await test.step('e-mail et mot de passe refusés', async () => {
      await password.fill(TEST_PASSWORD);
      await email.fill('pas-une-adresse');
      await create.click();
      await expect(dialog.getByText('Cette adresse e-mail n’est pas valide.')).toBeVisible();
      await email.fill('');
      await password.fill('12345');
      await create.click();
      await expect(dialog.getByText('Le mot de passe doit contenir au moins 6 caractères.')).toBeVisible();
      // Espace en bordure : l'écran de connexion rogne la saisie, le compte serait inaccessible.
      await password.fill(' 123456');
      await create.click();
      await expect(dialog.getByText('Le mot de passe ne doit ni commencer ni finir par un espace.')).toBeVisible();
      await expect(dialog).toBeVisible();
      expect(posts).toBe(0);
    });
    // Locale Ant Design fr_FR (`components/Providers.tsx`) : « Annuler ».
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toBeHidden();

    // Même règles côté API (l'écran n'est pas la seule porte) : 400, aucun compte créé.
    const base = {
      username,
      firstName: 'Awa',
      lastName: 'Koné',
      email: `${username}@exemple.test`,
      password: TEST_PASSWORD,
    };
    for (const body of [
      { ...base, email: 'pas-une-adresse' },
      { ...base, password: '12345' },
      { ...base, password: ` ${TEST_PASSWORD}` },
      { ...base, username: '   ' },
      { ...base, username: `${username}@exemple.test` },
      { ...base, firstName: 'x'.repeat(51) },
    ]) {
      const res = await (api as ApiLike).raw.post('/users', body);
      expect(res.status(), JSON.stringify(body)).toBe(400);
    }
    const users: { username: string }[] = await api.get('/users');
    expect(users.some((u) => u.username === username)).toBe(false);

    // Sans adresse e-mail, le compte se crée ; la liste le dit.
    const { email: _omitted, ...withoutEmail } = base;
    expect((await (api as ApiLike).raw.post('/users', withoutEmail)).status()).toBe(201);
    await openUsers(page);
    const row = await rowOf(page, username);
    await expect(row.getByText('Aucune — pas de notification')).toBeVisible();
  });

  test('SOC-23 identifiant déjà utilisé : message lisible, modale conservée', async ({ page, api, uniq }) => {
    const existing = await createUser(api, { mustChangePwd: 'keep' });

    await openUsers(page);
    await page.getByRole('button', { name: 'Ajouter un utilisateur' }).click();
    const dialog = page.getByRole('dialog', { name: 'Nouvel utilisateur' });
    // La fenêtre place le focus sur le premier champ à la fin de son ouverture : saisir ensuite.
    await expect(dialog.getByLabel('Nom d’utilisateur')).toBeFocused();
    await dialog.getByLabel('Nom d’utilisateur').fill(existing.username);
    await dialog.getByLabel('Prénom').fill('Awa');
    await dialog.getByLabel(/^Nom\W*$/).fill('Koné');
    await dialog.getByLabel('Adresse e-mail').fill(`${uniq('dup')}@exemple.test`);
    await dialog.getByLabel(PASSWORD_LABEL).fill(TEST_PASSWORD);

    const created = page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/users',
    );
    await dialog.getByRole('button', { name: 'Créer' }).click();
    expect((await created).status()).toBe(409);
    await expect(
      page.getByText('Cet identifiant n’est pas disponible. Choisissez-en un autre.'),
    ).toBeVisible();
    await expect(dialog).toBeVisible();

    // API : identifiant identique, puis identique à un espace final près (rogné) → 409.
    for (const username of [existing.username, ` ${existing.username} `]) {
      const res = await (api as ApiLike).raw.post('/users', {
        username,
        firstName: 'Awa',
        lastName: 'Koné',
        email: `${uniq('dup')}@exemple.test`,
        password: TEST_PASSWORD,
      });
      expect(res.status(), `identifiant « ${username} »`).toBe(409);
    }
  });

  test('SOC-24 modification du rôle et de l’habilitation de confidentialité', async ({
    page,
    api,
    uniq,
    apiAs,
  }) => {
    const roleA = await createRole(api, { name: roleName(uniq, 'SOC24a'), menuKeys: ['/search'] });
    const roleB = await createRole(api, { name: roleName(uniq, 'SOC24b'), menuKeys: ['/admin/dossiers'] });
    const conf = await anyConfidentialite(api, uniq);
    const user = await createUser(api, { roleId: roleA.roleId });

    await openUsers(page);
    const dialog = await openEdit(page, user.username);
    await pickOption(page, dialog.getByLabel('Rôle', { exact: true }), roleB.name);
    await pickOption(page, dialog.getByLabel('Habilitation de confidentialité'), conf.label, { search: false });
    await saveEdit(page, dialog, user.userId);

    const row = await rowOf(page, user.username);
    await expect(row.getByText(roleB.name)).toBeVisible();

    const saved = await getUser(api, user.userId);
    expect(saved.roleId).toBe(roleB.roleId);
    expect(saved.confidentialiteId).toBe(conf.confidentialiteId);

    // Effet immédiat sur les menus de l'utilisateur, sans reconnexion.
    const me: Me = await (await apiAs(user.username, user.password)).get('/auth/me');
    expect(me.role?.roleId).toBe(roleB.roleId);
    expect(me.menuKeys).toContain('/admin/dossiers');
    expect(me.menuKeys).not.toContain('/search');
  });

  test('SOC-25 désactivation depuis la liste : confirmation, connexion refusée, réactivation', async ({
    page,
    api,
    request,
  }) => {
    const user = await createUser(api, {});

    await openUsers(page);
    await rowAction(page, user.username, 'Désactiver');
    const confirm = page.getByRole('dialog').filter({ hasText: `Désactiver le compte « ${user.username} » ?` });
    await expect(confirm.getByText('Le compte n’est pas supprimé.', { exact: false })).toBeVisible();
    const disabled = userCall(page, 'POST', `${user.userId}/disable`);
    await confirm.getByRole('button', { name: 'Désactiver', exact: true }).click();
    expect((await disabled).status()).toBe(200);
    await expect(page.getByText('Compte désactivé', { exact: true })).toBeVisible();

    const row = await rowOf(page, user.username);
    await expect(row.getByText('Désactivé', { exact: true })).toBeVisible();
    expect((await getUser(api, user.userId)).isDisabled).toBe(true);
    expect((await rawLogin(request, user.username, user.password)).status()).toBe(403);

    // Réversible : réactivé, le compte se reconnecte.
    const enabled = userCall(page, 'POST', `${user.userId}/enable`);
    await rowAction(page, user.username, 'Réactiver');
    expect((await enabled).status()).toBe(200);
    await expect(page.getByText('Compte réactivé')).toBeVisible();
    await expect(row.getByText('Actif', { exact: true })).toBeVisible();
    expect((await rawLogin(request, user.username, user.password)).status()).toBe(201);
  });

  test('SOC-27 nouveau mot de passe saisi dans la fiche : l’ancien est refusé', async ({ page, api, request }) => {
    const user = await createUser(api, {});
    const next = 'Fiche-9876!';

    await openUsers(page);
    const dialog = await openEdit(page, user.username);
    await dialog.getByLabel(EDIT_PASSWORD_LABEL).fill(next);
    await saveEdit(page, dialog, user.userId);

    expect((await rawLogin(request, user.username, user.password)).status()).toBe(401);
    expect((await rawLogin(request, user.username, next)).status()).toBe(201);
  });

  // Hypothèse métier appliquée (option prudente, voir rapport) : le mot de passe saisi dans la fiche
  // (`PATCH /users/:id { password }`, seul chemin de l'écran) est provisoire, comme
  // `POST /users/:id/reset-password` (users.service.ts, updateUser).
  test('SOC-27 mot de passe changé depuis la fiche : changement exigé à la connexion', async ({
    page,
    api,
    request,
  }) => {
    const user = await createUser(api, {});
    await openUsers(page);
    const dialog = await openEdit(page, user.username);
    await dialog.getByLabel(EDIT_PASSWORD_LABEL).fill('Fiche-9876!');
    await saveEdit(page, dialog, user.userId);
    expect((await login(request, user.username, 'Fiche-9876!')).mustChangePwd).toBe(true);
  });

  test('SOC-28 suppression : confirmation, compte retiré, connexion refusée', async ({ page, api, request }) => {
    const user = await createUser(api, {});

    await openUsers(page);

    // Annuler ne supprime rien.
    await rowAction(page, user.username, 'Supprimer');
    const confirm = page.getByRole('dialog').filter({ hasText: `Supprimer l’utilisateur « ${user.username} » ?` });
    await expect(confirm.getByText('Cette action est définitive.')).toBeVisible();
    await confirm.getByRole('button', { name: 'Annuler' }).click();
    await expect(confirm).toBeHidden();
    await expect(await rowOf(page, user.username)).toHaveCount(1);

    // Confirmer supprime.
    await rowAction(page, user.username, 'Supprimer');
    const deleted = userCall(page, 'DELETE', `${user.userId}`);
    await confirm.getByRole('button', { name: 'Supprimer', exact: true }).click();
    expect((await deleted).status()).toBe(200);
    await expect(page.getByText('Utilisateur supprimé')).toBeVisible();

    await expect(await rowOf(page, user.username)).toHaveCount(0);
    expect((await rawLogin(request, user.username, user.password)).status()).toBe(401);
  });

  test('SOC-93 réinitialisation depuis la liste : mot de passe provisoire, changement exigé', async ({
    page,
    api,
    request,
  }) => {
    const user = await createUser(api, {});
    const next = 'Liste-2468!';

    await openUsers(page);
    await rowAction(page, user.username, 'Réinitialiser le mot de passe');
    const dialog = page.getByRole('dialog', { name: `Réinitialiser le mot de passe de « ${user.username} »` });
    const submit = dialog.getByRole('button', { name: 'Définir le mot de passe' });
    const password = dialog.getByLabel(PASSWORD_LABEL);
    await expect(submit).toBeDisabled();
    await password.fill('12345');
    await expect(submit).toBeDisabled();
    await password.fill(next);
    const reset = userCall(page, 'POST', `${user.userId}/reset-password`);
    await submit.click();
    expect((await reset).ok()).toBe(true);
    await expect(
      page.getByText('Mot de passe provisoire défini. La personne devra le changer à sa prochaine connexion.'),
    ).toBeVisible();

    expect((await rawLogin(request, user.username, user.password)).status()).toBe(401);
    expect((await login(request, user.username, next)).mustChangePwd).toBe(true);
  });

  test('SOC-94 fermeture des sessions depuis la liste : jeton émis refusé, mot de passe conservé', async ({
    page,
    api,
    request,
  }) => {
    const user = await createUser(api, {});
    const { accessToken } = await loginToken(user.username, user.password);
    expect((await rawGet('auth/me', accessToken)).status).toBe(200);

    await openUsers(page);
    await rowAction(page, user.username, 'Fermer les sessions');
    const confirm = page.getByRole('dialog').filter({ hasText: `Fermer les sessions de « ${user.username} » ?` });
    const closed = userCall(page, 'POST', `${user.userId}/close-sessions`);
    await confirm.getByRole('button', { name: 'Fermer les sessions', exact: true }).click();
    expect((await closed).status()).toBe(200);
    await expect(page.getByText('Sessions fermées')).toBeVisible();

    const after = await rawGet('auth/me', accessToken);
    expect(after.status).toBe(401);
    expect((after.body as { errorCode?: string }).errorCode).toBe('SESSION_REVOKED');
    expect((await rawLogin(request, user.username, user.password)).status()).toBe(201);
  });

  test('SOC-95 sur son propre compte : ni désactivation, ni suppression, ni fermeture proposées', async ({
    browser,
    baseURL,
    api,
  }) => {
    const chef = await createUser(api, { isAdmin: true });
    const { accessToken } = await loginToken(chef.username, chef.password);
    const { context, page } = await contextWithToken(browser, baseURL, accessToken);
    try {
      await openUsers(page);
      const row = await rowOf(page, chef.username);
      await expect(row.getByRole('button', { name: `Modifier ${chef.username}`, exact: true })).toBeVisible();
      await row.getByRole('button', { name: `Autres actions pour ${chef.username}`, exact: true }).click();
      await expect(page.getByRole('menuitem', { name: 'Affecter un groupe', exact: true })).toBeVisible();
      for (const name of ['Désactiver', 'Supprimer', 'Fermer les sessions', 'Réinitialiser le mot de passe']) {
        await expect(page.getByRole('menuitem', { name, exact: true })).toHaveCount(0);
      }
    } finally {
      await context.close();
    }
  });
});

test('SOC-102 identifiant très long à 1280 px : coupé, complet au survol, rien sous les actions', async ({
  openPage,
  newTenant,
  apiAs,
  uniq,
}) => {
  const tenant = await newTenant();
  const api = await apiAs(tenant.admin.username, tenant.admin.password);
  const username = `${uniq('soc102')}-identifiant-vraiment-tres-long-pour-la-colonne`;
  await createUser(api, { username });
  const page = await openPage({ as: tenant, path: '/admin/users' });
  await page.setViewportSize({ width: 1280, height: 900 });

  const nom = page.getByTitle(username, { exact: true });
  await expect(nom).toBeVisible();
  await expect.poll(() => nom.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
  // Le tableau tient dans la page : aucune colonne n’est hors champ ni sous la colonne d’actions.
  await expect
    .poll(() =>
      page.locator('.ant-table-content').evaluate((e) => e.scrollWidth - e.clientWidth),
    )
    .toBeLessThanOrEqual(1);
  await expect(page.getByRole('columnheader', { name: 'Dernière connexion' })).toBeInViewport();
});
