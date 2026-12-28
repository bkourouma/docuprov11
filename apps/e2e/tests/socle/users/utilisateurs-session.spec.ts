/**
 * Cycle de vie d'un compte côté API : sort d'un jeton déjà émis après désactivation, suppression ou
 * changement de la qualité d'administrateur, réinitialisation du mot de passe, garde-fous sur
 * les administrateurs.
 * Scénarios SOC-26, SOC-27 (réinitialisation par l'API), SOC-28 (jeton d'un compte supprimé), SOC-29.
 */
import { test, expect } from '../../../fixtures';
import { createUser, disableUser } from '../_helpers/accounts';
import { login, rawLogin, type ApiLike, type Me } from '../_helpers/tache-a';

test.describe('Comptes — sessions et mots de passe', () => {
  test('SOC-26 compte désactivé : le jeton déjà émis est refusé', async ({ api, apiAs }) => {
    const user = await createUser(api, {});
    const client = (await apiAs(user.username, user.password)) as ApiLike;
    // Session ouverte et fonctionnelle avant la désactivation.
    const me: Me = await client.get('/auth/me');
    expect(me.userId).toBe(user.userId);

    await disableUser(api, user.userId);

    for (const res of [
      await client.raw.get('/auth/me'),
      await client.raw.get('/auth/profile'),
      await client.raw.post('/auth/change-password', { currentPassword: user.password, newPassword: 'Autre-1234!' }),
    ]) {
      expect(res.status()).toBe(403);
      expect(((await res.json()) as { errorCode?: string }).errorCode).toBe('MEMBERSHIP_DISABLED');
    }
  });

  test('SOC-26 administrateur rétrogradé : sa session est fermée, puis il n’a plus les droits', async ({
    api,
    apiAs,
  }) => {
    const chef = await createUser(api, { isAdmin: true });
    const client = (await apiAs(chef.username, chef.password)) as ApiLike;
    expect((await client.raw.get('/users')).status()).toBe(200);
    expect((await client.raw.get('/roles/menus')).status()).toBe(200);

    await api.patch(`/users/${chef.userId}`, { isAdmin: false });

    const refused = await client.raw.get('/users');
    expect(refused.status()).toBe(401);
    expect(((await refused.json()) as { errorCode?: string }).errorCode).toBe('SESSION_REVOKED');

    // Nouvelle connexion, aucun rôle : seuls l'accueil et les lectures partagées restent.
    const again = (await apiAs(chef.username, chef.password)) as ApiLike;
    expect((await again.raw.get('/users')).status()).toBe(403);
    expect((await again.raw.get('/roles/menus')).status()).toBe(403);
    const me: Me = await again.get('/auth/me');
    expect(me.isAdmin).toBe(false);
    expect(me.menuKeys).toEqual(['/']);
  });

  test('SOC-28 compte supprimé : le jeton déjà émis est refusé (401)', async ({ api, apiAs }) => {
    const user = await createUser(api, {});
    const client = (await apiAs(user.username, user.password)) as ApiLike;
    expect((await client.raw.get('/auth/me')).status()).toBe(200);

    await api.del(`/users/${user.userId}`);

    expect((await client.raw.get('/auth/me')).status()).toBe(401);
    expect((await client.raw.get('/auth/profile')).status()).toBe(401);
  });

  test('SOC-27 réinitialisation du mot de passe par l’API : ancien refusé, nouveau provisoire', async ({
    api,
    request,
  }) => {
    const user = await createUser(api, {});
    const next = 'Reset-5678!';

    expect(await api.post(`/users/${user.userId}/reset-password`, { newPassword: next })).toEqual({
      reset: true,
      method: 'temporary',
    });

    expect((await rawLogin(request, user.username, user.password)).status()).toBe(401);
    const session = await login(request, user.username, next);
    expect(session.mustChangePwd).toBe(true);

    const raw = (api as ApiLike).raw;
    // Mot de passe trop court : 400.
    expect((await raw.post(`/users/${user.userId}/reset-password`, { newPassword: '12345' })).status()).toBe(400);
    // Identifiant libre sans mot de passe fourni : 400.
    const missing = await raw.post(`/users/${user.userId}/reset-password`, {});
    expect(missing.status()).toBe(400);
    expect(((await missing.json()) as { errorCode?: string }).errorCode).toBe('TEMPORARY_PASSWORD_REQUIRED');
    // Compte inexistant : 404.
    expect((await raw.post('/users/2147483000/reset-password', { newPassword: next })).status()).toBe(404);
  });

  test('SOC-29 un administrateur ne peut ni se désactiver, ni se supprimer, ni se rétrograder', async ({
    api,
    apiAs,
  }) => {
    // Compte dédié : le compte du seed, utilisé par toute la suite, n'est jamais visé.
    const chef = await createUser(api, { isAdmin: true });
    const client = (await apiAs(chef.username, chef.password)) as ApiLike;

    for (const res of [
      await client.raw.patch(`/users/${chef.userId}`, { isDisabled: true }),
      await client.raw.patch(`/users/${chef.userId}`, { isAdmin: false }),
      await client.raw.post(`/users/${chef.userId}/disable`),
      await client.raw.del(`/users/${chef.userId}`),
    ]) {
      expect(res.status()).toBe(403);
      expect(((await res.json()) as { errorCode?: string }).errorCode).toBe('SELF_ACTION_FORBIDDEN');
    }

    const me: Me = await client.get('/auth/me');
    expect(me.isAdmin).toBe(true);
  });
});
