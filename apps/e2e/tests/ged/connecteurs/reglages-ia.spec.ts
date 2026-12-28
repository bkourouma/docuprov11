/**
 * GED-58, GED-59 et GED-76 à GED-78 — Réglages IA (`/admin/organisation/ia`, API `/ged/ai/*`).
 *
 * Le réglage est PAR ORGANISATION et partagé entre deux rôles : l'exploitant fixe fournisseur,
 * modèles, point d'accès, référence de clé, seuil et délai ; l'administrateur de l'organisation
 * choisit le mode et le masquage. L'organisation de la suite n'est que LUE ; toute écriture porte sur
 * une organisation propre au test.
 */
import { test, expect } from '../../../fixtures';
import { createRestrictedUser } from '../_helpers/users';
import { createArchivedDocument } from '../_helpers/archives';
import {
  AI_DISABLED_MESSAGE,
  AI_SETTINGS_VIEW_KEYS,
  MISSING_ID,
  asT4,
  asT4As,
  errorText,
  expectAiDisabled,
  getAiSettings,
  isApiCall,
  openPageAs,
  tenantAdmin,
  type AiSettingsView,
} from '../_helpers/ia';

const ADMIN_ONLY = 'Réservé aux administrateurs';
const OPERATOR_ONLY = "Ce réglage est fixé par l'exploitant de la plateforme.";
const SCREEN = '/admin/organisation/ia';
const SAVED = 'Réglages IA enregistrés';
const MASKING_REQUIRED = 'Le masquage des données est obligatoire en mode cloud.';

test.describe('Réglages IA — lecture et validation', () => {
  test('GED-58 lecture des réglages : vue de l’organisation, sans point d’accès ni référence de clé', async ({
    api,
  }) => {
    const admin = asT4(api);
    await expectAiDisabled(admin);
    const view = await getAiSettings(admin);
    expect(Object.keys(view).sort()).toEqual([...AI_SETTINGS_VIEW_KEYS].sort());
    expect(view.mode).toBe(0);
    expect(view.embeddingDimension).toBe(1024);
    expect(typeof view.maskingEnabled).toBe('boolean');
    expect(typeof view.apiKeyConfigured).toBe('boolean');
    expect(Number.isInteger(view.timeoutSeconds)).toBe(true);
  });

  test('GED-58 saisies refusées à l’administrateur et à l’exploitant : rien n’est écrit, aucun secret renvoyé', async ({
    newTenant,
    apiAs,
    operatorApi,
  }) => {
    const { api, tenantId } = await tenantAdmin(await newTenant(), apiAs);
    const before = await getAiSettings(api);
    const secret = 'MotDePasse-E2E-ne-pas-renvoyer-77';

    const tenantCases: Array<[string, unknown, number, string | RegExp | null]> = [
      ['point d’accès réservé', { endpoint: 'https://exemple.invalid/v1' }, 403, OPERATOR_ONLY],
      ['référence de clé réservée', { apiKeyRef: 'GED_AI_E2E_ABSENTE' }, 403, OPERATOR_ONLY],
      ['délai réservé', { timeoutSeconds: 30 }, 403, OPERATOR_ONLY],
      ['champ inconnu', { apiKey: secret }, 400, 'Réglage inconnu.'],
      ['mode inconnu', { mode: 3 }, 400, null],
      ['masquage non booléen', { maskingEnabled: 'oui' }, 400, null],
      ['mode local sans point d’accès', { mode: 1 }, 400, /mode local n'est pas disponible/],
      ['mode cloud sans fournisseur', { mode: 2 }, 400, /mode cloud n'est pas disponible/],
    ];
    for (const [label, body, status, message] of tenantCases) {
      const res = await api.raw.put('/ged/ai/settings', body);
      const text = await errorText(res);
      expect(res.status(), `${label} : ${text}`).toBe(status);
      if (typeof message === 'string') expect(text, label).toBe(message);
      else if (message) expect(text, label).toMatch(message);
      expect(text, `${label} : aucun secret renvoyé`).not.toContain(secret);
    }

    const operatorCases: Array<[string, unknown, RegExp | null]> = [
      [
        'référence de clé hors liste blanche',
        { apiKeyRef: 'JWT_SECRET' },
        /Référence de clé invalide/,
      ],
      [
        'clé saisie à la place de sa référence',
        { apiKeyRef: `sk-${secret}` },
        /Référence de clé invalide/,
      ],
      ['dimension d’embedding modifiée', { embeddingDimension: 512 }, null],
      ['délai nul', { timeoutSeconds: 0 }, null],
      ['délai trop long', { timeoutSeconds: 601 }, null],
      ['seuil hors 0..1', { autoApplyThreshold: 1.5 }, null],
      ['point d’accès non http', { endpoint: 'ftp://exemple.invalid/v1' }, /http ou https/],
      [
        'point d’accès avec identifiants',
        { endpoint: `https://e2e:${secret}@exemple.invalid/v1` },
        /sans identifiants/,
      ],
      ['champ inconnu', { apiKey: secret }, null],
    ];
    for (const [label, body, pattern] of operatorCases) {
      const res = await operatorApi.raw.put(`platform/tenants/${tenantId}/ai-settings`, body);
      const text = await errorText(res);
      expect(res.status(), `${label} : ${text}`).toBe(400);
      if (pattern) expect(text, label).toMatch(pattern);
      expect(text, `${label} : aucun secret renvoyé`).not.toContain(secret);
    }
    // Aucune écriture : la vue est strictement identique (updatedAt compris).
    expect(await getAiSettings(api)).toEqual(before);
  });

  test('GED-58 mises à jour partielles : chacun ne change que sa part', async ({
    newTenant,
    apiAs,
    operatorApi,
  }) => {
    const { api, tenantId } = await tenantAdmin(await newTenant(), apiAs);
    const start = await getAiSettings(api);

    await operatorApi.put(`platform/tenants/${tenantId}/ai-settings`, {
      apiKeyRef: 'GED_AI_E2E_ABSENTE',
      timeoutSeconds: 61,
    });
    const afterOperator = await getAiSettings(api);
    expect(afterOperator).toMatchObject({
      mode: 0,
      timeoutSeconds: 61,
      maskingEnabled: start.maskingEnabled,
      // Sans fournisseur ni point d'accès, aucune clé n'est utilisable.
      apiKeyConfigured: false,
    });

    const updated = await api.put<AiSettingsView>('/ged/ai/settings', {
      maskingEnabled: !start.maskingEnabled,
    });
    expect(Object.keys(updated).sort()).toEqual([...AI_SETTINGS_VIEW_KEYS].sort());
    expect(updated).toMatchObject({
      mode: 0,
      maskingEnabled: !start.maskingEnabled,
      timeoutSeconds: 61,
    });
    expect(typeof updated.updatedBy).toBe('number');
    expect(updated.updatedAt).not.toBeNull();
    await expectAiDisabled(api);
  });
});

test.describe('Réglages IA — écran', () => {
  test('GED-76 choisir le mode local, enregistrer et retrouver le réglage', async ({
    newTenant,
    apiAs,
    openPage,
    operatorApi,
    ai,
  }) => {
    const admin = await tenantAdmin(await newTenant(), apiAs);
    // L'exploitant fixe le point d'accès (IA simulée) ; le mode reste au choix de l'organisation.
    await operatorApi.put(`platform/tenants/${admin.tenantId}/ai-settings`, {
      provider: 'simulateur',
      model: 'e2e-modele-simule',
      embeddingModel: 'e2e-vecteurs-simules',
      endpoint: ai.endpoint,
      timeoutSeconds: 15,
    });
    try {
      const page = await openPage({ as: admin.session, path: SCREEN });
      await expect(page.getByRole('heading', { name: 'Réglages IA' })).toBeVisible();
      await expect(page.getByRole('radio', { name: /^Désactivée/ })).toBeChecked();
      await expect(page.getByText('15 secondes')).toBeVisible();
      await expect(page.getByText('Non défini')).toBeVisible();
      const save = page.getByRole('button', { name: 'Enregistrer' });
      await expect(save).toBeDisabled();

      await page.getByRole('radio', { name: /^Locale/ }).check();
      const responseP = page.waitForResponse(isApiCall('PUT', '/ged/ai/settings'));
      await save.click();
      const res = await responseP;
      expect(res.status(), await res.text()).toBe(200);
      expect(res.request().postDataJSON()).toEqual({ mode: 1 });
      await expect(page.locator('.ant-message').getByText(SAVED)).toBeVisible();
      await expect(save).toBeDisabled();

      await page.reload();
      await expect(page.getByRole('radio', { name: /^Locale/ })).toBeChecked();
      expect(await admin.api.get('/ged/ai/status')).toMatchObject({ enabled: true, mode: 1 });
    } finally {
      await ai.disable(admin.session);
    }
  });

  test('GED-77 refus expliqués : mode non configuré et masquage obligatoire en cloud', async ({
    newTenant,
    apiAs,
    openPage,
  }) => {
    const admin = await tenantAdmin(await newTenant(), apiAs);
    const page = await openPage({ as: admin.session, path: SCREEN });
    const save = page.getByRole('button', { name: 'Enregistrer' });
    let puts = 0;
    page.on('request', (r) => {
      if (r.method() === 'PUT' && new URL(r.url()).pathname.endsWith('/ged/ai/settings')) puts += 1;
    });

    await page.getByRole('radio', { name: /^Locale/ }).check();
    await save.click();
    await expect(
      page
        .getByRole('alert')
        .filter({
          hasText:
            'Le mode local n’est pas disponible tant que l’exploitant n’a pas configuré de point d’accès pour votre organisation.',
        })
        .first(),
    ).toBeVisible();
    expect(puts).toBe(1);

    await page.getByRole('radio', { name: /^Cloud/ }).check();
    await page.getByRole('switch', { name: 'Masquage des données sensibles' }).click();
    await save.click();
    await expect(page.getByRole('alert').filter({ hasText: MASKING_REQUIRED })).toBeVisible();
    expect(puts).toBe(1); // contrôle de l'écran : rien n'est envoyé

    await page.getByRole('switch', { name: 'Masquage des données sensibles' }).click();
    await save.click();
    await expect(
      page
        .getByRole('alert')
        .filter({
          hasText:
            'Le mode cloud n’est pas disponible tant que l’exploitant n’a pas configuré de fournisseur pour votre organisation.',
        })
        .first(),
    ).toBeVisible();
    expect((await getAiSettings(admin.api)).mode).toBe(0);
  });

  test('GED-78 non administrateur : l’écran des réglages est refusé', async ({
    browser,
    api,
    apiAs,
    loginAs,
    uniq,
  }, testInfo) => {
    const user = await createRestrictedUser(asT4(api), asT4As(apiAs), uniq('ia-ecran'), [
      '/recherche-ia',
    ]);
    const session = await openPageAs(browser, loginAs, user, testInfo.project.use.baseURL);
    try {
      const p = session.page;
      await p.goto(SCREEN);
      await expect(p.getByText('Accès refusé. Votre niveau d’accès ne permet pas de consulter cet écran.')).toBeVisible();
      await expect(p.getByRole('button', { name: 'Enregistrer' })).toHaveCount(0);
      await expect(p.getByRole('radio')).toHaveCount(0);
    } finally {
      await session.close();
    }
  });
});

test.describe('Socle IA — état désactivé et droits', () => {
  test('GED-59 IA désactivée : statut, analyse d’un document et journal des décisions', async ({
    api,
    uniq,
  }) => {
    const admin = asT4(api);
    expect(await admin.get('/ged/ai/status')).toEqual({
      enabled: false,
      mode: 0,
      message: AI_DISABLED_MESSAGE,
    });

    // Analyse : réponse explicite (200), rien n'est mis en file.
    const doc = await createArchivedDocument(api, uniq('ged59'));
    expect(await admin.post(`/ged/ai/documents/${doc.documentId}/analyze`, {})).toEqual({
      disabled: true,
      message: AI_DISABLED_MESSAGE,
    });
    expect((await admin.raw.post(`/ged/ai/documents/${MISSING_ID}/analyze`, {})).status()).toBe(
      404,
    );
    for (const id of ['0', 'abc', '2147483648']) {
      expect((await admin.raw.post(`/ged/ai/documents/${id}/analyze`, {})).status(), id).toBe(400);
    }

    const page = await admin.get<{
      items: unknown[];
      total: number;
      page: number;
      pageSize: number;
    }>('/ged/ai/decisions?page=1&pageSize=5');
    expect(Array.isArray(page.items)).toBe(true);
    expect(page.items.length).toBeLessThanOrEqual(5);
    expect(page).toMatchObject({ page: 1, pageSize: 5 });
    for (const q of ['status=9', 'task=8', 'pageSize=101', 'page=0', 'documentId=', 'status=abc']) {
      expect((await admin.raw.get(`/ged/ai/decisions?${q}`)).status(), q).toBe(400);
    }
    const missing = await admin.raw.get(`/ged/ai/decisions/${MISSING_ID}`);
    expect(missing.status()).toBe(404);
    expect(await errorText(missing)).toBe('Décision IA introuvable');
    for (const action of ['validate', 'reject']) {
      expect(
        (await admin.raw.post(`/ged/ai/decisions/${MISSING_ID}/${action}`, {})).status(),
        action,
      ).toBe(404);
      expect((await admin.raw.post(`/ged/ai/decisions/0/${action}`, {})).status(), action).toBe(
        400,
      );
    }
    expect(Array.isArray(await admin.get('/ged/ai/masking-rules'))).toBe(true);
  });

  test('GED-59 non administrateur : tout le socle IA est refusé (403), même avec des menus GED', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const user = await createRestrictedUser(asT4(api), asT4As(apiAs), uniq('ia-non-admin'), [
      '/recherche-ia',
      '/gouvernance',
    ]);
    const self = await asT4As(apiAs)(user.username, user.password);
    const calls: Array<['GET' | 'PUT' | 'POST', string, unknown?]> = [
      ['GET', '/ged/ai/settings'],
      ['PUT', '/ged/ai/settings', { mode: 0 }],
      ['GET', '/ged/ai/status'],
      ['GET', '/ged/ai/masking-rules'],
      ['GET', '/ged/ai/decisions'],
      ['GET', `/ged/ai/decisions/${MISSING_ID}`],
      ['POST', `/ged/ai/decisions/${MISSING_ID}/validate`, {}],
      ['POST', `/ged/ai/documents/${MISSING_ID}/analyze`, {}],
    ];
    const before = await getAiSettings(asT4(api));
    for (const [method, path, body] of calls) {
      const res =
        method === 'GET'
          ? await self.raw.get(path)
          : method === 'PUT'
            ? await self.raw.put(path, body)
            : await self.raw.post(path, body);
      expect(res.status(), `${method} ${path}`).toBe(403);
      expect(await errorText(res)).toBe(ADMIN_ONLY);
    }
    expect(await getAiSettings(asT4(api))).toEqual(before);
  });
});
