/** Réglages IA : part de l'exploitant et part de l'administrateur de l'organisation. */
import { expect, inspecterEcran, test } from '../../fixtures';

/** « Modèle » seul (la mention « facultatif » fait partie du nom), pas « Modèle d’embeddings ». */
const MODEL_FIELD = /^Modèle\s*(\(facultatif\))?$/;

test('PLA-47 exploitant : renseigner l’IA d’une organisation', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await page.getByRole('link', { name: 'Réglages IA' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages IA' })).toBeVisible();
  await expect(page.getByText('Fournisseur ou point d’accès non renseigné')).toBeVisible();

  await page.getByLabel('Fournisseur').fill('ollama');
  await page.getByRole('textbox', { name: MODEL_FIELD }).fill('modele-test');
  await page.getByLabel('Point d’accès du modèle').fill('http://127.0.0.1:11434');
  await page.getByLabel('Seuil d’application automatique').fill('0.9');
  await page.getByLabel('Délai d’attente (secondes)').fill('45');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages enregistrés.')).toBeVisible();
  await expect(page.getByText('Fournisseur et point d’accès renseignés')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('textbox', { name: MODEL_FIELD })).toHaveValue('modele-test');
  await expect(page.getByLabel('Délai d’attente (secondes)')).toHaveValue('45');
  await inspecterEcran(page, 'PLA-47 reglages IA exploitant');
  await page.getByRole('link', { name: 'Retour à la fiche du tenant' }).click();
  await expect(page.getByRole('heading', { level: 1, name: tenant.name })).toBeVisible();
});

test('PLA-48 exploitant : réglages IA refusés', async ({ newTenant, openPage }) => {
  const tenant = await newTenant();
  const page = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}/ai` });
  await page.getByLabel('Référence de la clé d’API').fill('autre_variable');
  await page.getByLabel('Seuil d’application automatique').fill('2');
  await page.getByLabel('Délai d’attente (secondes)').fill('601');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(
    page.getByText('Référence invalide : OPENAI_API_KEY, ou un nom commençant par GED_AI_ (majuscules, chiffres et _).'),
  ).toBeVisible();
  await expect(page.getByText('Le seuil doit être un nombre entre 0 et 1.')).toBeVisible();
  await expect(page.getByText('Le délai doit être un entier entre 1 et 600 secondes.')).toBeVisible();
  await inspecterEcran(page, 'PLA-48 reglages IA refuses');
});

test('PLA-55 administrateur : mode local possible seulement après le réglage de l’exploitant', async ({
  newTenant,
  openPage,
  operatorApi,
}) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/admin/organisation/ia' });
  await expect(page.getByRole('heading', { level: 1, name: 'Réglages IA' })).toBeVisible();
  await inspecterEcran(page, 'PLA-55 reglages IA administrateur');

  await page.getByRole('radio', { name: /^Locale/ }).check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  // Le même texte peut aussi être annoncé par une notification : on vise l'avis de l'écran.
  await expect(
    page.locator('#contenu').getByText(
      'Le mode local n’est pas disponible tant que l’exploitant n’a pas configuré de point d’accès pour votre organisation.',
    ),
  ).toBeVisible();
  await inspecterEcran(page, 'PLA-55 mode local refuse', { ignorer: [/^(400|409|422) (PUT|PATCH|POST) \/api\//] });

  await operatorApi.put(`platform/tenants/${tenant.tenantId}/ai-settings`, {
    provider: 'ollama',
    model: 'modele-test',
    endpoint: 'http://127.0.0.1:11434',
    autoApplyThreshold: null,
    timeoutSeconds: 60,
  });
  await page.reload();
  await page.getByRole('radio', { name: /^Locale/ }).check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Réglages IA enregistrés')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: /^Locale/ })).toBeChecked();
});
