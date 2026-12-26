/**
 * Connexion et session — au-delà du smoke du lot 0 (connexion réussie/refusée, déconnexion).
 *
 * Écran : apps/web/app/login/page.tsx ; garde : components/AuthShell.tsx ; 401 : lib/api.ts.
 */
import { test, expect } from '../../../fixtures';
import {
  createUser,
  disableUser,
  enableUser,
  loginToken,
  rawGet,
  rawLogin,
} from '../_helpers/accounts';
import { E2E_JWT_SECRET, forgedToken, resignedToken } from '../_helpers/jwt';
import {
  escapeRegExp,
  loginForm,
  logoutFromTopBar,
  sidebar,
  storedToken,
  submitLogin,
  userMenuButton,
} from '../_helpers/session';

const INVALID_CREDENTIALS =
  'Identifiants invalides — vérifiez votre nom d’utilisateur et votre mot de passe.';

/** Destination « connexion » : l'adresse peut porter `?next=` et `expired=1`. */
const LOGIN_URL = /\/login(\?|$)/;

const NO_ORGANISATION = "Aucune organisation n'est accessible avec ce compte.";

const isLoginCall = (url: string) => url.endsWith('/api/auth/login');

test.describe('sans session', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('SOC-01 champs vides : validations du formulaire, aucun appel à l’API', async ({ page }) => {
    let loginCalls = 0;
    page.on('request', (r) => {
      if (isLoginCall(r.url())) loginCalls += 1;
    });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
    const form = loginForm(page);

    await form.submit.click();
    await expect(page.getByText('Saisissez votre nom d’utilisateur.')).toBeVisible();
    await expect(page.getByText('Saisissez votre mot de passe.')).toBeVisible();

    await form.username.fill('quelqu.un');
    await form.submit.click();
    await expect(page.getByText('Saisissez votre nom d’utilisateur.')).toBeHidden();
    await expect(page.getByText('Saisissez votre mot de passe.')).toBeVisible();

    await expect(page).toHaveURL(LOGIN_URL);
    expect(loginCalls).toBe(0);
  });

  test('SOC-02 identifiants faux refusés avec message ; espaces de fin tolérés', async ({
    page,
    api,
    uniq,
  }) => {
    const user = await createUser(api, { username: uniq('soc02') });

    const attempts: Array<[string, string, string]> = [
      ['mot de passe faux', user.username, 'mauvais-mdp'],
      ['utilisateur inconnu', uniq('inconnu'), user.password],
    ];
    for (const [label, username, password] of attempts) {
      await test.step(label, async () => {
        const resp = page.waitForResponse((r) => isLoginCall(r.url()));
        await submitLogin(page, username, password);
        expect((await resp).status()).toBe(401);
        await expect(page.getByText(INVALID_CREDENTIALS)).toBeVisible();
        await expect(page).toHaveURL(LOGIN_URL);
        expect(await storedToken(page)).toBeNull();
      });
    }

    await test.step('espaces de fin (autofill) retirés : la connexion aboutit', async () => {
      await submitLogin(page, `${user.username}  `, `${user.password} `);
      // Compte sans rôle : il arrive sur sa boîte de tâches.
      await expect(page).toHaveURL(/\/workflows\/boite$/);
      expect(await storedToken(page)).not.toBeNull();
    });
  });

  test('SOC-03 compte désactivé dans l’organisation : connexion refusée, puis rétablie', async ({
    page,
    api,
    uniq,
  }) => {
    const user = await createUser(api, { username: uniq('soc03') });
    await disableUser(api, user.userId);

    const refused = await rawLogin(user.username, user.password);
    expect(refused.status).toBe(403);
    expect((refused.body as unknown as { errorCode?: string }).errorCode).toBe('NO_TENANT_ACCESS');

    const resp = page.waitForResponse((r) => isLoginCall(r.url()));
    await submitLogin(page, user.username, user.password);
    expect((await resp).status()).toBe(403);
    await expect(page.getByText(NO_ORGANISATION)).toBeVisible();
    await expect(page).toHaveURL(LOGIN_URL);
    expect(await storedToken(page)).toBeNull();

    // Un mot de passe faux garde le message générique.
    expect((await rawLogin(user.username, 'mauvais-mdp')).status).toBe(401);

    await enableUser(api, user.userId);
    expect((await rawLogin(user.username, user.password)).status).toBe(201);
  });

  test('SOC-04 jeton absent ou altéré : écran → /login (jeton effacé), API → 401', async ({
    page,
  }) => {
    await test.step('sans jeton, une page protégée renvoie vers /login', async () => {
      // « /dashboards » est couvert par le smoke SMK-03.
      for (const path of ['/admin/users', '/profil']) {
        await page.goto(path);
        await expect(page).toHaveURL(LOGIN_URL);
      }
    });

    await test.step('jeton mal signé : /auth/me répond 401, jeton effacé, retour à /login', async () => {
      await page.goto('/login');
      await page.evaluate((t) => window.localStorage.setItem('token', t), forgedToken());
      const me = page.waitForResponse((r) => r.url().endsWith('/api/auth/me'));
      await page.goto('/admin/users');
      expect((await me).status()).toBe(401);
      await expect(page).toHaveURL(LOGIN_URL);
      await expect(page.getByRole('heading', { name: 'Connexion', exact: true })).toBeVisible();
      expect(await storedToken(page)).toBeNull();
    });

    await test.step('API sans jeton ou avec un jeton forgé « administrateur » → 401', async () => {
      for (const path of ['/auth/me', '/auth/profile', '/users', '/roles']) {
        expect((await rawGet(path)).status, `${path} sans jeton`).toBe(401);
        expect((await rawGet(path, forgedToken())).status, `${path} jeton forgé`).toBe(401);
      }
    });
  });

  test('SOC-05 jeton expiré : API → 401, écran → /login', async ({ page, api, uniq }) => {
    test.fixme(
      !E2E_JWT_SECRET,
      'secret JWT de la pile introuvable (support/env.ts JWT_SECRET ou E2E_JWT_SECRET) : un jeton réellement expiré ne se fabrique pas sans lui',
    );
    const user = await createUser(api, { username: uniq('soc05') });
    const { accessToken } = await loginToken(user.username, user.password);
    const now = Math.floor(Date.now() / 1000);
    // Témoin : même charge, même secret, non expiré : accepté. Le refus tient donc à l'expiration.
    const witness = resignedToken(E2E_JWT_SECRET!, accessToken, { iat: now, exp: now + 600 });
    expect((await rawGet('/auth/me', witness)).status).toBe(200);
    const token = resignedToken(E2E_JWT_SECRET!, accessToken, { iat: now - 7200, exp: now - 3600 });
    expect((await rawGet('/auth/me', token)).status).toBe(401);

    await page.goto('/login');
    await page.evaluate((t) => window.localStorage.setItem('token', t), token);
    await page.goto('/dashboards');
    await expect(page).toHaveURL(LOGIN_URL);
    expect(await storedToken(page)).toBeNull();
  });

  test('SOC-06 jeton émis avant la désactivation du compte : refusé, même après réactivation', async ({
    api,
    uniq,
  }) => {
    const user = await createUser(api, { username: uniq('soc06') });
    const { accessToken } = await loginToken(user.username, user.password);
    expect((await rawGet('/auth/me', accessToken)).status).toBe(200);

    await disableUser(api, user.userId);
    const whileDisabled = await rawGet('/auth/me', accessToken);
    expect(whileDisabled.status).toBe(403);
    expect((whileDisabled.body as { errorCode?: string }).errorCode).toBe('MEMBERSHIP_DISABLED');

    await enableUser(api, user.userId);
    const after = await rawGet('/auth/me', accessToken);
    expect(after.status).toBe(401);
    expect((after.body as { errorCode?: string }).errorCode).toBe('SESSION_REVOKED');
  });

  // Compte membre de deux organisations, fabriqué par le vrai parcours d'invitation (API et e-mails).
  test('SOC-91 compte à plusieurs organisations : choix, puis entrée dans celle choisie', async ({
    sharedAccount,
    secondTenant,
    page,
  }) => {
    const account = await sharedAccount();
    await submitLogin(page, account.email, account.password);
    await expect(
      page.getByRole('heading', { name: 'Choisissez une organisation', exact: true }),
    ).toBeVisible();
    expect(await storedToken(page)).toBeNull();
    await page.getByRole('button', { name: new RegExp(escapeRegExp(secondTenant.name)) }).click();
    await expect(page).toHaveURL(/\/dashboards$/);
    await userMenuButton(page).click();
    await expect(page.getByText(`Organisation : ${secondTenant.name}`)).toBeVisible();
  });
});

test.describe('avec la session administrateur', () => {
  test('SOC-07 session déjà active : /login renvoie vers /dashboards', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/\/dashboards$/);
    await expect(sidebar(page)).toBeVisible();
  });

  test('SOC-90 adresse demandée avant la connexion : elle est ouverte après', async ({
    browser,
    baseURL,
    api,
    uniq,
  }) => {
    const user = await createUser(api, { username: uniq('soc90'), isAdmin: true });
    const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    try {
      await page.goto('/admin/users');
      await expect(page).toHaveURL(LOGIN_URL);
      const form = loginForm(page);
      await form.username.fill(user.username);
      await form.password.fill(user.password);
      await form.submit.click();
      await expect(page).toHaveURL(/\/admin\/users$/);
      await expect(page.getByRole('heading', { name: 'Utilisateurs', exact: true })).toBeVisible();
    } finally {
      await context.close();
    }
  });

  test('SOC-08 après déconnexion, le retour arrière ne rouvre pas la session', async ({ page }) => {
    await page.goto('/dashboards');
    await expect(sidebar(page)).toBeVisible();
    // Deuxième entrée d'historique : la déconnexion REMPLACE l'entrée courante par /login.
    await page.goto('/search');
    await expect(page.getByRole('heading', { name: 'Recherche', exact: true })).toBeVisible();

    await logoutFromTopBar(page);
    await expect(page).toHaveURL(LOGIN_URL);
    expect(await storedToken(page)).toBeNull();

    await page.goBack();
    await expect(page).toHaveURL(LOGIN_URL);
    await expect(sidebar(page)).toHaveCount(0);
    expect(await storedToken(page)).toBeNull();
  });
});
