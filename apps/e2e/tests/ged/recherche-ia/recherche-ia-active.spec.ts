/**
 * GED-71 à GED-74 — Recherche IA avec l'IA ACTIVE.
 *
 * Chaque test ouvre sa propre organisation (le réglage IA et les quotas ne touchent pas la suite) et
 * l'IA simulée des fixtures : serveur sur 127.0.0.1, vecteurs déterministes (deux textes qui partagent
 * des mots sont proches). Les documents indexés passent par le worker de la pile.
 */
import { test, expect } from '../../../fixtures';
import { searchTerm } from '../_helpers/archives';
import { importArchivedText, indexForSemanticSearch, isApiCall, tenantAdmin } from '../_helpers/ia';

const ASK_PATH = '/semantic-search/ask';
const SEARCH_PATH = '/semantic-search';

test.describe('Recherche IA — IA active', () => {
  test('GED-71 IA active sans document indexé : recherche sémantique vide et « je ne sais pas », sans erreur', async ({
    newTenant,
    apiAs,
    openPage,
    ai,
    uniq,
  }) => {
    const admin = await tenantAdmin(await newTenant(), apiAs);
    await ai.enable(admin.session);

    const page = await openPage({ as: admin.session, path: '/recherche-ia' });
    await page.getByLabel('Votre question').fill(uniq('ria-vide'));
    let responseP = page.waitForResponse(isApiCall('POST', SEARCH_PATH));
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    let res = await responseP;
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toEqual({ mode: 'semantic', hits: [] });
    await expect(page.getByText('Aucun résultat pour cette recherche')).toBeVisible();
    await expect(page.getByText('L’IA est désactivée')).toHaveCount(0);

    responseP = page.waitForResponse(isApiCall('POST', ASK_PATH));
    await page.getByRole('button', { name: 'Poser la question' }).click();
    res = await responseP;
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({
      mode: 'semantic',
      answered: false,
      citations: [],
      hits: [],
    });
    await expect(page.getByText('Aucune réponse fiable trouvée')).toBeVisible();
    // Sans extrait à lui soumettre, aucun modèle de rédaction n'est appelé.
    expect(ai.requests.filter((r) => r.kind === 'completion')).toEqual([]);
  });

  test('GED-72 recherche sémantique : le document indexé est listé avec sa pertinence', async ({
    newTenant,
    apiAs,
    openPage,
    operatorApi,
    ai,
    uniq,
  }) => {
    test.slow();
    const admin = await tenantAdmin(await newTenant(), apiAs);
    const term = searchTerm(uniq('riasem'));
    const label = `contrat-${term}`;
    const documentId = await importArchivedText(operatorApi, admin, {
      name: label,
      content: `Le contrat de maintenance ${term} prévoit une redevance annuelle de 4200 euros.`,
    });
    await ai.enable(admin.session);
    const query = `redevance annuelle contrat de maintenance ${term}`;
    await indexForSemanticSearch(admin, documentId, query);

    const page = await openPage({ as: admin.session, path: '/recherche-ia' });
    await page.getByLabel('Votre question').fill(query);
    const responseP = page.waitForResponse(isApiCall('POST', SEARCH_PATH));
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    const res = await responseP;
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({
      mode: 'semantic',
      hits: [{ documentId, documentLabel: label }],
    });

    const hits = page.getByRole('list', { name: 'Passages pertinents' });
    await expect(hits.getByRole('link', { name: label })).toHaveAttribute(
      'href',
      new RegExp(`/documents/${documentId}$`),
    );
    await expect(hits).toContainText('de pertinence');
    await expect(hits).toContainText('redevance annuelle');
  });

  test('GED-73 question : réponse rédigée avec sa source citée', async ({
    newTenant,
    apiAs,
    openPage,
    operatorApi,
    ai,
    uniq,
  }) => {
    test.slow();
    const admin = await tenantAdmin(await newTenant(), apiAs);
    const term = searchTerm(uniq('riaqa'));
    const label = `contrat-${term}`;
    const documentId = await importArchivedText(operatorApi, admin, {
      name: label,
      content: `Le contrat de maintenance ${term} prévoit une redevance annuelle de 4200 euros.`,
    });
    await ai.enable(admin.session);
    const question = `redevance annuelle contrat de maintenance ${term}`;
    await indexForSemanticSearch(admin, documentId, question);
    ai.respond(
      { answerable: true, answer: 'La redevance annuelle est de 4200 euros [1].', citations: [1] },
      (request) => request.kind === 'completion',
    );

    const page = await openPage({ as: admin.session, path: '/recherche-ia' });
    await page.getByLabel('Votre question').fill(question);
    const responseP = page.waitForResponse(isApiCall('POST', ASK_PATH));
    await page.getByRole('button', { name: 'Poser la question' }).click();
    const res = await responseP;
    expect(res.status(), await res.text()).toBe(200);
    expect(await res.json()).toMatchObject({
      mode: 'semantic',
      answered: true,
      citations: [{ marker: 1, documentId, documentLabel: label }],
    });

    await expect(page.getByText('Réponse', { exact: true })).toBeVisible();
    await expect(page.getByText(/La redevance annuelle est de 4200 euros/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aller à la source 1' })).toBeVisible();
    const sources = page.getByRole('list', { name: 'Sources citées' });
    await expect(sources.getByRole('link', { name: `Source 1 : ouvrir ${label}` })).toHaveAttribute(
      'href',
      new RegExp(`/documents/${documentId}$`),
    );
    // Le modèle a bien reçu l'extrait du document.
    expect(
      ai.requests.some((r) => r.kind === 'completion' && r.text.includes('redevance annuelle')),
    ).toBe(true);
  });

  test('GED-74 fournisseur en panne : message d’indisponibilité et « Réessayer »', async ({
    newTenant,
    apiAs,
    openPage,
    ai,
    uniq,
  }) => {
    const admin = await tenantAdmin(await newTenant(), apiAs);
    await ai.enable(admin.session);
    ai.fail(500);

    const page = await openPage({ as: admin.session, path: '/recherche-ia' });
    await page.getByLabel('Votre question').fill(uniq('ria-panne'));
    let responseP = page.waitForResponse(isApiCall('POST', SEARCH_PATH));
    await page.getByRole('button', { name: 'Rechercher', exact: true }).click();
    expect((await responseP).status()).toBe(503);
    const alert = page
      .getByRole('alert')
      .filter({ hasText: 'Le service d’IA est momentanément indisponible.' });
    await expect(alert).toBeVisible();

    ai.reset();
    responseP = page.waitForResponse(isApiCall('POST', SEARCH_PATH));
    await alert.getByRole('button', { name: 'Réessayer' }).click();
    expect((await responseP).status()).toBe(200);
    await expect(page.getByText('Aucun résultat pour cette recherche')).toBeVisible();
  });
});
