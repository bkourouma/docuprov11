/**
 * GED-90 à GED-92 — Recherche IA quand le service répond mal, tarde ou est coupé.
 *
 * Organisation neuve et IA simulée à chaque test. La lenteur est simulée en retenant la requête dans
 * le navigateur : elle ne part vers l'API qu'une fois libérée.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { searchTerm } from '../_helpers/archives';
import { importArchivedText, indexForSemanticSearch, isApiCall, tenantAdmin } from '../_helpers/ia';

const ASK_PATH = '/semantic-search/ask';
const SEARCH_PATH = '/semantic-search';
const UNAVAILABLE = 'Le service d’IA est momentanément indisponible.';

/** Aucun bouton ne garde un état de chargement (classe Ant Design ni icône restée en place). */
async function expectNoButtonLoading(page: Page): Promise<void> {
  await expect(page.locator('.ant-btn-loading')).toHaveCount(0);
  await expect(page.locator('button .anticon-loading')).toHaveCount(0);
}

test.describe('Recherche IA — réponses dégradées', () => {
  test('GED-90 réponse illisible du modèle : indisponibilité affichée, puis « Réessayer » aboutit', async ({
    newTenant,
    apiAs,
    openPage,
    operatorApi,
    ai,
    uniq,
  }) => {
    test.slow();
    const admin = await tenantAdmin(await newTenant(), apiAs);
    const term = searchTerm(uniq('riamal'));
    const label = `contrat-${term}`;
    const documentId = await importArchivedText(operatorApi, admin, {
      name: label,
      content: `Le contrat de gardiennage ${term} prévoit une redevance mensuelle de 900 euros.`,
    });
    await ai.enable(admin.session);
    const question = `redevance mensuelle contrat de gardiennage ${term}`;
    await indexForSemanticSearch(admin, documentId, question);
    ai.respond('ceci n’est pas la sortie attendue', (r) => r.kind === 'completion');

    const page = await openPage({ as: admin.session, path: '/recherche-ia' });
    await page.getByLabel('Votre question').fill(question);
    let responseP = page.waitForResponse(isApiCall('POST', ASK_PATH));
    await page.getByRole('button', { name: 'Poser la question' }).click();
    expect((await responseP).status()).toBe(503);
    const alert = page.getByRole('alert').filter({ hasText: UNAVAILABLE });
    await expect(alert).toBeVisible();
    await expect(page.getByText('ceci n’est pas la sortie attendue')).toHaveCount(0);
    await expectNoButtonLoading(page);

    ai.reset();
    ai.respond(
      { answerable: true, answer: 'La redevance est de 900 euros [1].', citations: [1] },
      (r) => r.kind === 'completion',
    );
    responseP = page.waitForResponse(isApiCall('POST', ASK_PATH));
    await alert.getByRole('button', { name: 'Réessayer' }).click();
    expect((await responseP).status()).toBe(200);
    await expect(page.getByText(/La redevance est de 900 euros/)).toBeVisible();
    await expect(alert).toHaveCount(0);
    await expectNoButtonLoading(page);
  });

  test('GED-91 réponse lente : chargement annoncé, pas de second envoi, annulation sans blocage', async ({
    newTenant,
    apiAs,
    openPage,
    ai,
    uniq,
  }) => {
    const admin = await tenantAdmin(await newTenant(), apiAs);
    await ai.enable(admin.session);
    const page = await openPage({ as: admin.session, path: '/recherche-ia' });

    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let sent = 0;
    await page.route(/\/api\/semantic-search(\/ask)?$/, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      sent += 1;
      await held;
      // Requête annulée entre-temps par l'écran : il n'y a plus rien à poursuivre.
      await route.continue().catch(() => undefined);
    });

    const question = `${uniq('ria-lent')} délai de résiliation`;
    const field = page.getByLabel('Votre question');
    await field.fill(question);
    const ask = page.getByRole('button', { name: /Poser la question/ });
    const search = page.getByRole('button', { name: /Rechercher/ });
    await ask.click();
    await expect(page.getByRole('status').filter({ hasText: 'Recherche en cours…' })).toBeVisible();
    await expect(ask).toBeDisabled();
    await expect(search).toBeDisabled();
    await field.press('Enter');
    await field.press('Enter');
    await expect.poll(() => sent).toBe(1);

    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByText('Recherche en cours…')).toHaveCount(0);
    await expect(page.getByText('Exemples de questions')).toBeVisible();
    await expect(field).toHaveValue(question);
    await expect(ask).toBeEnabled();
    await expect(search).toBeEnabled();
    await expectNoButtonLoading(page);
    await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
    expect(sent).toBe(1);

    release();
    await page.unroute(/\/api\/semantic-search(\/ask)?$/);
    const responseP = page.waitForResponse(isApiCall('POST', SEARCH_PATH));
    await search.click();
    expect((await responseP).status()).toBe(200);
    await expect(page.getByText('Aucun résultat pour cette recherche')).toBeVisible();
    await expectNoButtonLoading(page);
  });

  test('GED-92 IA coupée après l’indexation : retour au plein texte, sans passage ni source', async ({
    newTenant,
    apiAs,
    openPage,
    operatorApi,
    ai,
    uniq,
  }) => {
    test.slow();
    const admin = await tenantAdmin(await newTenant(), apiAs);
    const term = searchTerm(uniq('riaoff'));
    const label = `contrat-${term}`;
    const documentId = await importArchivedText(operatorApi, admin, {
      name: label,
      content: `Le contrat de nettoyage ${term} prévoit une visite hebdomadaire.`,
    });
    await ai.enable(admin.session);
    await indexForSemanticSearch(admin, documentId, `visite hebdomadaire ${term}`);
    await ai.disable(admin.session);
    ai.reset();

    const page = await openPage({ as: admin.session, path: '/recherche-ia' });
    await page.getByLabel('Votre question').fill(label);
    const responseP = page.waitForResponse(isApiCall('POST', ASK_PATH));
    await page.getByRole('button', { name: 'Poser la question' }).click();
    const res = await responseP;
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({ mode: 'fulltext', answered: false, citations: [] });
    await expect(page.getByText('L’IA est désactivée', { exact: true })).toBeVisible();
    const hits = page.getByRole('list', { name: 'Documents trouvés par recherche plein texte' });
    await expect(hits.getByRole('link', { name: label })).toBeVisible();
    await expect(page.getByText('de pertinence')).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Sources citées' })).toHaveCount(0);
    expect(ai.requests).toEqual([]);
  });
});
