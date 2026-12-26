/** Racines de connecteurs attribuées aux organisations. */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test, uniq } from '../../fixtures';

const add = (page: Page) => page.getByRole('button', { name: 'Ajouter la racine' }).click();

async function filterTenant(page: Page, tenantId: number): Promise<void> {
  const box = page.getByLabel('Filtrer par numéro de tenant');
  await box.fill(String(tenantId));
  await box.press('Enter');
}

test('PLA-45 ajouter, filtrer et supprimer une racine ; refuser doublon et recoupement', async ({ newTenant, openPage }) => {
  const first = await newTenant();
  const second = await newTenant();
  const folder = `/srv/e2e-plateforme/${uniq('racine')}`;
  const page = await openPage({ as: 'operator', path: '/platform/connector-roots' });
  await expect(page.getByRole('heading', { level: 1, name: 'Racines de connecteurs' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Numéro du tenant', exact: true }).fill(String(first.tenantId));
  await page.getByRole('radio', { name: 'Dossier partagé' }).check();
  await page.getByLabel('Chemin du dossier').fill(folder);
  await page.getByLabel('Libellé').fill('Partage comptabilité');
  await add(page);
  await expect(page.getByText('Racine ajoutée.')).toBeVisible();
  await filterTenant(page, first.tenantId);
  const created = page.getByRole('row').filter({ hasText: folder });
  await expect(created).toContainText('Partage comptabilité');

  await page.getByRole('textbox', { name: 'Numéro du tenant', exact: true }).fill(String(first.tenantId));
  await page.getByLabel('Chemin du dossier').fill(folder);
  await add(page);
  await expect(page.getByText('Cette racine est déjà attribuée.').first()).toBeVisible();

  await page.getByRole('textbox', { name: 'Numéro du tenant', exact: true }).fill(String(second.tenantId));
  await page.getByLabel('Chemin du dossier').fill(`${folder}/sous-dossier`);
  await add(page);
  await expect(page.getByText('Ce dossier recoupe la racine d’une autre organisation.').first()).toBeVisible();
  await inspecterEcran(page, 'PLA-45 recoupement refuse', {
    ignorer: [/^409 POST \/api\/platform\/connector-roots$/],
  });

  await created.getByRole('button', { name: 'Supprimer' }).click();
  await page
    .getByRole('dialog', { name: `Supprimer la racine « ${folder} » ?` })
    .getByRole('button', { name: 'Supprimer' })
    .click();
  await expect(page.getByText('Racine supprimée.')).toBeVisible();
  await expect(page.getByText('Aucune racine pour ce tenant.')).toBeVisible();
});

test('PLA-46 racines : saisies refusées', async ({ openPage }) => {
  const page = await openPage({ as: 'operator', path: '/platform/connector-roots' });
  await page.getByRole('textbox', { name: 'Numéro du tenant', exact: true }).fill('zéro');
  await page.getByRole('radio', { name: 'Dossier partagé' }).check();
  await page.getByLabel('Chemin du dossier').fill('dossier/relatif');
  await add(page);
  await expect(page.getByText('Saisissez le numéro du tenant (entier positif).')).toBeVisible();
  await expect(page.getByText('Le chemin doit être absolu', { exact: false })).toBeVisible();

  await page.getByLabel('Chemin du dossier').fill('/srv/e2e/../ailleurs');
  await add(page);
  await expect(page.getByText('Le chemin ne doit pas contenir « .. ».')).toBeVisible();

  await page.getByRole('radio', { name: 'Hôte autorisé' }).check();
  await page.getByLabel('Nom ou adresse de l’hôte').fill('https://serveur.test:8080/chemin');
  await add(page);
  await expect(
    page.getByText('Indiquez seulement le nom ou l’adresse de l’hôte, sans schéma, port ni chemin.'),
  ).toBeVisible();
  await inspecterEcran(page, 'PLA-46 saisies refusees');
});
