/**
 * Acquisition par lot : écran `/acquisition`, routes `/batches`, traitement par le worker BullMQ
 * (découpage QR, fusion, échec, retraitement). Spécification : spec.md FR-008 à FR-020.
 *
 * L'écran n'expose plus que le mode « sans intercalaire » (tous les PDF fusionnés en un document) ;
 * le découpage par QR se pilote par l'API (`useIntercalaires: true`) — c'est ainsi qu'il est testé
 * ici. Le parcours ARC-01 (parcours-complet.spec.ts) le fait traverser à l'écran réel.
 */
import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Request } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { attendreEcranRefuse } from './_helpers/archives-data';
import { creerUtilisateurAvecMenus } from './_helpers/utilisateurs';
import {
  fabriquerLot,
  feuilleCibleInconnue,
  fichierPdf,
  fichierPdfIllisible,
  fichierTexte,
  genererIntercalaires,
  nomDeFichier,
  pdfDeContenu,
} from './_helpers/lot-pdf';
import {
  DELAI_WORKER,
  STATUT_LOT,
  acquerirParApi,
  activerModeIntercalaires,
  attendreFinDuTraitement,
  choisirOption,
  creerDossier,
  creerLocalisation,
  creerLot,
  creerPlan,
  creerTypeDocument,
  creerTypeParametre,
  deposerFichiers,
  documentsDuLot,
  fenetreIndexation,
  lancerAcquisitionParEcran,
  libelleDocument,
  motUnique,
  rechercher,
  selectParInvite,
  statutDuLot,
  tenantCourant,
  validerDepuisIndexation,
  validerDocuments,
  type DocumentDuLot,
} from './_helpers/lots';

// Pile E2E partagée avec quatre autres piles sur la même machine : les 60 s par défaut ne suffisent
// pas aux parcours qui préparent beaucoup de données par l'API. Aucune assertion n'est relâchée.
test.describe.configure({ timeout: 180_000 });

const resume = (d: DocumentDuLot) => ({
  label: d.label,
  type: d.documentTypeId,
  dossier: d.dossierId,
  plan: d.planId,
  pages: d.file?.pageCount ?? null,
});

test.describe('Acquisition par lot — écran', () => {
  test('ARC-06 acquiert 11 PDF par l’écran, envoyés par paquets, fusionnés puis validés', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 60_000);
    const u = uniq('ARC-06');
    const { type, dossier, plan } = await creerTypeParametre(api, u);
    const bases = Array.from({ length: 11 }, (_, i) => `${u}-${String(i + 1).padStart(2, '0')}`);
    const fichiers = await Promise.all(
      bases.map(async (b, i) =>
        fichierPdf(b, await pdfDeContenu([`Piece numero ${i + 1} du lot, page unique.`])),
      ),
    );

    // L'écran envoie par paquets de 10 : seul le dernier envoi déclenche le traitement.
    const envois: string[] = [];
    const surRequete = (r: Request) => {
      const url = new URL(r.url());
      if (r.method() === 'POST' && /\/api\/batches\/\d+\/files$/.test(url.pathname)) {
        envois.push(url.searchParams.get('finalize') ?? '');
      }
    };
    page.on('request', surRequete);

    const creation = await lancerAcquisitionParEcran(page, type.label, fichiers);
    expect(creation.status()).toBe(201);
    // Destination préremplie par le paramétrage du type ; mode normal (seul mode de l'écran).
    expect(creation.request().postDataJSON()).toMatchObject({
      documentTypeId: type.id,
      dossierId: dossier.id,
      planId: plan.id,
      useIntercalaires: false,
    });
    const { batchId } = (await creation.json()) as { batchId: number };
    await expect(page.getByText(`Lot #${batchId}`, { exact: true })).toBeVisible();

    // Fin du traitement : la fenêtre d'indexation s'ouvre seule, sur l'unique document fusionné.
    const fenetre = fenetreIndexation(page, batchId);
    await expect(fenetre).toBeVisible({ timeout: DELAI_WORKER });
    await expect(fenetre.getByText('Indexation du document')).toBeVisible();
    await expect(fenetre.getByText(type.label, { exact: true })).toBeVisible();
    await expect(fenetre.getByText(plan.label, { exact: true })).toBeVisible();
    await expect(fenetre.getByText(dossier.label, { exact: true })).toBeVisible();
    page.off('request', surRequete);
    expect(envois).toEqual(['false', 'true']);

    await validerDepuisIndexation(page, 1);

    expect(await statutDuLot(api, batchId)).toMatchObject({
      status: STATUT_LOT.traite,
      fileCount: 11,
      processedFiles: 11,
      documentCount: 1,
      useIntercalaires: false,
    });
    const docs = await documentsDuLot(api, batchId);
    expect(docs.map(resume)).toEqual([
      {
        // Libellé repris du premier fichier (préfixe de tri retiré), 11 pages dans l'ordre.
        label: nomDeFichier(bases[0]!, ''),
        type: type.id,
        dossier: dossier.id,
        plan: plan.id,
        pages: 11,
      },
    ]);
    expect(docs[0]!.isArchived).toBe(true);
  });

  test('ARC-10 signale à l’écran l’échec d’un lot dont le seul PDF est illisible', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 60_000);
    const u = uniq('ARC-10');
    const { type } = await creerTypeParametre(api, u);

    // Fichier nommé et typé PDF, mais sans contenu PDF : l'écran l'accepte, le worker non.
    const reponse = await lancerAcquisitionParEcran(page, type.label, [
      fichierPdfIllisible(`${u}-faux`),
    ]);
    expect(reponse.status()).toBe(201);
    const { batchId } = (await reponse.json()) as { batchId: number };

    // Aucune page lisible : le lot est en échec, aucun document n'est créé.
    await expect(
      page.getByRole('alert').filter({ hasText: 'Le traitement du lot a échoué.' }),
    ).toBeVisible({ timeout: DELAI_WORKER });
    await expect(page.getByRole('button', { name: 'Relancer le traitement' })).toBeVisible();
    await expect(fenetreIndexation(page, batchId)).toHaveCount(0);
    expect((await statutDuLot(api, batchId)).status).toBe(STATUT_LOT.echec);
    expect(await documentsDuLot(api, batchId)).toEqual([]);

    // « Nouveau lot » remet l'écran à la première étape, type à choisir de nouveau.
    await page.getByRole('button', { name: 'Nouveau lot' }).click();
    await expect(
      page.getByRole('heading', { name: 'Quels documents allez-vous numériser ?' }),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
  });

  test('ARC-10 écarte un fichier non PDF dès l’ajout à l’écran', async ({ page, api, uniq }) => {
    const u = uniq('ARC-10-txt');
    const { type } = await creerTypeParametre(api, u);
    await page.goto('/acquisition');
    await expect(page.getByRole('heading', { name: 'Acquisition par lot' })).toBeVisible();
    await choisirOption(
      page,
      selectParInvite(page, 'Sélectionnez le type de document du lot'),
      type.label,
    );
    const continuer = page.getByRole('button', { name: 'Continuer' });
    await expect(continuer).toBeEnabled();
    await continuer.click();

    const creations: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/api\/batches$/.test(new URL(r.url()).pathname)) {
        creations.push(r.url());
      }
    });
    await page.locator('input[type="file"]').setInputFiles([fichierTexte(`${u}-note`)]);
    await expect(page.getByText('Seuls les fichiers PDF sont acceptés.')).toBeVisible();
    await expect(page.getByText(/fichiers? sélectionnés? · /)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Lancer le traitement' })).toBeDisabled();
    expect(creations).toEqual([]);
  });

  test('ARC-12 refuse l’acquisition à un compte sans le menu Acquisition par lot', async ({
    page,
    api,
    apiAs,
    loginAs,
    uniq,
  }) => {
    const u = uniq('ARC-12');
    const sans = await creerUtilisateurAvecMenus(api, { prefix: `${u}-sans`, menus: ['/search'] });
    const avec = await creerUtilisateurAvecMenus(api, {
      prefix: `${u}-avec`,
      menus: ['/acquisition'],
    });
    const lotAdmin = await creerLot(api, {});

    // API : chaque route du lot est refusée sans le menu.
    const clientSans = await apiAs(sans.username, sans.password);
    expect((await clientSans.raw.post('/batches', {})).status()).toBe(403);
    expect((await clientSans.raw.get(`/batches/${lotAdmin.batchId}`)).status()).toBe(403);
    expect((await clientSans.raw.get(`/batches/${lotAdmin.batchId}/documents`)).status()).toBe(403);
    expect((await clientSans.raw.post(`/batches/${lotAdmin.batchId}/reprocess`, {})).status()).toBe(
      403,
    );
    expect((await clientSans.raw.post(`/batches/${lotAdmin.batchId}/files`, {})).status()).toBe(
      403,
    );

    // Contrôle positif : le menu suffit, sans être administrateur.
    const clientAvec = await apiAs(avec.username, avec.password);
    const cree = await clientAvec.raw.post('/batches', {});
    expect(cree.status()).toBe(201);
    const { batchId } = (await cree.json()) as { batchId: number };
    expect((await clientAvec.raw.get(`/batches/${batchId}`)).status()).toBe(200);

    // Écran : sans le menu, pas de formulaire de lancement.
    await loginAs(page, sans.username, sans.password);
    await attendreEcranRefuse(page, '/acquisition');
    await expect(page.getByRole('button', { name: 'Lancer le traitement' })).toHaveCount(0);
  });
});

test.describe('Acquisition par lot — découpage QR par le worker', () => {
  test('ARC-07 découpe un lot selon ses intercalaires TYPE, BLANK, DOSSIER, PLAN et LOCALISATION', async ({
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 60_000);
    const u = uniq('ARC-07');
    const typeA = await creerTypeDocument(api, `${u} type A`);
    const typeB = await creerTypeDocument(api, `${u} type B`);
    const dossierLot = await creerDossier(api, `${u} dossier du lot`);
    const dossierQr = await creerDossier(api, `${u} dossier QR`);
    const planQr = await creerPlan(api, `${u} plan QR`);
    const lieu = await creerLocalisation(api, `${u} localisation`, `${u}-L`);
    const mots = {
      avant: motUnique(`${u}-avant`),
      un: motUnique(`${u}-un`),
      deux: motUnique(`${u}-deux`),
      trois: motUnique(`${u}-trois`),
    };

    const types = await genererIntercalaires(api, 'TYPE_DOCUMENT', [typeA.id, typeB.id]);
    const vierge = await genererIntercalaires(api, 'BLANK');
    const dossierF = await genererIntercalaires(api, 'DOSSIER', [dossierQr.id]);
    const planF = await genererIntercalaires(api, 'PLAN', [planQr.id]);
    const lieuF = await genererIntercalaires(api, 'LOCALISATION', [lieu.id]);
    const lot = await fabriquerLot([
      { contenu: `Page lue avant tout intercalaire, ${mots.avant}.` },
      { feuille: types, page: 0 },
      { contenu: `Premier document type A, page une, ${mots.un}.` },
      { contenu: 'Premier document type A, page deux, suite.' },
      { feuille: vierge },
      { contenu: `Document suivant le separateur vierge, ${mots.deux}.` },
      { feuille: dossierF },
      { feuille: planF },
      { feuille: lieuF },
      { feuille: types, page: 1 },
      { contenu: `Document du type B dans le dossier QR, ${mots.trois}.` },
    ]);

    const {
      lot: cree,
      statut,
      documents,
    } = await acquerirParApi(api, { dossierId: dossierLot.id, useIntercalaires: true }, [
      fichierPdf(`${u}-liasse`, lot),
    ]);
    const id = cree.batchId;
    expect(statut).toMatchObject({
      status: STATUT_LOT.traite,
      fileCount: 1,
      processedFiles: 1,
      documentCount: 4,
      useIntercalaires: true,
      // Les QR émis par l'application sont relus dans la même organisation : aucun rejet.
      qrIncidentCount: 0,
      qrReport: { version: 1, rejectedQr: [] },
    });
    expect(documents.map(resume)).toEqual([
      // Edge case « pages avant le premier intercalaire » + FR-015 : document distinct, sans type.
      {
        label: libelleDocument(id, 1, true),
        type: null,
        dossier: dossierLot.id,
        plan: null,
        pages: 1,
      },
      // FR-013 : le type s'applique ; les feuilles d'intercalaires ne sont pas des pages du document.
      {
        label: libelleDocument(id, 2),
        type: typeA.id,
        dossier: dossierLot.id,
        plan: null,
        pages: 2,
      },
      // FR-014 : le séparateur vierge clôt le document sans changer d'attribut (type conservé).
      {
        label: libelleDocument(id, 3),
        type: typeA.id,
        dossier: dossierLot.id,
        plan: null,
        pages: 1,
      },
      // FR-016 : le dossier encodé prévaut sur celui du lot ; plan et type suivent leurs feuilles.
      {
        label: libelleDocument(id, 4),
        type: typeB.id,
        dossier: dossierQr.id,
        plan: planQr.id,
        pages: 1,
      },
    ]);
    // FR-018 : en attente de validation qualité.
    expect(documents.every((d) => !d.isArchived)).toBe(true);

    // Le texte de chaque page de contenu est rattaché au bon document (couche texte, sans OCR) :
    // la recherche plein texte, une fois les documents validés, le retrouve exactement.
    await validerDocuments(
      api,
      documents.map((d) => d.documentId),
    );
    const attendu: Array<[string, number]> = [
      [mots.avant, 0],
      [mots.un, 1],
      [mots.deux, 2],
      [mots.trois, 3],
    ];
    for (const [mot, rang] of attendu) {
      const res = await rechercher(api, { fullText: mot });
      expect(
        res.rows.map((r) => r.documentId),
        mot,
      ).toEqual([documents[rang]!.documentId]);
    }
    const dernier = await rechercher(api, { fullText: mots.trois });
    expect(dernier.rows[0]).toMatchObject({
      documentType: typeB.label,
      dossier: dossierQr.label,
      plan: planQr.label,
      location: lieu.label,
    });
  });

  test('ARC-08 retraite un lot sans créer de doublon', async ({ api, uniq }) => {
    test.setTimeout(2 * DELAI_WORKER + 30_000);
    const u = uniq('ARC-08');
    const type = await creerTypeDocument(api, `${u} type`);
    const dossier = await creerDossier(api, `${u} dossier`);
    const types = await genererIntercalaires(api, 'TYPE_DOCUMENT', [type.id]);
    const vierge = await genererIntercalaires(api, 'BLANK');
    const lot = await fabriquerLot([
      { feuille: types },
      { contenu: 'Premier document a retraiter, page une.' },
      { feuille: vierge },
      { contenu: 'Second document a retraiter, page une.' },
    ]);
    const { lot: cree, documents: avant } = await acquerirParApi(
      api,
      { dossierId: dossier.id, useIntercalaires: true },
      [fichierPdf(`${u}-liasse`, lot)],
    );
    expect(avant).toHaveLength(2);
    const anciens = new Set(avant.map((d) => d.documentId));

    expect(await api.post(`/batches/${cree.batchId}/reprocess`, {})).toEqual({
      batchId: cree.batchId,
      requeued: true,
    });

    // Le retraitement supprime puis recrée : on attend des documents NEUFS, lot terminé.
    await expect
      .poll(
        async () => {
          const [s, docs] = await Promise.all([
            statutDuLot(api, cree.batchId),
            documentsDuLot(api, cree.batchId),
          ]);
          return (
            s.status === STATUT_LOT.traite &&
            docs.length > 0 &&
            docs.every((d) => !anciens.has(d.documentId))
          );
        },
        { message: 'documents recréés par le retraitement', timeout: DELAI_WORKER },
      )
      .toBe(true);

    const apres = await documentsDuLot(api, cree.batchId);
    // FR-020 : même résultat, aucun doublon.
    expect(apres.map(resume)).toEqual(avant.map(resume));
    expect((await statutDuLot(api, cree.batchId)).documentCount).toBe(2);
  });

  test('ARC-08 retraitement d’un lot dont les documents sont déjà validés (archivés)', async () => {
    test.fixme(
      true,
      'H40 : question produit à décider.',
    );
  });

  test('ARC-09 range un lot sans aucun QR en un seul document « sans type »', async ({
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 30_000);
    const u = uniq('ARC-09');
    const dossier = await creerDossier(api, `${u} dossier`);
    const pdf = await pdfDeContenu([
      'Premiere page sans intercalaire du lot.',
      'Deuxieme page sans intercalaire du lot.',
      'Troisieme page sans intercalaire du lot.',
    ]);
    const { lot, statut, documents } = await acquerirParApi(
      api,
      { dossierId: dossier.id, useIntercalaires: true },
      [fichierPdf(`${u}-sans-qr`, pdf)],
    );
    expect(statut).toMatchObject({ status: STATUT_LOT.traite, documentCount: 1 });
    expect(documents.map(resume)).toEqual([
      {
        label: libelleDocument(lot.batchId, 1, true),
        type: null,
        dossier: dossier.id,
        plan: null,
        pages: 3,
      },
    ]);
  });

  test('ARC-09 applique le type du lot en repli quand aucun intercalaire ne le donne', async ({
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 30_000);
    const u = uniq('ARC-09-type');
    const dossier = await creerDossier(api, `${u} dossier`);
    const type = await creerTypeDocument(api, `${u} type`);
    const pdf = await pdfDeContenu(['Page unique sans intercalaire, type de repli.']);
    const { lot, documents } = await acquerirParApi(
      api,
      { dossierId: dossier.id, documentTypeId: type.id, useIntercalaires: true },
      [fichierPdf(`${u}-sans-qr`, pdf)],
    );
    expect(documents.map(resume)).toEqual([
      {
        label: libelleDocument(lot.batchId, 1),
        type: type.id,
        dossier: dossier.id,
        plan: null,
        pages: 1,
      },
    ]);
  });

  test('ARC-10 fait échouer le lot dont aucun fichier n’est un PDF lisible', async ({
    api,
    uniq,
  }) => {
    test.setTimeout(3 * DELAI_WORKER);
    const u = uniq('ARC-10-api');
    const dossier = await creerDossier(api, `${u} dossier`);

    // Fichier texte : déposé, mais aucun PDF à traiter → échec, rien de créé.
    for (const useIntercalaires of [true, false]) {
      const lot = await creerLot(api, { dossierId: dossier.id, useIntercalaires });
      await deposerFichiers(api, lot.batchId, [fichierTexte(`${u}-note`)]);
      expect(
        (await attendreFinDuTraitement(api, lot.batchId)).status,
        `texte, QR=${useIntercalaires}`,
      ).toBe(STATUT_LOT.echec);
      expect(await documentsDuLot(api, lot.batchId)).toEqual([]);
    }

    // PDF illisible en mode QR : le chargement échoue → échec.
    const lotQr = await creerLot(api, { dossierId: dossier.id, useIntercalaires: true });
    await deposerFichiers(api, lotQr.batchId, [fichierPdfIllisible(`${u}-faux`)]);
    expect((await attendreFinDuTraitement(api, lotQr.batchId)).status).toBe(STATUT_LOT.echec);
    expect(await documentsDuLot(api, lotQr.batchId)).toEqual([]);
  });

  test('ARC-10 lot normal mêlant PDF lisibles et un PDF illisible', async () => {
    test.fixme(
      true,
      'H39 : question produit à décider.',
    );
  });
});

test.describe('Acquisition par lot — saisies invalides', () => {
  test('ARC-11 refuse les créations et dépôts de lot invalides', async ({ api, uniq }) => {
    const u = uniq('ARC-11');
    const dossier = await creerDossier(api, `${u} dossier`);
    const inconnu = 2_000_000_000;

    const deuxDossiers = await api.raw.post('/batches', {
      dossierId: dossier.id,
      newDossier: { label: `${u} autre` },
    });
    expect(deuxDossiers.status()).toBe(400);

    const dossierInconnu = await api.raw.post('/batches', { dossierId: inconnu });
    expect(dossierInconnu.status()).toBe(400);
    expect(await dossierInconnu.text()).toContain('Dossier cible introuvable');

    const typeInconnu = await api.raw.post('/batches', { documentTypeId: inconnu });
    expect(typeInconnu.status()).toBe(400);
    expect(await typeInconnu.text()).toContain('Type de document introuvable');

    const planInconnu = await api.raw.post('/batches', { planId: inconnu });
    expect(planInconnu.status()).toBe(400);
    expect(await planInconnu.text()).toContain('Plan de classement introuvable');

    // FR-009 : anti-doublon sur le libellé d'un nouveau dossier actif.
    const nouveau = { newDossier: { label: `${u} nouveau dossier` } };
    expect((await api.raw.post('/batches', nouveau)).status()).toBe(201);
    const doublon = await api.raw.post('/batches', nouveau);
    expect(doublon.status()).toBe(409);
    expect(await doublon.text()).toContain('Un dossier actif porte déjà ce libellé');

    const lot = await creerLot(api, { dossierId: dossier.id });
    const sansFichier = await api.raw.post(`/batches/${lot.batchId}/files`, {});
    expect(sansFichier.status()).toBe(400);
    expect(await sansFichier.text()).toContain('Aucun fichier reçu');
    // Un dépôt refusé ne met rien en file : le lot reste ouvert, sans traitement.
    expect(await statutDuLot(api, lot.batchId)).toMatchObject({
      status: STATUT_LOT.enCours,
      fileCount: 0,
    });

    expect((await api.raw.get(`/batches/${inconnu}`)).status()).toBe(404);
    expect((await api.raw.get(`/batches/${inconnu}/documents`)).status()).toBe(404);
    expect((await api.raw.post(`/batches/${inconnu}/reprocess`, {})).status()).toBe(404);
    expect((await api.raw.post(`/batches/${inconnu}/files`, {})).status()).toBe(404);
  });
});

test.describe('Acquisition par lot — rapport QR, relance et clavier', () => {
  test('ARC-60 consigne au rapport du lot un QR dont la cible est introuvable', async ({
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 30_000);
    const u = uniq('ARC-60');
    const dossier = await creerDossier(api, `${u} dossier`);
    const inconnu = 2_000_000_000;
    const lot = await fabriquerLot([
      { feuille: await feuilleCibleInconnue(inconnu, 'Feuille dont le dossier est introuvable.') },
      { contenu: 'Page de contenu qui suit la feuille rejetee.' },
    ]);

    const { statut, documents } = await acquerirParApi(
      api,
      { dossierId: dossier.id, useIntercalaires: true },
      [fichierPdf(`${u}-liasse`, lot)],
    );

    // La feuille rejetée est traitée comme une page sans QR : elle reste dans le document.
    expect(statut).toMatchObject({
      status: STATUT_LOT.traite,
      documentCount: 1,
      qrIncidentCount: 1,
    });
    expect(statut.qrReport.rejectedQr).toEqual([
      {
        file: 1,
        page: 1,
        targetKind: 'DOSSIER',
        reason: 'target_not_found',
        recordedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      },
    ]);
    // Le rapport ne conserve pas l'identifiant lu dans le QR.
    expect(JSON.stringify(statut.qrReport)).not.toContain(String(inconnu));
    expect(documents.map(resume)).toMatchObject([{ dossier: dossier.id, pages: 2 }]);
  });

  test('ARC-60 un intercalaire émis par un autre espace est rejeté : rien n’est rattaché, l’écran le dit', async ({
    page,
    api,
    secondApi,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 90_000);
    const u = uniq('ARC-60-espace');
    const { type, dossier, plan } = await creerTypeParametre(api, u);
    const autreType = await creerTypeDocument(secondApi, `${u} type d’un autre espace`);
    const autreDossier = await creerDossier(secondApi, `${u} dossier d’un autre espace`);
    const liasse = await fabriquerLot([
      { feuille: await genererIntercalaires(secondApi, 'TYPE_DOCUMENT', [autreType.id]) },
      { feuille: await genererIntercalaires(secondApi, 'DOSSIER', [autreDossier.id]) },
      { contenu: 'Page de contenu precedee de feuilles etrangeres.' },
    ]);

    await activerModeIntercalaires(page);
    const creation = await lancerAcquisitionParEcran(page, type.label, [
      fichierPdf(`${u}-liasse`, liasse),
    ]);
    const { batchId } = (await creation.json()) as { batchId: number };
    const fenetre = fenetreIndexation(page, batchId);
    await expect(fenetre).toBeVisible({ timeout: DELAI_WORKER });

    // Visible dans la fenêtre d'indexation, puis sur la carte du lot.
    const ignores = '2 intercalaires QR ignorés';
    const dansLaFenetre = fenetre.getByRole('alert').filter({ hasText: ignores });
    await expect(dansLaFenetre).toContainText('Fichier 1, page 1');
    await expect(dansLaFenetre).toContainText('Fichier 1, page 2');
    await fenetre.getByRole('button', { name: 'Close' }).click();
    await expect(fenetre).toBeHidden();
    const surLaCarte = page.getByRole('alert').filter({ hasText: ignores });
    await expect(surLaCarte).toBeVisible();
    await expect(surLaCarte).toContainText('Fichier 1, page 2');

    const statut = await statutDuLot(api, batchId);
    expect(statut).toMatchObject({ status: STATUT_LOT.traite, documentCount: 1 });
    expect(statut.qrIncidentCount).toBe(2);
    expect(statut.qrReport.rejectedQr.map((r) => r.reason)).toEqual([
      'target_not_found',
      'target_not_found',
    ]);
    // Les feuilles rejetées restent de simples pages ; le classement est celui du lot.
    expect((await documentsDuLot(api, batchId)).map(resume)).toMatchObject([
      { type: type.id, dossier: dossier.id, plan: plan.id, pages: 3 },
    ]);
    // Rien n'est apparu dans l'autre espace.
    expect((await secondApi.raw.get(`/batches/${batchId}`)).status()).toBe(404);
  });

  test('ARC-61 relance depuis l’écran un lot en échec, sans créer de nouveau lot', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(2 * DELAI_WORKER + 60_000);
    const u = uniq('ARC-61');
    const { type } = await creerTypeParametre(api, u);
    const creation = await lancerAcquisitionParEcran(page, type.label, [
      fichierPdfIllisible(`${u}-faux`),
    ]);
    expect(creation.status()).toBe(201);
    const { batchId } = (await creation.json()) as { batchId: number };
    const relancer = page.getByRole('button', { name: 'Relancer le traitement' });
    await expect(relancer).toBeVisible({ timeout: DELAI_WORKER });

    // La cause de l'échec est levée en remplaçant le dépôt du lot dans le coffre de la pile de test.
    const coffre = process.env.E2E_ARCHIVES_PATH;
    if (!coffre) throw new Error('E2E_ARCHIVES_PATH absent : coffre de la pile de test inconnu');
    const depot = join(coffre, String(await tenantCourant(api)), '_incoming', String(batchId));
    const fichiers = await readdir(depot);
    expect(fichiers).toHaveLength(1);
    await writeFile(
      join(depot, fichiers[0]!),
      await pdfDeContenu(['Page lisible apres remplacement du fichier.']),
    );

    const creations: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/api\/batches$/.test(new URL(r.url()).pathname)) {
        creations.push(r.url());
      }
    });
    const relance = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        new URL(r.url()).pathname.endsWith(`/api/batches/${batchId}/reprocess`),
    );
    await relancer.click();
    expect(await (await relance).json()).toEqual({ batchId, requeued: true });

    await expect(fenetreIndexation(page, batchId)).toBeVisible({ timeout: DELAI_WORKER });
    expect(creations).toEqual([]);
    expect(await statutDuLot(api, batchId)).toMatchObject({
      status: STATUT_LOT.traite,
      documentCount: 1,
    });
    expect(await documentsDuLot(api, batchId)).toHaveLength(1);
  });

  test('ARC-63 indexe au clavier : flèches entre documents, saisie préservée, Entrée enregistre', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(DELAI_WORKER + 90_000);
    const u = uniq('ARC-63');
    const { type } = await creerTypeParametre(api, u);
    const champ = `${u} reference`;
    // 1 = texte court (MetaDataType de @archivage/types).
    await api.post('/archives/settings/metadatas', {
      metaDatas: [{ label: champ, dataType: 1 }],
    });
    const metas = (await api.get('/archives/settings/metadatas')) as Array<{
      metaDataId: number;
      label: string;
    }>;
    const metaDataId = metas.find((m) => m.label === champ)?.metaDataId;
    if (metaDataId === undefined) throw new Error(`Métadonnée « ${champ} » introuvable`);
    await api.post('/archives/settings/metadata-document-types', {
      documentTypeIds: [type.id],
      metaDataIds: [metaDataId],
    });

    const vierge = await genererIntercalaires(api, 'BLANK');
    const liasse = await fabriquerLot([
      { contenu: 'Premier document a indexer au clavier.' },
      { feuille: vierge },
      { contenu: 'Deuxieme document a indexer au clavier.' },
      { feuille: vierge },
      { contenu: 'Troisieme document a indexer au clavier.' },
    ]);
    await activerModeIntercalaires(page);
    const creation = await lancerAcquisitionParEcran(page, type.label, [
      fichierPdf(`${u}-liasse`, liasse),
    ]);
    const { batchId } = (await creation.json()) as { batchId: number };
    const fenetre = fenetreIndexation(page, batchId);
    await expect(fenetre).toBeVisible({ timeout: DELAI_WORKER });
    const position = (n: number) => fenetre.getByText(`Document ${n} sur 3`, { exact: true });

    await expect(position(1)).toBeVisible();
    await page.keyboard.press('ArrowLeft'); // déjà au premier : on y reste
    await expect(position(1)).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(position(2)).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(position(3)).toBeVisible();
    await page.keyboard.press('ArrowRight'); // déjà au dernier
    await expect(position(3)).toBeVisible();
    await page.keyboard.press('ArrowUp');
    await expect(position(2)).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(position(1)).toBeVisible();

    // Dans un champ de saisie, les flèches gardent leur sens : on ne change pas de document.
    const saisie = fenetre
      .locator('.ant-card')
      .filter({ hasText: 'Champs du document 1/3' })
      .getByRole('textbox', { name: champ });
    await saisie.fill('REF-42');
    await saisie.press('ArrowLeft');
    await saisie.press('ArrowDown');
    await expect(position(1)).toBeVisible();
    await expect(saisie).toHaveValue('REF-42');

    // Entrée enregistre quand le focus est revenu au fond de la fenêtre.
    await saisie.evaluate((el) => (el as HTMLElement).blur());
    const documents = await documentsDuLot(api, batchId);
    const premier = documents[0]!;
    const enregistrement = page.waitForResponse(
      (r) =>
        r.request().method() === 'PATCH' &&
        new URL(r.url()).pathname.endsWith(`/api/documents/${premier.documentId}/indexation`),
    );
    await page.keyboard.press('Enter');
    const reponse = await enregistrement;
    expect(reponse.status()).toBe(200);
    expect(reponse.request().postDataJSON()).toEqual({
      metadataValues: [{ metaDataId, value: 'REF-42', metaDataListItemId: null }],
    });
    await expect(page.getByText('Indexation enregistrée.')).toBeVisible();
    // Enregistrer ne valide pas.
    expect((await documentsDuLot(api, batchId)).every((d) => !d.isArchived)).toBe(true);
  });
});

test.describe('Acquisition par lot — cas difficiles', () => {
  test('ARC-97 découpe un lot volumineux de 84 pages réparties sur quatre fichiers', async ({
    api,
    uniq,
  }) => {
    test.setTimeout(6 * DELAI_WORKER);
    const u = uniq('ARC-97');
    const dossier = await creerDossier(api, `${u} dossier`);
    const vierge = await genererIntercalaires(api, 'BLANK');
    // Quatre fichiers de 20 pages de contenu, un séparateur au milieu et en fin de chacun sauf le
    // dernier : 7 séparateurs, 8 documents de 10 pages.
    const fichiers = [];
    for (let f = 1; f <= 4; f += 1) {
      const pages = (depuis: number) =>
        Array.from({ length: 10 }, (_, i) => ({
          contenu: `Lot volumineux, fichier ${f}, page ${depuis + i}.`,
        }));
      fichiers.push(
        fichierPdf(
          `${u}-${f}`,
          await fabriquerLot([
            ...pages(1),
            { feuille: vierge },
            ...pages(11),
            ...(f < 4 ? [{ feuille: vierge }] : []),
          ]),
        ),
      );
    }
    const lot = await creerLot(api, { dossierId: dossier.id, useIntercalaires: true });
    await deposerFichiers(api, lot.batchId, fichiers);
    const statut = await attendreFinDuTraitement(api, lot.batchId, 4 * DELAI_WORKER);
    expect(statut).toMatchObject({
      status: STATUT_LOT.traite,
      fileCount: 4,
      processedFiles: 4,
      documentCount: 8,
      qrIncidentCount: 0,
    });
    const documents = await documentsDuLot(api, lot.batchId);
    expect(documents.map((d) => d.file?.pageCount)).toEqual(Array(8).fill(10));
  });

  for (const useIntercalaires of [false, true]) {
    test(`ARC-98 un PDF tronqué fait échouer le lot (${useIntercalaires ? 'avec' : 'sans'} intercalaires)`, async ({
      api,
      uniq,
    }) => {
      test.setTimeout(2 * DELAI_WORKER);
      const u = uniq('ARC-98');
      const dossier = await creerDossier(api, `${u} dossier`);
      const entier = await pdfDeContenu([
        "Premiere page d'un fichier interrompu en cours de copie.",
        "Deuxieme page d'un fichier interrompu en cours de copie.",
      ]);
      const lot = await creerLot(api, { dossierId: dossier.id, useIntercalaires });
      await deposerFichiers(api, lot.batchId, [
        fichierPdf(`${u}-tronque`, entier.subarray(0, Math.floor(entier.length * 0.4))),
      ]);
      expect((await attendreFinDuTraitement(api, lot.batchId)).status).toBe(STATUT_LOT.echec);
      expect(await documentsDuLot(api, lot.batchId)).toEqual([]);
    });
  }
});

test.describe('Acquisition par lot — documents hors de portée du compte', () => {
  // L'API ne renvoie que les documents que l'appelant peut ouvrir (règle testée côté API). Ici la
  // réponse de la liste est tronquée pour contrôler ce que l'écran en dit.
  for (const visibles of [1, 0]) {
    test(`ARC-99 n’annonce pas le lot terminé avec ${visibles} document(s) visible(s) sur 2`, async ({
      page,
      api,
      uniq,
    }) => {
      test.setTimeout(DELAI_WORKER + 60_000);
      const u = uniq('ARC-99');
      const { type } = await creerTypeParametre(api, u);
      const liasse = await fabriquerLot([
        { contenu: 'Premier document du lot partiellement visible.' },
        { feuille: await genererIntercalaires(api, 'BLANK') },
        { contenu: 'Second document du lot partiellement visible.' },
      ]);
      await page.route(/\/api\/batches\/\d+\/documents$/, async (route) => {
        const reponse = await route.fetch();
        const documents = (await reponse.json()) as unknown[];
        await route.fulfill({ response: reponse, json: documents.slice(0, visibles) });
      });
      await activerModeIntercalaires(page);
      const creation = await lancerAcquisitionParEcran(page, type.label, [
        fichierPdf(`${u}-liasse`, liasse),
      ]);
      const { batchId } = (await creation.json()) as { batchId: number };
      const masques = 2 - visibles;
      const message =
        masques === 1
          ? '1 document du lot ne vous est pas accessible'
          : `${masques} documents du lot ne vous sont pas accessibles`;

      if (visibles > 0) {
        const fenetre = fenetreIndexation(page, batchId);
        await expect(fenetre).toBeVisible({ timeout: DELAI_WORKER });
        await expect(fenetre.getByText(message)).toBeVisible();
        await expect(fenetre.getByRole('button', { name: 'Valider tout le lot' })).toHaveCount(0);
        await fenetre.getByRole('button', { name: 'Valider les documents affichés' }).click();
        await page
          .getByRole('dialog')
          .filter({ hasText: 'Les documents affichés seront archivés. Continuer ?' })
          .getByRole('button', { name: 'Valider les documents affichés' })
          .click();
        await expect(page.getByText('Documents validés.')).toBeVisible();
        await fenetre.getByRole('button', { name: 'Close' }).click();
        await expect(fenetre).toBeHidden();
      }

      await expect(page.getByText(message)).toBeVisible({ timeout: DELAI_WORKER });
      await expect(page.getByText(`Lot #${batchId}`, { exact: true })).toBeVisible();
      await expect(page.getByText('Aucun document produit')).toHaveCount(0);
      await expect(page.getByText('Acquisition finalisée — prêt pour un nouveau lot.')).toHaveCount(0);
    });
  }
});
