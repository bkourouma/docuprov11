/**
 * Sécurité Documentaire — EFFET réel des réglages sur la visibilité des documents (« le vrai test »
 * de la recette, plan sécurité §9). Règles : `DocumentsService.canAccess` (fiche, 404 si refus) et
 * `SearchService.buildWhere` (recherche), qui doivent dire la même chose.
 *
 * Chaque test travaille dans un espace neuf ; les documents naissent du parcours d'acquisition
 * (aide `../_helpers/documents`, pile avec worker nécessaire).
 */
import { test, expect, type ApiClient, type TestTenant } from '../../../fixtures';
import {
  TEST_PASSWORD,
  changeOwnPassword,
  createRole,
  createUser,
  personalPasswordFor,
  type CreatedUser,
} from '../_helpers/accounts';
import { createApiClient } from '../_helpers/admin';
import { creerDocumentIndexe, retirerDroitsDuDocument, visibilite } from '../_helpers/documents';

const VISIBLE = { recherche: true, fiche: 200 };
const MASQUE = { recherche: false, fiche: 404 };

let clients: ApiClient[] = [];

test.afterEach(async () => {
  await Promise.all(clients.map((c) => c.dispose()));
  clients = [];
});

async function adminDe(tenant: TestTenant): Promise<ApiClient> {
  const client = await createApiClient({ token: tenant.token });
  clients.push(client);
  return client;
}

async function utilisateur(
  admin: ApiClient,
  apiAs: (username: string, password: string) => Promise<ApiClient>,
  roleId: number,
): Promise<CreatedUser & { client: ApiClient }> {
  const user = await createUser(admin, { roleId });
  return { ...user, client: await apiAs(user.username, user.password) };
}

test('SOC-60 droit par type : sans droit sur un type restreint, le document disparaît de la recherche et sa fiche rend 404', async ({
  newTenant,
  apiAs,
  uniq,
}) => {
  const admin = await adminDe(await newTenant());
  const type = await admin.post<{ documentTypeId: number }>('referentials/document-types', {
    label: uniq('Type SOC60'),
  });
  const documentId = await creerDocumentIndexe(admin, {
    label: uniq('soc60'),
    documentTypeId: type.documentTypeId,
  });
  await retirerDroitsDuDocument(admin, documentId);

  const mien = await createRole(admin, { name: uniq('R SOC60'), menuKeys: ['/search'] });
  const autre = await createRole(admin, { name: uniq('Autre SOC60'), menuKeys: ['/search'] });
  const u = await utilisateur(admin, apiAs, mien.roleId);

  const droit = async (roleId: number, permissionLevelId: number, endDate?: string) =>
    admin.post<{ documentTypePermissionId: number }>('referentials/document-type-permissions', {
      documentTypeId: type.documentTypeId,
      roleId,
      permissionLevelId,
      ...(endDate ? { endDate } : {}),
    });
  const retirer = (d: { documentTypePermissionId: number }) =>
    admin.del(`referentials/document-type-permissions/${d.documentTypePermissionId}`);
  const indexer = async () =>
    (await u.client.raw.patch(`documents/${documentId}/indexation`, { label: uniq('relu') })).status();

  // Un type sans aucun droit n'est pas restreint.
  expect(await visibilite(u.client, documentId)).toEqual(VISIBLE);

  // Droit Consultation pour un autre rôle : le type devient restreint.
  await droit(autre.roleId, 2);
  expect(await visibilite(u.client, documentId)).toEqual(MASQUE);

  // Droit Consultation pour le rôle de U : visible, sans pouvoir d'indexation.
  const consultation = await droit(mien.roleId, 2);
  expect(await visibilite(u.client, documentId)).toEqual(VISIBLE);
  expect(await indexer()).toBe(403);

  // Droit Administration : indexation permise.
  const administration = await droit(mien.roleId, 4);
  expect(await indexer()).toBe(200);

  // Droit échu seul : sans effet.
  await retirer(consultation);
  await retirer(administration);
  await droit(mien.roleId, 2, '2000-01-01');
  expect(await visibilite(u.client, documentId)).toEqual(MASQUE);
});

test('SOC-61 confidentialité : un document de rang supérieur à l’habilitation est invisible (recherche + fiche 404), visible à rang égal', async ({
  newTenant,
  apiAs,
  uniq,
}) => {
  const admin = await adminDe(await newTenant());
  const niveau = async (prefix: string) =>
    admin.post<{ confidentialiteId: number; rank: number }>('referentials/confidentialites', {
      label: uniq(prefix),
    });
  // Le rang est attribué à la suite du plus élevé : le second niveau est au-dessus du premier.
  const bas = await niveau('Bas SOC61');
  const haut = await niveau('Haut SOC61');
  expect(haut.rank).toBeGreaterThan(bas.rank);

  const role = await createRole(admin, { name: uniq('R SOC61'), menuKeys: ['/search'] });
  // Le dépôt demande le menu d'acquisition par lot : rôle propre au créateur, celui du lecteur reste
  // limité à la recherche.
  const roleDepot = await createRole(admin, {
    name: uniq('D SOC61'),
    menuKeys: ['/search', '/acquisition'],
  });
  // Le créateur a besoin d'un profil pour que le document lui soit rattaché.
  const [profil] = await admin.get<{ groupId: number }[]>('users/groups/all');
  const login = uniq('createur').toLowerCase();
  await admin.post('users', {
    username: login,
    firstName: 'Créateur',
    lastName: 'SOC61',
    password: TEST_PASSWORD,
    roleId: roleDepot.roleId,
    groupId: profil!.groupId,
  });
  const motDePasse = personalPasswordFor(TEST_PASSWORD);
  await changeOwnPassword(login, TEST_PASSWORD, motDePasse);
  const createur = await apiAs(login, motDePasse);
  const u = await utilisateur(admin, apiAs, role.roleId);
  const documentId = await creerDocumentIndexe(createur, {
    label: uniq('soc61'),
    confidentialiteId: haut.confidentialiteId,
  });
  // Le droit nominatif du créateur est retiré : la confidentialité reste seule en jeu.
  await retirerDroitsDuDocument(admin, documentId);

  const habiliter = (confidentialiteId: number) =>
    admin.patch('users/confidentialite', { userIds: [u.userId], confidentialiteId });

  expect(await visibilite(u.client, documentId), 'sans habilitation').toEqual(MASQUE);
  await habiliter(bas.confidentialiteId);
  expect(await visibilite(u.client, documentId), 'niveau inférieur').toEqual(MASQUE);
  await habiliter(haut.confidentialiteId);
  expect(await visibilite(u.client, documentId), 'même niveau').toEqual(VISIBLE);
  expect(await visibilite(createur, documentId), 'créateur sous-habilité').toEqual(VISIBLE);

  // Comportement actuel figé : un niveau désactivé reste appliqué aux documents qui le portent
  // (le plan sécurité §5.3 annonce l'inverse, question produit ouverte).
  await habiliter(bas.confidentialiteId);
  await admin.del(`referentials/confidentialites/${haut.confidentialiteId}`);
  expect(await visibilite(u.client, documentId), 'niveau désactivé').toEqual(MASQUE);
});
