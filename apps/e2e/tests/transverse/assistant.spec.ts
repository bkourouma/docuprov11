/**
 * Assistant : proposition, confirmation, refus, IA en panne ou désactivée, bouton absent sans le
 * menu. Le réglage IA vaut pour tout l'espace : chaque test ouvre le sien.
 *
 * Action proposée : un brouillon (modèle « Document vide ») dans l'unique espace documentaire.
 */
import type { Page } from '@playwright/test';
import { expect, test, type ApiClient, type FakeAi, type TestTenant } from '../../fixtures';
import { createApiClient } from '../../support';
import { creerCompte } from './_helpers/donnees';

const INDISPONIBLE = 'L’assistant est indisponible pour le moment. Réessayez plus tard.';
const BOUTON = 'Ouvrir l’assistant (Alt+Maj+A)';

async function envoyer(page: Page, message: string): Promise<void> {
  await page.getByRole('button', { name: BOUTON }).click();
  const champ = page.getByLabel('Votre message à l’assistant');
  await champ.fill(message);
  await champ.press('Enter');
}

/** Espace documentaire + réponses du modèle : un tour « propose », puis le HTML du brouillon. */
async function preparer(ai: FakeAi, tenant: TestTenant, label: string): Promise<{ api: ApiClient; spaceId: number }> {
  const api = await createApiClient({ token: tenant.token });
  const { gedSpaceId } = await api.post<{ gedSpaceId: number }>('spaces', { label, kind: 1 });
  await ai.enable(tenant);
  ai.respond((r) =>
    r.schemaName === 'asst_planner_turn'
      ? {
          type: 'propose',
          actions: [{ tool: 'preparer_brouillon_reponse', args: { templateId: 'vide', spaceId: gedSpaceId } }],
          intent_source: 'message_utilisateur',
          suspicion: false,
        }
      : { html: '<p>Brouillon simulé.</p>' },
  );
  return { api, spaceId: gedSpaceId };
}

const documents = async (api: ApiClient, spaceId: number) => JSON.stringify(await api.get(`spaces/${spaceId}/documents`));

test('TRV-30 proposition, confirmation puis exécution', async ({ ai, newTenant, openPage, uniq }) => {
  const tenant = await newTenant();
  const { api, spaceId } = await preparer(ai, tenant, uniq('TRV espace'));
  try {
    const page = await openPage({ as: tenant, path: '/dashboards' });
    await envoyer(page, 'Prépare un brouillon.');
    const carte = page.getByRole('region', { name: 'Action proposée' });
    await expect(carte).toContainText('Cette proposition n’a aucun effet tant que vous ne l’avez pas confirmée.');
    expect(await documents(api, spaceId)).not.toContain('Brouillon de réponse');

    await carte.getByRole('button', { name: 'Confirmer' }).click();
    await expect(carte).toContainText('Appliquée');
    await expect(carte.getByRole('button', { name: 'Confirmer' })).toHaveCount(0);
    expect(await documents(api, spaceId)).toContain('Brouillon de réponse');
  } finally {
    await api.dispose();
  }
});

test('TRV-31 proposition refusée : aucun effet', async ({ ai, newTenant, openPage, uniq }) => {
  const tenant = await newTenant();
  const { api, spaceId } = await preparer(ai, tenant, uniq('TRV espace'));
  try {
    const page = await openPage({ as: tenant, path: '/dashboards' });
    await envoyer(page, 'Prépare un brouillon.');
    const carte = page.getByRole('region', { name: 'Action proposée' });
    await carte.getByRole('button', { name: 'Refuser' }).click();
    await expect(carte).toContainText('Refusée — aucune action n’a été appliquée.');
    await expect(carte.getByRole('button', { name: 'Confirmer' })).toHaveCount(0);
    expect(await documents(api, spaceId)).not.toContain('Brouillon de réponse');
  } finally {
    await api.dispose();
  }
});

test('TRV-32 IA en panne : message d’indisponibilité, aucune proposition', async ({ ai, newTenant, openPage }) => {
  const tenant = await newTenant();
  await ai.enable(tenant);
  ai.fail(503);
  const page = await openPage({ as: tenant, path: '/dashboards' });
  await envoyer(page, 'Prépare un brouillon.');
  await expect(page.getByRole('alert').filter({ hasText: INDISPONIBLE })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Action proposée' })).toHaveCount(0);
  expect(ai.requests.length).toBeGreaterThan(0);
});

test('TRV-33 IA désactivée : message d’indisponibilité, aucun appel au modèle', async ({ ai, newTenant, openPage }) => {
  const page = await openPage({ as: await newTenant(), path: '/dashboards' });
  await envoyer(page, 'Prépare un brouillon.');
  await expect(page.getByRole('alert').filter({ hasText: INDISPONIBLE })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Action proposée' })).toHaveCount(0);
  expect(ai.requests).toHaveLength(0);
});

test('TRV-34 sans le menu Assistant : ni bouton, ni commande, ni raccourci', async ({ api, openPage, uniq }) => {
  const compte = await creerCompte(api, uniq, ['/search']);
  const page = await openPage({ as: { token: compte.token }, path: '/search' });
  await expect(page.getByRole('button', { name: 'Aller à un écran (Ctrl+K)' })).toBeVisible();
  await expect(page.getByRole('button', { name: BOUTON })).toHaveCount(0);
  await page.keyboard.press('Alt+Shift+A');
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Rechercher un écran ou une action' }).fill('assistant');
  await expect(page.getByRole('option', { name: /Ouvrir l’assistant/ })).toHaveCount(0);
  await expect(page.getByLabel('Votre message à l’assistant')).toHaveCount(0);
});
