/** Invitations : envoi, acceptation, refus du lien, droits d'émission. */
import type { Page } from '@playwright/test';
import { expect, inspecterEcran, test, uniq } from '../../fixtures';
import { createApiClient, createSharedAccount, loginApi, loginSession } from '../../support';
import {
  acceptInvitation,
  canExpireInvitation,
  createMember,
  expectRefusal,
  expireInvitation,
  mailedLink,
  MEMBER_PASSWORD,
  openInvitedTenant,
  openTokenLink,
  tenantIdentity,
  expectArrival,
} from './_helpers';

// Une fenêtre de limite de débit (61 s) doit tenir dans le délai d'un test.
test.describe.configure({ timeout: 150_000 });

const INVALID = 'Ce lien n’est plus valable. Demandez-en un nouveau à votre administrateur.';

async function expectInvalidLink(page: Page, url: string): Promise<void> {
  await openTokenLink(page, url);
  await expect(page.getByText(INVALID)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Aller à la connexion' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Créer mon compte et rejoindre' })).toHaveCount(0);
}

const pendingRow = (page: Page, email: string) => page.getByRole('row').filter({ hasText: email });

test('PLA-20 premier administrateur, compte nouveau : invitation reçue puis acceptée', async ({
  mails,
  openPage,
  operatorApi,
}) => {
  const tenant = await openInvitedTenant(operatorApi);
  const link = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');

  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, link.url);
  await expect(page.getByText(`Vous êtes invité à rejoindre l’organisation « ${tenant.name} ».`)).toBeVisible();
  await expect(page.getByText(`Adresse invitée : ${tenant.adminEmail}`)).toBeVisible();
  await expect(page).toHaveURL(/\/accept-invitation$/);
  await inspecterEcran(page, 'PLA-20 invitation compte nouveau');

  await page.getByLabel('Prénom').fill('Mariama');
  await page.getByLabel('Nom de famille').fill('Essai');
  await page.getByLabel(/^Mot de passe/).fill(MEMBER_PASSWORD);
  await page.getByLabel('Confirmer le mot de passe').fill(`${MEMBER_PASSWORD}x`);
  await page.getByRole('button', { name: 'Créer mon compte et rejoindre' }).click();
  await expect(page.getByText('Les deux saisies diffèrent')).toBeVisible();

  await page.getByLabel('Confirmer le mot de passe').fill(MEMBER_PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte et rejoindre' }).click();
  await expect(page.getByText('Bienvenue ! Votre compte est créé.')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expectArrival(page, /\/accept-invitation/);

  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await expect(operator.getByText('Aucune invitation en attente.')).toBeVisible();
  await inspecterEcran(operator, 'PLA-20 fiche apres acceptation');
});

test('PLA-21 compte existant : connexion puis rattachement à la seconde organisation', async ({
  newTenant,
  mails,
  openPage,
  operatorApi,
}) => {
  const first = await newTenant();
  const admin = await createApiClient({ token: first.token });
  const account = await createSharedAccount([admin], mails);
  await admin.dispose();
  const seen = await mails.list({ to: account.email });
  const second = await openInvitedTenant(operatorApi, { adminEmail: account.email });
  const link = await mailedLink(mails, account.email, '/accept-invitation', seen);

  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, link.url);
  await expect(
    page.getByText('Un compte existe déjà pour cette adresse. Connectez-vous avec ce compte pour rejoindre l’organisation.'),
  ).toBeVisible();
  await expect(page.getByLabel('Nom d’utilisateur')).toHaveValue(account.email);
  await inspecterEcran(page, 'PLA-21 invitation compte existant');
  await page.getByLabel('Mot de passe').fill(account.password);
  await page.getByRole('button', { name: 'Se connecter et rejoindre' }).click();
  await expectArrival(page, /\/accept-invitation/);

  expect(await loginApi(account.email, account.password, { tenantId: second.tenantId })).toBeTruthy();
});

test('PLA-22 lien déjà utilisé', async ({ mails, openPage, operatorApi }) => {
  const tenant = await openInvitedTenant(operatorApi);
  const link = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');
  await acceptInvitation(link.token);
  const page = await openPage({ as: 'anonymous' });
  await expectInvalidLink(page, link.url);
  await inspecterEcran(page, 'PLA-22 lien deja utilise', { ignorer: [/^(410|429) POST \/api\/auth\//] });
});

test('PLA-23 invitation révoquée depuis la fiche', async ({ mails, openPage, operatorApi }) => {
  const tenant = await openInvitedTenant(operatorApi);
  const link = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');

  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await pendingRow(operator, tenant.adminEmail).getByRole('button', { name: 'Révoquer' }).click();
  await operator
    .getByRole('dialog', { name: `Révoquer l’invitation de ${tenant.adminEmail} ?` })
    .getByRole('button', { name: 'Révoquer' })
    .click();
  await expect(operator.getByText('Invitation révoquée.')).toBeVisible();
  await expect(operator.getByText('Aucune invitation en attente.')).toBeVisible();

  await expectInvalidLink(await openPage({ as: 'anonymous' }), link.url);
});

test('PLA-24 invitation renvoyée : seul le dernier lien fonctionne', async ({ mails, openPage, operatorApi }) => {
  const tenant = await openInvitedTenant(operatorApi);
  const first = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');

  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await pendingRow(operator, tenant.adminEmail).getByRole('button', { name: 'Renvoyer' }).click();
  await expect(operator.getByText('Invitation renvoyée.')).toBeVisible();
  const second = await mailedLink(mails, tenant.adminEmail, '/accept-invitation', [first.mail]);

  const page = await openPage({ as: 'anonymous' });
  await expectInvalidLink(page, first.url);
  await openTokenLink(page, second.url);
  await expect(page.getByRole('button', { name: 'Créer mon compte et rejoindre' })).toBeVisible();
});

test('PLA-25 lien expiré', async ({ mails, openPage, operatorApi }) => {
  test.fixme(!canExpireInvitation, 'PostgreSQL hors conteneur : aucune voie hermétique pour vieillir une invitation');
  const tenant = await openInvitedTenant(operatorApi);
  const link = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');
  await expireInvitation(tenant.invitationId);
  await expectInvalidLink(await openPage({ as: 'anonymous' }), link.url);
});

test('PLA-26 administrateur joignable : plus d’invitation depuis la console', async ({
  newTenant,
  openPage,
  operatorApi,
}) => {
  const tenant = await newTenant();
  const page = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await expect(
    page.getByText('Ce tenant a un administrateur qui peut se connecter : les nouvelles invitations se font depuis son espace.'),
  ).toBeVisible();
  await inspecterEcran(page, 'PLA-26 administrateur joignable');

  await expectRefusal(
    await operatorApi.raw.post(`platform/tenants/${tenant.tenantId}/invitations`, { email: tenantIdentity().adminEmail }),
    409,
    'TENANT_ADMIN_REACHABLE',
  );
});

test('PLA-27 inviter un administrateur depuis la fiche', async ({ mails, openPage, operatorApi }) => {
  const tenant = await openInvitedTenant(operatorApi);
  const invited = tenantIdentity().adminEmail;
  const page = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await page.getByRole('button', { name: /^Inviter (le premier compte|un) administrateur/ }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Adresse e-mail de la personne invitée').fill(invited);
  await dialog.getByLabel('Nom de la personne invitée').fill('Second Essai');
  await inspecterEcran(page, 'PLA-27 fenetre d invitation');
  await dialog.getByRole('button', { name: 'Envoyer l’invitation' }).click();
  await expect(page.getByText('Invitation envoyée.')).toBeVisible();
  await expect(pendingRow(page, invited)).toBeVisible();
  const link = await mailedLink(mails, invited, '/accept-invitation');
  expect(link.mail.subject).toBe(`Invitation à rejoindre ${tenant.name}`);
});

test('PLA-28 compte direct créé depuis la fiche d’une organisation sans administrateur', async ({
  openPage,
  operatorApi,
}) => {
  const tenant = await openInvitedTenant(operatorApi);
  const login = `second-${tenant.slug}`;
  const page = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await page.getByRole('button', { name: 'Créer un compte direct' }).click();
  const dialog = page.getByRole('dialog', { name: 'Créer un compte direct' });
  await dialog.getByLabel('Identifiant').fill(login);
  await dialog.getByLabel('Prénom').fill('Ibrahima');
  await dialog.getByLabel('Nom de famille').fill('Essai');
  await dialog.getByRole('button', { name: 'Créer le compte' }).click();
  await expect(page.getByRole('textbox', { name: 'Mot de passe provisoire' })).not.toHaveValue('');
  await inspecterEcran(page, 'PLA-28 mot de passe provisoire');
});

test('PLA-29 inviter deux fois la même adresse : une seule invitation, seul le dernier lien sert', async ({
  mails,
  openPage,
  operatorApi,
}) => {
  const tenant = await openInvitedTenant(operatorApi);
  const first = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');
  await operatorApi.post(`platform/tenants/${tenant.tenantId}/invitations`, {
    email: tenant.adminEmail,
    name: 'Administrateur invité',
  });
  const second = await mailedLink(mails, tenant.adminEmail, '/accept-invitation', [first.mail]);

  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await expect(pendingRow(operator, tenant.adminEmail)).toHaveCount(1);
  const page = await openPage({ as: 'anonymous' });
  await expectInvalidLink(page, first.url);
  await openTokenLink(page, second.url);
  await expect(page.getByRole('button', { name: 'Créer mon compte et rejoindre' })).toBeVisible();
});

test('PLA-34 administrateur invité : profil par défaut, il crée un espace', async ({ mails, operatorApi }) => {
  const tenant = await openInvitedTenant(operatorApi);
  const link = await mailedLink(mails, tenant.adminEmail, '/accept-invitation');
  const api = await createApiClient({ token: await acceptInvitation(link.token) });
  try {
    const me = await api.get<{ userGroupId: number | null }>('auth/me');
    expect(me.userGroupId).not.toBeNull();
    const created = await api.raw.post('spaces', { label: `Espace ${tenant.slug}`, kind: 1 });
    expect(created.status()).toBe(201);
  } finally {
    await api.dispose();
  }
});

test('PLA-35b droits sur les invitations selon le profil', async ({ newTenant, apiAs }) => {
  const tenant = await newTenant();
  const admin = await apiAs(tenant.admin.username, tenant.admin.password);
  const ordinary = await admin.post<{ roleId: number }>('roles', {
    name: uniq('Accueil'),
    menuKeys: ['/admin/users'],
  });
  const system = (await admin.get<Array<{ roleId: number; isSystem: boolean }>>('roles')).find((r) => r.isSystem);
  expect(system).toBeDefined();
  const member = await apiAs(await createMember(tenant, { roleId: ordinary.roleId }), MEMBER_PASSWORD);
  const invite = (roleId: number) => ({ email: tenantIdentity().adminEmail, roleId });

  await test.step('rôle ordinaire : émettre, renvoyer, révoquer', async () => {
    const created = await member.raw.post('invitations', invite(ordinary.roleId));
    expect(created.status()).toBe(201);
    const { id } = (await created.json()) as { id: number };
    expect((await member.raw.post(`invitations/${id}/resend`)).status()).toBe(200);
    expect((await member.raw.post(`invitations/${id}/revoke`)).status()).toBe(200);
  });

  await test.step('rôle système : refusé au membre, permis à l’administrateur', async () => {
    await expectRefusal(await member.raw.post('invitations', invite(system!.roleId)), 403);
    const { id } = await admin.post<{ id: number }>('invitations', invite(system!.roleId));
    await expectRefusal(await member.raw.post(`invitations/${id}/resend`), 403);
    await expectRefusal(await member.raw.post(`invitations/${id}/revoke`), 403);
    expect((await admin.raw.post(`invitations/${id}/resend`)).status()).toBe(200);
    expect((await admin.raw.post(`invitations/${id}/revoke`)).status()).toBe(200);
  });
});

test('PLA-36 renvoi d’une invitation dont l’émetteur n’est plus habilité : refus, puis nouvelle invitation', async ({
  newTenant,
  mails,
  openPage,
  apiAs,
}) => {
  const tenant = await newTenant();
  const invited = tenantIdentity().adminEmail;
  const admin = await apiAs(tenant.admin.username, tenant.admin.password);
  const role = await admin.post<{ roleId: number }>('roles', { name: uniq('Accueil'), menuKeys: ['/admin/users'] });
  const issuer = await apiAs(await createMember(tenant, { roleId: role.roleId }), MEMBER_PASSWORD);
  const { userId } = await issuer.get<{ userId: number }>('auth/me');
  await issuer.post('invitations', { email: invited, roleId: role.roleId });
  const first = await mailedLink(mails, invited, '/accept-invitation');
  // L'administrateur désactive ensuite la personne qui a invité.
  await admin.post(`users/${userId}/disable`);

  const operator = await openPage({ as: 'operator', path: `/platform/tenants/${tenant.tenantId}` });
  await pendingRow(operator, invited).getByRole('button', { name: 'Renvoyer' }).click();
  await expect(
    operator.getByText('Renvoi impossible : la personne qui a émis cette invitation n’est plus habilitée à inviter.'),
  ).toBeVisible();
  await expect(operator.getByText('Invitation renvoyée.')).toHaveCount(0);
  await expect(pendingRow(operator, invited)).toHaveCount(1);
  // L'organisation a toujours un administrateur : la console renvoie vers son espace.
  await expect(
    operator.getByText('Ce tenant a un administrateur qui peut se connecter : les nouvelles invitations se font depuis son espace.'),
  ).toBeVisible();
  await inspecterEcran(operator, 'PLA-36 renvoi refuse', {
    ignorer: [/^409 POST \/api\/platform\/tenants\/\d+\/invitations\/\d+\/resend$/],
  });

  // L'invitation reste en attente : l'administrateur la renvoie depuis son espace et la reprend à son nom.
  const [pending] = (await admin.get<Array<{ id: number; email: string }>>('invitations')).filter((i) => i.email === invited);
  expect(pending).toBeDefined();
  await admin.post(`invitations/${pending!.id}/resend`);
  await operator.reload();
  await expect(pendingRow(operator, invited)).toHaveCount(1);

  const link = await mailedLink(mails, invited, '/accept-invitation', [first.mail]);
  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, link.url);
  await expect(page.getByRole('button', { name: 'Créer mon compte et rejoindre' })).toBeVisible();
});

test('PLA-37 compte existant à mot de passe provisoire : changement imposé avant toute session', async ({
  newTenant,
  mails,
  openPage,
  operatorApi,
  apiAs,
}) => {
  const tenant = await newTenant();
  // Compte créé par un gestionnaire (mot de passe provisoire), puis adresse prouvée par son titulaire.
  const username = await createMember(tenant, { firstName: 'Mariama' });
  const email = tenantIdentity().adminEmail;
  const member = await apiAs(username, MEMBER_PASSWORD);
  await member.post('account/email-proof/request', { email, currentPassword: MEMBER_PASSWORD });
  const proof = await mailedLink(mails, email, '/confirm-email');
  const anonymous = await createApiClient();
  await anonymous.post('auth/email-proof/confirm', { token: proof.token });
  await anonymous.dispose();
  const second = await openInvitedTenant(operatorApi, { adminEmail: email });
  const link = await mailedLink(mails, email, '/accept-invitation', [proof.mail]);

  const page = await openPage({ as: 'anonymous' });
  await openTokenLink(page, link.url);
  await page.getByLabel('Mot de passe').fill(MEMBER_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter et rejoindre' }).click();
  await expect(page.getByRole('heading', { name: 'Changez votre mot de passe' })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem('token'))).toBeNull();
  await inspecterEcran(page, 'PLA-37 changement impose');

  const chosen = 'E2e-Choisi-2026';
  await page.getByLabel(/^Nouveau mot de passe/).fill(chosen);
  await page.getByLabel('Confirmer le nouveau mot de passe').fill(chosen);
  await page.getByRole('button', { name: 'Valider et continuer' }).click();
  await expectArrival(page, /\/accept-invitation/);
  expect((await loginSession(email, chosen, { tenantId: second.tenantId })).mustChangePwd).toBe(false);
});
