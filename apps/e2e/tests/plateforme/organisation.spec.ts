/** Administration de l'organisation par son administrateur : fiche et clés d'agent. */
import type { APIResponse, Page } from '@playwright/test';
import { expect, inspecterEcran, test } from '../../fixtures';
import { createApiClient } from '../../support';

test('PLA-52 fiche de l’organisation : modification conservée', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/admin/organisation' });
  await expect(page.getByRole('heading', { level: 1, name: 'Organisation' })).toBeVisible();
  await expect(page.getByLabel('Identifiant court')).toHaveValue(tenant.slug);
  await expect(page.getByLabel('Identifiant court')).not.toBeEditable();
  const save = page.getByRole('button', { name: 'Enregistrer' });
  await expect(save).toBeDisabled();

  await page.getByLabel('Raison sociale').fill(`${tenant.name} SA`);
  await page.getByLabel('Téléphone').fill('+224 600 00 00 00');
  await expect(page.getByText('Modifications non enregistrées')).toBeVisible();
  await save.click();
  await expect(page.getByText('Profil de l’organisation enregistré')).toBeVisible();

  await page.reload();
  await expect(page.getByLabel('Raison sociale')).toHaveValue(`${tenant.name} SA`);
  await expect(page.getByLabel('Téléphone')).toHaveValue('+224 600 00 00 00');
  await inspecterEcran(page, 'PLA-52 fiche de l organisation');
});

test('PLA-53 fiche de l’organisation : nom obligatoire', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/admin/organisation' });
  await page.getByLabel('Nom de l’organisation').fill('a');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Saisissez le nom de l’organisation (2 caractères au moins).')).toBeVisible();
  await inspecterEcran(page, 'PLA-53 nom refuse');
});

/** Appel d'un agent de numérisation : la clé seule, sans session. */
async function agentCall(key: string): Promise<APIResponse> {
  const anonymous = await createApiClient();
  const response = await anonymous.raw.get('courriers/documents-scannes', { headers: { 'X-Api-Key': key } });
  await anonymous.dispose();
  return response;
}

/** Lit la clé dans la fenêtre de révélation puis la ferme. */
async function takeKey(page: Page, title: 'Clé émise' | 'Clé renouvelée'): Promise<string> {
  const dialog = page.getByRole('dialog', { name: title });
  await expect(
    dialog.getByText('Cette clé ne sera plus jamais affichée. Copiez-la maintenant et conservez-la en lieu sûr.'),
  ).toBeVisible();
  const key = await dialog.getByRole('textbox', { name: 'Clé en clair' }).inputValue();
  const close = dialog.getByRole('button', { name: 'Fermer', exact: true }).last();
  await expect(close).toBeDisabled();
  await dialog.getByRole('checkbox', { name: 'J’ai copié la clé' }).check();
  await close.click();
  await expect(dialog).toBeHidden();
  return key;
}

test('PLA-54 clé d’agent : émission, secret montré une fois, renouvellement, révocation', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const label = `Poste accueil ${tenant.slug}`;
  const page = await openPage({ as: tenant, path: '/admin/organisation/cles-agent' });
  await expect(page.getByRole('heading', { level: 1, name: 'Clés d’agent de numérisation' })).toBeVisible();
  await expect(page.getByText('Aucune clé d’agent de numérisation')).toBeVisible();

  await page.getByRole('button', { name: 'Émettre une clé' }).first().click();
  const issue = page.getByRole('dialog', { name: 'Émettre une clé' });
  await issue.getByLabel('Libellé de la clé').fill(label);
  await issue.getByRole('button', { name: 'Émettre', exact: true }).click();
  const first = await takeKey(page, 'Clé émise');
  await inspecterEcran(page, 'PLA-54 cles d agent');
  expect(first).toMatch(/^sak_[0-9a-f]{8}\./);
  expect((await agentCall(first)).status()).toBe(200);

  const keyRow = page.getByRole('row').filter({ hasText: label });
  await expect(keyRow.filter({ hasText: 'Active' })).toHaveCount(1);
  await page.reload();
  await expect(keyRow.first()).toBeVisible();
  await expect(page.getByText(first)).toHaveCount(0);

  await keyRow.getByRole('button', { name: 'Renouveler' }).click();
  await page
    .getByRole('dialog', { name: `Renouveler la clé « ${label} » ?` })
    .getByRole('button', { name: 'Renouveler' })
    .click();
  const second = await takeKey(page, 'Clé renouvelée');
  expect(second).not.toBe(first);
  expect((await agentCall(first)).status()).toBe(401);
  expect((await agentCall(second)).status()).toBe(200);

  await keyRow.filter({ hasText: 'Active' }).getByRole('button', { name: 'Révoquer' }).click();
  await page
    .getByRole('dialog', { name: `Révoquer la clé « ${label} » ?` })
    .getByRole('button', { name: 'Révoquer' })
    .click();
  await expect(page.getByText('Clé révoquée')).toBeVisible();
  await expect(keyRow.filter({ hasText: 'Active' })).toHaveCount(0);
  expect((await agentCall(second)).status()).toBe(401);
});

test('PLA-56 clé d’agent : libellé obligatoire', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/admin/organisation/cles-agent' });
  await page.getByRole('button', { name: 'Émettre une clé' }).first().click();
  const issue = page.getByRole('dialog', { name: 'Émettre une clé' });
  await issue.getByRole('button', { name: 'Émettre', exact: true }).click();
  await expect(issue.getByText('Saisissez un libellé pour cette clé.')).toBeVisible();
  await inspecterEcran(page, 'PLA-56 libelle obligatoire');
});
