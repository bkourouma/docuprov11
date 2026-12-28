/** Liens envoyés par e-mail à un compte : réinitialisation du mot de passe, preuve d'adresse. */
import { expect, inspecterEcran, loginAs, test, uniq } from '../../fixtures';
import { createApiClient, createSharedAccount, loginApi } from '../../support';
import {
  createMember,
  expectRefusal,
  mailedLink,
  MEMBER_PASSWORD,
  openTokenLink,
  expectArrival,
} from './_helpers';

const NEW_PASSWORD = 'E2e-Nouveau-2026';
const GONE = [/^410 POST \/api\/auth\//];

test('PLA-30 mot de passe oublié : lien envoyé par l’administrateur, nouveau mot de passe, lien à usage unique', async ({
  newTenant,
  mails,
  openPage,
}) => {
  test.setTimeout(150_000);
  const tenant = await newTenant();
  // Compte à adresse prouvée, créé pour ce test dans sa seule organisation.
  const admin = await createApiClient({ token: tenant.token });
  const account = await createSharedAccount([admin], mails);
  await admin.dispose();

  const users = await openPage({ as: tenant, path: '/admin/users' });
  await users.getByRole('button', { name: `Autres actions pour ${account.email}` }).click();
  await users.getByRole('menuitem', { name: 'Réinitialiser le mot de passe' }).click();
  const seen = await mails.list({ to: account.email });
  await users
    .getByRole('dialog', { name: `Envoyer un lien de réinitialisation à « ${account.email} » ?` })
    .getByRole('button', { name: 'Envoyer le lien' })
    .click();
  const link = await mailedLink(mails, account.email, '/reset-password', seen);
  expect(link.mail.subject).toBe('Réinitialisation de votre mot de passe');

  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, link.url);
  await expect(page.getByLabel(/^Nouveau mot de passe/)).toBeVisible();
  await inspecterEcran(page, 'PLA-30 nouveau mot de passe');
  await page.getByLabel(/^Nouveau mot de passe/).fill(NEW_PASSWORD);
  await page.getByLabel('Confirmer le nouveau mot de passe').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click();
  await expect(page.getByText('Votre mot de passe a été modifié.')).toBeVisible();
  await inspecterEcran(page, 'PLA-30 mot de passe modifie');
  await page.getByRole('link', { name: 'Aller à la connexion' }).click();

  const anonymous = await createApiClient();
  await expectRefusal(
    await anonymous.raw.post('auth/login', { username: account.email, password: account.password }),
    401,
  );
  await anonymous.dispose();
  await loginAs(page, account.email, NEW_PASSWORD);

  await openTokenLink(page, link.url);
  await expect(page.getByText('Ce lien n’est plus valable. Demandez une nouvelle réinitialisation.')).toBeVisible();
});

test('PLA-31 lien de réinitialisation inconnu', async ({ openPage }) => {
  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, '/reset-password?token=lien-inexistant');
  await expect(page.getByText('Ce lien n’est plus valable. Demandez une nouvelle réinitialisation.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enregistrer le mot de passe' })).toHaveCount(0);
  await inspecterEcran(page, 'PLA-31 lien inconnu', { ignorer: GONE });
});

test('PLA-32 changement d’adresse : demande depuis le profil, confirmation par le lien', async ({
  newTenant,
  mails,
  openPage,
}) => {
  const tenant = await newTenant();
  const username = await createMember(tenant, { firstName: 'Kadiatou' });
  const email = `${uniq('adresse').toLowerCase()}@docupro-e2e.test`;

  const profile = await openPage({ as: { token: await loginApi(username, MEMBER_PASSWORD) }, path: '/profil' });
  const form = profile
    .locator('form')
    .filter({ has: profile.getByRole('button', { name: 'Envoyer le lien de confirmation' }) });
  // Écran « Mon profil » (autre module) : ses champs sont désignés par leur nature.
  await form.locator('input[type="email"]').fill(email);
  await form.locator('input[autocomplete="current-password"]').fill(MEMBER_PASSWORD);
  await form.getByRole('button', { name: 'Envoyer le lien de confirmation' }).click();
  const link = await mailedLink(mails, email, '/confirm-email');
  expect(link.mail.subject).toBe('Confirmation de votre adresse e-mail');

  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, link.url);
  await expect(page.getByText('Votre adresse e-mail est confirmée.')).toBeVisible();
  await expect(
    page.getByText('Pour vous connecter, utilisez désormais cette adresse e-mail à la place de votre identifiant.'),
  ).toBeVisible();
  await inspecterEcran(page, 'PLA-32 adresse confirmee');

  // L'adresse devient l'identifiant : l'ancien ne sert plus.
  const anonymous = await createApiClient();
  await expectRefusal(await anonymous.raw.post('auth/login', { username, password: MEMBER_PASSWORD }), 401);
  await anonymous.dispose();
  const after = await openPage({ as: { token: await loginApi(email, MEMBER_PASSWORD) }, path: '/profil' });
  await expect(after.getByText(email).first()).toBeVisible();
});

test('PLA-33 lien de confirmation inconnu', async ({ newTenant, openPage }) => {
  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, '/confirm-email?token=lien-inexistant');
  await expect(
    page.getByText('Cette adresse n’a pas pu être confirmée. Demandez un nouveau lien depuis votre profil.'),
  ).toBeVisible();
  await inspecterEcran(page, 'PLA-33 lien inconnu', { ignorer: GONE });

  // Avec une session ouverte, le lien de sortie ramène dans l'application.
  const signedIn = await openPage({ as: await newTenant() });
  await openTokenLink(signedIn, '/confirm-email?token=lien-inexistant');
  await signedIn.getByRole('link', { name: 'Aller à l’accueil' }).click();
  await expectArrival(signedIn, /\/confirm-email/);
});
