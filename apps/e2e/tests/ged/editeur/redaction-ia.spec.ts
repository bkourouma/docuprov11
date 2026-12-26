/**
 * GED — rédaction assistée AVEC le fournisseur IA simulé, dans un espace propre à chaque test :
 * réponse valide (GED-83), inexploitable (GED-84), lente (GED-85), en panne puis IA coupée (GED-86).
 * Sources : DraftingPanel.tsx, lib/redaction.ts, modules/drafting.
 */
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import type { TestTenant } from '../../../support';
import type { FakeAi } from '../../../support/ai';
import { createApiClient } from '../../../support';
import { chooseMoreItem, createSpace, createTextDocument, openEditor, waitSaved } from '../_helpers/editeur';

const CONSIGNE = 'Rédige une note sur le classement des dossiers';

async function openDrafting(
  tenant: TestTenant,
  ai: FakeAi,
  openPage: (o: { as: TestTenant }) => Promise<Page>,
  uniq: (p: string) => string,
): Promise<{ page: Page; box: Locator; panel: Locator }> {
  const api = await createApiClient({ token: tenant.token });
  const space = await createSpace(api, `Espace ${uniq('ged-ia')}`);
  const doc = await createTextDocument(api, space.gedSpaceId, `Note ${uniq('ged-ia')}`);
  await api.dispose();
  await ai.enable(tenant);
  const page = await openPage({ as: tenant });
  const box = await openEditor(page, expect, doc.documentId);
  await chooseMoreItem(page, /^Rédiger avec l’IA/);
  const panel = page.getByRole('complementary', { name: 'Rédiger avec l’IA' });
  await panel.getByLabel('Consigne', { exact: true }).fill(CONSIGNE);
  return { page, box, panel };
}

const generate = (panel: Locator) => panel.locator('button').filter({ hasText: 'Générer un brouillon' });
const proposal = (panel: Locator) => panel.getByRole('region', { name: 'Proposition de l’IA — non insérée' });

test.describe('Rédaction assistée — IA simulée', () => {
  test('GED-83 proposition affichée sans être insérée, puis insérée une seule fois', async ({
    ai,
    newTenant,
    openPage,
    uniq,
  }) => {
    test.setTimeout(120_000);
    ai.respond({ html: '<h2>Note de classement</h2><p>Les dossiers sont classés par année.</p>' });
    const { page, box, panel } = await openDrafting(await newTenant(), ai, openPage, uniq);
    await generate(panel).click();
    await expect(proposal(panel)).toContainText('Les dossiers sont classés par année.');
    await expect(box).not.toContainText('Les dossiers sont classés par année.');
    expect(ai.requests.filter((r) => r.kind === 'completion')).toHaveLength(1);

    await box.click();
    await proposal(panel).getByRole('button', { name: 'Insérer', exact: true }).click();
    await expect(box.getByRole('heading', { name: 'Note de classement' })).toBeVisible();
    await expect(box).toContainText('Les dossiers sont classés par année.');
    await expect(proposal(panel).getByRole('button', { name: 'Insérer', exact: true })).toBeDisabled();
    await waitSaved(page, expect);
  });

  test('GED-84 réponse inexploitable du modèle : message clair, document intact, nouvel essai possible', async ({
    ai,
    newTenant,
    openPage,
    uniq,
  }) => {
    test.setTimeout(120_000);
    ai.respond('ceci n’est pas du JSON');
    const { box, panel } = await openDrafting(await newTenant(), ai, openPage, uniq);
    const before = await box.innerText();
    await generate(panel).click();
    await expect(panel.getByRole('alert')).toContainText('momentanément indisponible');
    await expect(proposal(panel)).toHaveCount(0);
    expect(await box.innerText()).toBe(before);
    await expect(generate(panel)).toBeEnabled();
    await expect(panel.locator('.ant-btn-loading')).toHaveCount(0);
    await expect(panel.getByLabel('Consigne', { exact: true })).toHaveValue(CONSIGNE);

    ai.reset();
    ai.respond({ html: '<p>Second essai réussi.</p>' });
    await generate(panel).click();
    await expect(proposal(panel)).toContainText('Second essai réussi.');
    await expect(panel.getByRole('alert')).toHaveCount(0);
  });

  test('GED-85 réponse lente : état de chargement, aucun second envoi', async ({ ai, newTenant, openPage, uniq }) => {
    test.setTimeout(120_000);
    ai.respond({ html: '<p>Réponse tardive.</p>' });
    const { page, panel } = await openDrafting(await newTenant(), ai, openPage, uniq);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let sent = 0;
    await page.route('**/api/drafting/draft', async (route) => {
      sent += 1;
      await gate;
      await route.continue();
    });
    await generate(panel).click();
    await expect(generate(panel)).toHaveClass(/ant-btn-loading/);
    await expect(panel.getByRole('status')).toContainText('Génération du brouillon en cours…');
    await generate(panel).click({ force: true });
    await generate(panel).dblclick({ force: true });
    release();
    await expect(proposal(panel)).toContainText('Réponse tardive.');
    await expect(generate(panel)).not.toHaveClass(/ant-btn-loading/);
    expect(sent).toBe(1);
    expect(ai.requests.filter((r) => r.kind === 'completion')).toHaveLength(1);
  });

  test('GED-86 fournisseur en panne puis IA coupée : messages, aucun bouton figé, squelettes proposés', async ({
    ai,
    newTenant,
    openPage,
    uniq,
  }) => {
    test.setTimeout(120_000);
    ai.fail(503);
    const tenant = await newTenant();
    const { box, panel } = await openDrafting(tenant, ai, openPage, uniq);
    const before = await box.innerText();
    await generate(panel).click();
    await expect(panel.getByRole('alert')).toContainText('momentanément indisponible');
    await expect(panel.locator('.ant-btn-loading')).toHaveCount(0);
    await expect(generate(panel)).toBeEnabled();
    expect(await box.innerText()).toBe(before);

    await ai.disable(tenant);
    await generate(panel).click();
    await expect(panel.getByText('L’IA est désactivée par l’administrateur.').first()).toBeVisible();
    await expect(panel.getByRole('list', { name: 'Modèles à insérer' })).toBeVisible();
    await expect(generate(panel)).toHaveCount(0);
  });
});
