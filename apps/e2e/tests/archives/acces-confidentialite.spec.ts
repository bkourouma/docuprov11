/**
 * Accès de la recherche P3 — confidentialité, droits explicites (« refus par défaut ») et refus
 * par permission — ARC-20 à ARC-22.
 *
 * Règle vérifiée (portée par `SearchService.buildWhere` et `DocumentsService.canAccess`, qui
 * doivent rester identiques), pour un utilisateur ni administrateur ni agent de numérisation :
 *  - CONFIDENTIALITÉ : un document sans niveau est ouvert ; sinon il faut une habilitation de rang
 *    supérieur ou égal, OU être le créateur, OU détenir un droit nominatif sur CE document ;
 *  - DROITS EXPLICITES : un document (ou son type) qui porte au moins un droit en vigueur est
 *    réservé à ses bénéficiaires. Document sans aucun droit (FR-027) : H41, question produit à
 *    décider.
 * Chaque refus est vérifié sur les quatre canaux : liste ET total de la recherche, export, fiche
 * (`GET /documents/:id`) et binaire (`GET /documents/:id/files/:fileId/content`).
 *
 * Les documents sont créés par l'administrateur : l'utilisateur restreint n'en est jamais le
 * créateur, son passe-droit ne joue donc pas.
 */
import { test, expect } from '../../fixtures';
import type { ApiClient } from '../../fixtures';
import { attendreEcranRefuse } from './_helpers/archives-data';
import { creerUtilisateurAvecMenus } from './_helpers/utilisateurs';
import {
  NIVEAU,
  accorderDroitDocument,
  compteGroupeDe,
  creerConfidentialite,
  creerDocumentArchive,
  creerTypeDocument,
  exporterBrut,
  habiliter,
  lignesResultat,
  ouvrirRecherche,
  rechercher,
  rechercherTexte,
} from './_helpers/documents';

// Pile E2E partagée avec quatre autres piles sur la même machine : les 60 s par défaut ne suffisent
// pas aux parcours qui préparent beaucoup de données par l'API. Aucune assertion n'est relâchée.
test.describe.configure({ timeout: 180_000 });

/** Tri numérique (le `sort()` par défaut compare des chaînes : 10 < 9). */
const croissant = (a: number, b: number) => a - b;

/** Identifiants visibles par `client` pour ce jeton, et total annoncé. */
async function visibles(client: ApiClient, jeton: string) {
  const res = await rechercher(client, { fullText: jeton, pageSize: 100 });
  return { ids: res.rows.map((r) => r.documentId), total: res.total };
}

/** Libellés présents dans l'export CSV de `client` pour ce jeton. */
async function exporteCsv(client: ApiClient, jeton: string): Promise<string> {
  const rep = await exporterBrut(client, { fullText: jeton, format: 'csv' });
  expect(rep.status()).toBe(200);
  return (await rep.body()).toString('utf8');
}

/** Premier fichier de la version courante (lu par l'administrateur). */
async function premierFichier(api: ApiClient, documentId: number): Promise<number> {
  const fiche = (await api.get(`/documents/${documentId}`)) as {
    currentVersion: { files: Array<{ fileId: number }> } | null;
  };
  const fichier = fiche.currentVersion?.files[0];
  if (!fichier) throw new Error(`Document ${documentId} sans fichier courant`);
  return fichier.fileId;
}

/** Les quatre canaux refusent `documentId` à `client`. */
async function attendreRefusSurTousLesCanaux(
  api: ApiClient,
  client: ApiClient,
  jeton: string,
  documentId: number,
  label: string,
): Promise<void> {
  const { ids } = await visibles(client, jeton);
  expect(ids, 'recherche').not.toContain(documentId);
  expect(await exporteCsv(client, jeton), 'export').not.toContain(label);
  expect((await client.raw.get(`/documents/${documentId}`)).status(), 'fiche').toBe(404);
  const fileId = await premierFichier(api, documentId);
  expect(
    (await client.raw.get(`/documents/${documentId}/files/${fileId}/content`)).status(),
    'binaire',
  ).toBe(404);
}

test.describe('Accès P3 — confidentialité', () => {
  test('ARC-20 un utilisateur non habilité ne voit pas un document confidentiel (recherche, total, export, fiche, binaire, écran)', async ({
    page,
    api,
    apiAs,
    loginAs,
    uniq,
  }) => {
    const jeton = uniq('ARC20');
    const niveau = await creerConfidentialite(api, uniq('ARC20 Secret'));
    const secret = await creerDocumentArchive(api, {
      label: `${jeton} secret`,
      confidentialiteId: niveau.confidentialiteId,
    });
    const ouvert = await creerDocumentArchive(api, { label: `${jeton} ouvert` });

    const agent = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc20'),
      menus: ['/search'],
    });
    await habiliter(api, agent.userId, null);
    const client = await apiAs(agent.username, agent.password);

    // Recherche : le document confidentiel n'est ni listé ni compté.
    const vu = await visibles(client, jeton);
    expect(vu.ids).toEqual([ouvert.documentId]);
    expect(vu.total).toBe(1);
    await attendreRefusSurTousLesCanaux(api, client, jeton, secret.documentId, secret.label);
    expect(await exporteCsv(client, jeton)).toContain(ouvert.label);

    // Contrôle : l'administrateur voit les deux (passe-droit FR-028).
    const admin = await visibles(api, jeton);
    expect(admin.ids.sort(croissant)).toEqual(
      [ouvert.documentId, secret.documentId].sort(croissant),
    );
    expect(admin.total).toBe(2);

    // Écran : même filtrage pour l'agent connecté.
    await loginAs(page, agent.username, agent.password);
    await ouvrirRecherche(page);
    await rechercherTexte(page, jeton);
    await expect(lignesResultat(page, jeton)).toHaveCount(1);
    await expect(lignesResultat(page, ouvert.label)).toHaveCount(1);
    await expect(page.getByText('1 document', { exact: true })).toBeVisible();
  });

  test('ARC-20 l’habilitation de rang suffisant ouvre le document, un rang inférieur non', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const jeton = uniq('ARC20r');
    // Créés l'un après l'autre : l'API attribue au second un rang strictement supérieur.
    const interne = await creerConfidentialite(api, uniq('ARC20 Interne'));
    const secret = await creerConfidentialite(api, uniq('ARC20 Secret'));
    expect(secret.rank).toBeGreaterThan(interne.rank);

    const docInterne = await creerDocumentArchive(api, {
      label: `${jeton} interne`,
      confidentialiteId: interne.confidentialiteId,
    });
    const docSecret = await creerDocumentArchive(api, {
      label: `${jeton} secret`,
      confidentialiteId: secret.confidentialiteId,
    });

    const agent = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc20r'),
      menus: ['/search'],
    });
    const client = await apiAs(agent.username, agent.password);

    await habiliter(api, agent.userId, interne.confidentialiteId);
    const bas = await visibles(client, jeton);
    expect(bas.ids).toEqual([docInterne.documentId]);
    expect(bas.total).toBe(1);
    expect((await client.raw.get(`/documents/${docInterne.documentId}`)).status()).toBe(200);
    await attendreRefusSurTousLesCanaux(api, client, jeton, docSecret.documentId, docSecret.label);

    // Habilitation relevée : la règle est lue en base à chaque requête, sans reconnexion.
    await habiliter(api, agent.userId, secret.confidentialiteId);
    const haut = await visibles(client, jeton);
    expect(haut.ids.sort(croissant)).toEqual(
      [docInterne.documentId, docSecret.documentId].sort(croissant),
    );
    expect(haut.total).toBe(2);
    expect((await client.raw.get(`/documents/${docSecret.documentId}`)).status()).toBe(200);
    expect(await exporteCsv(client, jeton)).toContain(docSecret.label);
  });
});

test.describe('Accès P3 — droits explicites (refus par défaut)', () => {
  test('ARC-21 un document restreint par un droit nominatif n’est visible que de son bénéficiaire', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const jeton = uniq('ARC21');
    const restreint = await creerDocumentArchive(api, { label: `${jeton} restreint` });
    const ouvert = await creerDocumentArchive(api, { label: `${jeton} ouvert` });

    const beneficiaire = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc21a'),
      menus: ['/search'],
    });
    const tiers = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc21b'),
      menus: ['/search'],
    });
    const compte = await compteGroupeDe(api, apiAs, beneficiaire);
    await accorderDroitDocument(api, restreint.documentId, compte, NIVEAU.consultation);

    const clientBeneficiaire = await apiAs(beneficiaire.username, beneficiaire.password);
    const clientTiers = await apiAs(tiers.username, tiers.password);

    const vuBeneficiaire = await visibles(clientBeneficiaire, jeton);
    expect(vuBeneficiaire.ids.sort(croissant)).toEqual(
      [ouvert.documentId, restreint.documentId].sort(croissant),
    );
    expect((await clientBeneficiaire.raw.get(`/documents/${restreint.documentId}`)).status()).toBe(
      200,
    );
    expect(await exporteCsv(clientBeneficiaire, jeton)).toContain(restreint.label);

    const vuTiers = await visibles(clientTiers, jeton);
    expect(vuTiers.ids).toEqual([ouvert.documentId]);
    expect(vuTiers.total).toBe(1);
    await attendreRefusSurTousLesCanaux(
      api,
      clientTiers,
      jeton,
      restreint.documentId,
      restreint.label,
    );
  });

  test('ARC-21 un droit sur le TYPE restreint tous les documents de ce type au rôle bénéficiaire', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const jeton = uniq('ARC21t');
    const documentTypeId = await creerTypeDocument(api, uniq('ARC21 Type restreint'));
    const duType = await creerDocumentArchive(api, { label: `${jeton} du type`, documentTypeId });

    const beneficiaire = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc21ta'),
      menus: ['/search'],
    });
    const tiers = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc21tb'),
      menus: ['/search'],
    });
    expect(beneficiaire.roleId, 'deux rôles distincts').not.toBe(tiers.roleId);
    await api.post('/referentials/document-type-permissions', {
      documentTypeId,
      permissionLevelId: NIVEAU.consultation,
      roleId: beneficiaire.roleId,
    });

    const clientBeneficiaire = await apiAs(beneficiaire.username, beneficiaire.password);
    expect((await visibles(clientBeneficiaire, jeton)).ids).toEqual([duType.documentId]);
    expect((await clientBeneficiaire.raw.get(`/documents/${duType.documentId}`)).status()).toBe(
      200,
    );

    const clientTiers = await apiAs(tiers.username, tiers.password);
    expect((await visibles(clientTiers, jeton)).total).toBe(0);
    await attendreRefusSurTousLesCanaux(api, clientTiers, jeton, duType.documentId, duType.label);
  });

  test('ARC-21 un droit nominatif lève l’exigence de confidentialité pour son seul bénéficiaire', async ({
    api,
    apiAs,
    uniq,
  }) => {
    const jeton = uniq('ARC21c');
    const niveau = await creerConfidentialite(api, uniq('ARC21 Secret'));
    const secret = await creerDocumentArchive(api, {
      label: `${jeton} secret`,
      confidentialiteId: niveau.confidentialiteId,
    });

    const beneficiaire = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc21ca'),
      menus: ['/search'],
    });
    const tiers = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc21cb'),
      menus: ['/search'],
    });
    await habiliter(api, beneficiaire.userId, null);
    await habiliter(api, tiers.userId, null);
    await accorderDroitDocument(
      api,
      secret.documentId,
      await compteGroupeDe(api, apiAs, beneficiaire),
    );

    const clientBeneficiaire = await apiAs(beneficiaire.username, beneficiaire.password);
    expect((await visibles(clientBeneficiaire, jeton)).ids).toEqual([secret.documentId]);
    expect((await clientBeneficiaire.raw.get(`/documents/${secret.documentId}`)).status()).toBe(
      200,
    );

    const clientTiers = await apiAs(tiers.username, tiers.password);
    await attendreRefusSurTousLesCanaux(api, clientTiers, jeton, secret.documentId, secret.label);
  });

  test('ARC-21 refus par défaut strict (FR-027) : un document sans aucun droit est invisible', async () => {
    test.fixme(
      true,
      'H41 : question produit à décider.',
    );
  });
});

test.describe('Accès P3 — refus par permission', () => {
  test('ARC-22 seul qui peut ouvrir la fiche d’un document en gère les droits et la confidentialité', async ({
    api,
    apiAs,
    uniq,
  }) => {
    // Règle : gère les droits et la confidentialité d'un document quiconque peut ouvrir sa fiche, et
    // seulement lui. Pour les autres, les routes de la fiche répondent 404, comme pour une pièce
    // inexistante.
    test.fixme(true, 'Attend la fusion des lots 3 et 5.');
    const jeton = uniq('ARC22');
    const niveau = await creerConfidentialite(api, uniq('ARC22 Secret'));
    const secret = await creerDocumentArchive(api, {
      label: `${jeton} secret`,
      confidentialiteId: niveau.confidentialiteId,
    });
    const restreint = await creerDocumentArchive(api, { label: `${jeton} restreint` });

    const beneficiaire = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc22a'),
      menus: ['/search'],
    });
    const nonHabilite = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc22b'),
      menus: ['/search'],
    });
    await habiliter(api, nonHabilite.userId, null);
    await accorderDroitDocument(
      api,
      restreint.documentId,
      await compteGroupeDe(api, apiAs, beneficiaire),
    );
    const compteNonHabilite = await compteGroupeDe(api, apiAs, nonHabilite);
    const droits = (await api.get(`/documents/${restreint.documentId}/permissions`)) as Array<{
      documentPermissionId: number;
    }>;
    const droitBeneficiaire = droits[0]?.documentPermissionId;
    expect(droitBeneficiaire, 'droit du bénéficiaire').toBeDefined();

    const client = await apiAs(nonHabilite.username, nonHabilite.password);
    await attendreRefusSurTousLesCanaux(api, client, jeton, secret.documentId, secret.label);
    await attendreRefusSurTousLesCanaux(api, client, jeton, restreint.documentId, restreint.label);

    // Sans le droit d'ouvrir la pièce, chaque opération de la fiche répond 404. Jouées l'une après
    // l'autre ; `expect.soft` : toutes sont rapportées.
    const operations: Array<[string, () => Promise<{ status(): number }>]> = [
      [
        'POST /documents/:id/permissions (droit nominatif)',
        () =>
          client.raw.post(`/documents/${restreint.documentId}/permissions`, {
            userGroupId: compteNonHabilite,
            permissionLevelId: NIVEAU.archivistique,
          }),
      ],
      [
        'PUT /documents/:id/confidentialite (retrait du niveau)',
        () =>
          client.raw.put(`/documents/${secret.documentId}/confidentialite`, {
            confidentialiteId: null,
          }),
      ],
      [
        'DELETE /documents/:id/permissions/:pid (retrait d’un droit)',
        () => client.raw.del(`/documents/${restreint.documentId}/permissions/${droitBeneficiaire}`),
      ],
      [
        'GET /documents/:id/permissions (liste des bénéficiaires)',
        () => client.raw.get(`/documents/${restreint.documentId}/permissions`),
      ],
      [
        'GET /documents/:id/confidentialite (liste des habilités)',
        () => client.raw.get(`/documents/${secret.documentId}/confidentialite`),
      ],
    ];
    for (const [route, appel] of operations) {
      const statut = (await appel()).status();
      expect.soft(statut, `${route} → HTTP ${statut}`).toBe(404);
    }

    // Les deux pièces restent hors de sa portée.
    await attendreRefusSurTousLesCanaux(api, client, jeton, secret.documentId, secret.label);
    await attendreRefusSurTousLesCanaux(api, client, jeton, restreint.documentId, restreint.label);
    const fiche = (await api.get(`/documents/${secret.documentId}`)) as {
      confidentialiteId: number | null;
    };
    expect(fiche.confidentialiteId).toBe(niveau.confidentialiteId);
  });

  test('ARC-22 le référentiel refuse (403) la pose d’un droit à un compte non habilité', async ({
    api,
    apiAs,
    uniq,
  }) => {
    test.fixme(true, 'Attend la fusion des lots 3 et 5.');
    const jeton = uniq('ARC22R');
    const niveau = await creerConfidentialite(api, uniq('ARC22R Secret'));
    const secret = await creerDocumentArchive(api, {
      label: `${jeton} secret`,
      confidentialiteId: niveau.confidentialiteId,
    });
    const nonHabilite = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc22r'),
      menus: ['/search'],
    });
    await habiliter(api, nonHabilite.userId, null);
    const compteNonHabilite = await compteGroupeDe(api, apiAs, nonHabilite);
    const client = await apiAs(nonHabilite.username, nonHabilite.password);
    const r = await client.raw.post('/referentials/document-permissions', {
      documentId: secret.documentId,
      userGroupId: compteNonHabilite,
      permissionLevelId: NIVEAU.archivistique,
    });
    expect(r.status()).toBe(403);
    await attendreRefusSurTousLesCanaux(api, client, jeton, secret.documentId, secret.label);
  });

  test('ARC-22 sans le menu « Recherche », l’entrée n’apparaît pas dans la navigation', async ({
    page,
    api,
    loginAs,
    uniq,
  }) => {
    // Sous 1300 px le panneau des écrans démarre replié : on le déplie pour lire la navigation.
    await page.addInitScript(() => window.localStorage.setItem('da-sider-collapsed', '0'));
    // Contrôle positif : l'administrateur, sur /search, voit l'entrée dans la section ouverte.
    await ouvrirRecherche(page);
    await expect(page.getByRole('menuitem', { name: 'Recherche', exact: true })).toBeVisible();

    // L'utilisateur n'a que « Acquisition par lot », dans la même section « Docu-Archives ».
    const agent = await creerUtilisateurAvecMenus(api, {
      prefix: uniq('arc22m'),
      menus: ['/acquisition'],
    });
    await loginAs(page, agent.username, agent.password);
    await attendreEcranRefuse(page, '/search');
    await expect(
      page.getByRole('menuitem', { name: 'Acquisition par lot', exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Recherche', exact: true })).toHaveCount(0);
  });

  test('ARC-64 menus ouvrant la recherche et l’export', async () => {
    test.fixme(
      true,
      'H42 : question produit à décider.',
    );
  });
});
