/**
 * Smoke — les outils de la suite eux-mêmes : e-mails simulés, IA simulée, contrôle d'écran,
 * accessibilité, client REST.
 */
import { auditerAccessibilite, expect, inspecterEcran, test } from '../../fixtures';
import { createApiClient } from '../../support';

test('SMK-40 invitation : l’e-mail arrive dans la boîte simulée et son lien ouvre la page', async ({
  api,
  mails,
  openPage,
  uniq,
}) => {
  const email = `${uniq('invite').toLowerCase()}@docupro-e2e.test`;
  await api.post('invitations', { email, isAdmin: false });
  const mail = await mails.wait({ to: email });
  expect(mail.from.address).toBe('ne-pas-repondre@docupro-e2e.test');
  const page = await openPage({ as: 'anonymous', path: mails.link(mail, '/accept-invitation') });
  await expect(page).toHaveURL(/\/accept-invitation/);
  await expect(page.locator('input[autocomplete="given-name"]')).toBeVisible();
  await inspecterEcran(page, 'SMK-40 invitation');
});

for (const mode of ['local', 'cloud'] as const) {
  test(`SMK-41 IA simulée, mode ${mode} : l’API interroge le serveur du test`, async ({
    ai,
    newTenant,
  }) => {
    const tenant = await newTenant();
    await ai.enable(tenant, mode);
    const client = await createApiClient({ token: tenant.token });
    try {
      const settings = await client.get<{ mode: number }>('ged/ai/settings');
      expect(settings.mode).toBe(mode === 'cloud' ? 2 : 1);
      ai.respond({ html: '<p>Brouillon simulé pour le test.</p>' });
      const { templates } = await client.get<{ templates: Array<{ id: string }> }>(
        'drafting/templates',
      );
      const draft = await client.post<{ disabled: boolean; draftText: string }>('drafting/draft', {
        templateId: templates[0]!.id,
        instruction: 'Rédige une courte note de service.',
      });
      expect(draft.draftText).toContain('Brouillon simulé');
      // Seul l'appel au serveur IA est vérifié ici ; le résultat de la recherche l'est par le module GED.
      await client.raw.post('semantic-search', { query: 'note de service' });
      expect(ai.requests.map((r) => r.kind)).toEqual(['completion', 'embeddings']);
      expect(ai.requests.every((r) => r.authorized === (mode === 'cloud'))).toBe(true);
    } finally {
      await client.dispose();
    }
  });
}

test('SMK-42 le contrôle d’écran voit ce qu’il doit voir', async ({ page }) => {
  await page.goto('/dashboards');
  await expect(page.locator('.da-page')).toBeVisible();
  await inspecterEcran(page, 'SMK-42 avant');
  await page.evaluate(async () => {
    const add = (text: string, style = '') => {
      const el = document.createElement('p');
      el.textContent = text;
      el.setAttribute('style', style);
      document.body.append(el);
    };
    add('mail.arrived.title');
    add('Bonjour {prenom}');
    add('rapport.pdf');
    add('trop large', 'position:absolute;top:0;left:0;width:5000px');
    console.error('erreur témoin');
    setTimeout(() => {
      throw new Error('exception témoin');
    });
    await fetch('/api/route-inconnue-temoin');
  });
  const report = await inspecterEcran(page, 'SMK-42 après', { verifier: false });
  expect(report.clesBrutes.sort()).toEqual(['Bonjour {prenom}', 'mail.arrived.title']);
  expect(report.debordement?.elements.join()).toContain('trop large');
  expect(report.consoleErrors.join()).toContain('erreur témoin');
  expect(report.pageErrors.join()).toContain('exception témoin');
  expect(report.httpErrors).toEqual(['404 GET /api/route-inconnue-temoin']);
  // Le relevé repart de zéro : seul ce qui reste affiché est signalé de nouveau.
  const again = await inspecterEcran(page, 'SMK-42 encore', { verifier: false });
  expect([again.httpErrors, again.pageErrors, again.consoleErrors]).toEqual([[], [], []]);
});

test('SMK-43 accessibilité : axe-core analyse l’écran et trouve un défaut témoin', async ({
  openPage,
}) => {
  const page = await openPage({ as: 'anonymous', path: '/login' });
  await expect(page.getByRole('button', { name: 'Se connecter' })).toBeVisible();
  const before = await auditerAccessibilite(page);
  await test.info().attach('violations de l’écran de connexion', {
    body: JSON.stringify(before, null, 2),
    contentType: 'application/json',
  });
  await page.evaluate(() => {
    const button = document.createElement('button');
    button.id = 'temoin';
    document.body.append(button);
  });
  const after = await auditerAccessibilite(page, { dans: '#temoin' });
  expect(after.map((v) => v.regle)).toContain('button-name');
});
