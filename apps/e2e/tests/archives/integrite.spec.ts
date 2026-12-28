/**
 * Intégrité du fonds — écran `/archives/integrite` : indicateurs de couverture, contrôle du fonds
 * par tranches, liste des non-conformités. Scénarios ARC-31, ARC-32, ARC-33, ARC-76 et ARC-77.
 *
 * Le fonds de la pile E2E est PARTAGÉ par les tests qui tournent en parallèle : les compteurs
 * bougent pendant un test. On ne compare donc jamais un indicateur à une valeur figée, mais à la
 * réponse du serveur que l'écran vient d'afficher, et l'effet du contrôle se lit sur le document
 * créé par le test lui-même.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page, Response } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { creerDocumentArchive } from './_helpers/documents';
import { creerUtilisateurAvecMenus } from './_helpers/utilisateurs';
import { tenantCourant } from './_helpers/lots';
import {
  MENUS,
  deplierNavigation,
  panneDeLecture,
  attendreEcranRefuse,
} from './_helpers/archives-data';

// Pile E2E partagée avec quatre autres piles sur la même machine : les 60 s par défaut ne suffisent
// pas aux parcours qui préparent beaucoup de données par l'API. Aucune assertion n'est relâchée.
test.describe.configure({ timeout: 180_000 });

interface Couverture {
  documents: number;
  fichiers: number;
  fichiersAvecEmpreinte: number;
  jamaisVerifies: number;
  verifies: number;
  conformes: number;
  nonConformes: number;
  scelles: number;
}

interface EtatIntegrite {
  dateLastVerified: string | null;
  integrityOk: boolean | null;
  files: Array<{ fileId: number; vaultName: string; hash: string | null }>;
}

interface Verification {
  integrityOk: boolean | null;
  files: Array<{ status: 'ok' | 'mismatch' | 'missing' | 'imprinted' }>;
}

const estCouverture = (r: Response) =>
  r.request().method() === 'GET' &&
  new URL(r.url()).pathname.endsWith('/api/documents/integrity/coverage');

/** Entier tel que `fmtInt` l'affiche (séparateur de milliers : une espace, fine ou non). */
function entier(n: number): RegExp {
  return new RegExp(`^${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\\s?')}$`);
}

/** Valeur d'un indicateur, repéré par son libellé en tête de carte. */
function indicateur(page: Page, libelle: string) {
  return page
    .locator('.ant-card')
    .filter({ hasText: new RegExp(`^${libelle}`) })
    .locator('.da-figure');
}

/**
 * Suit TOUTES les réponses de couverture de la page : en mode développement, React rejoue l'effet
 * de chargement (StrictMode) et c'est la DERNIÈRE réponse que l'écran affiche.
 */
function suivreCouverture(page: Page): () => Couverture | undefined {
  const recues: Couverture[] = [];
  page.on('response', (r) => {
    if (estCouverture(r) && r.status() === 200) {
      void r.json().then((c) => recues.push(c as Couverture));
    }
  });
  return () => recues.at(-1);
}

/** Les cinq indicateurs affichent exactement la dernière couverture renvoyée par le serveur. */
async function verifierIndicateurs(page: Page, derniere: () => Couverture | undefined) {
  await expect(async () => {
    const c = derniere();
    expect(c, 'couverture reçue').toBeDefined();
    const texte = async (libelle: string) => (await indicateur(page, libelle).textContent()) ?? '';
    expect(await texte('Documents au fonds')).toMatch(entier(c!.documents));
    expect(await texte('Empreintes posées')).toBe(`${c!.fichiersAvecEmpreinte} / ${c!.fichiers}`);
    expect(await texte('Documents vérifiés')).toBe(`${c!.verifies} / ${c!.documents}`);
    expect(await texte('Non conformes')).toMatch(entier(c!.nonConformes));
    expect(await texte('Documents scellés')).toBe(`${c!.scelles} / ${c!.documents}`);
  }).toPass({ timeout: 15_000 });
}

/** Ouvre l'écran ; renvoie l'accès à la dernière couverture reçue (première réponse contrôlée). */
async function ouvrirIntegrite(page: Page) {
  const derniere = suivreCouverture(page);
  const premiere = page.waitForResponse(estCouverture);
  await page.goto('/archives/integrite');
  await expect(page.getByRole('heading', { name: 'Intégrité du fonds' })).toBeVisible();
  expect((await premiere).status()).toBe(200);
  await verifierIndicateurs(page, derniere);
  return derniere;
}

test.describe('Intégrité du fonds', () => {
  test('ARC-31 affiche la couverture du fonds et contrôle tout le fonds depuis l’écran', async ({
    page,
    api,
    uniq,
  }) => {
    test.setTimeout(240_000);
    const u = uniq('ARC-31');
    const doc = await creerDocumentArchive(api, { label: `${u} doc` });

    const derniere = await ouvrirIntegrite(page);
    const avant = derniere()!;
    expect(avant.documents).toBeGreaterThan(0);
    expect(avant.verifies + avant.jamaisVerifies).toBe(avant.documents);
    await expect(page.getByText('Ce que ce contrôle établit')).toBeVisible();

    // Le contrôle enchaîne les tranches puis recharge la couverture : on attend ce rechargement.
    const balayages: Response[] = [];
    page.on('response', (r) => {
      if (r.request().method() === 'POST' && r.url().endsWith('/api/documents/integrity/sweep')) {
        balayages.push(r);
      }
    });
    const rechargement = page.waitForResponse(estCouverture, { timeout: 200_000 });
    await page.getByRole('button', { name: 'Contrôler tout le fonds' }).click();
    expect((await rechargement).status()).toBe(200);

    await expect(page.getByText(/^Fonds contrôlé : \d+ documents?$/)).toBeVisible();
    expect(balayages.length).toBeGreaterThan(0);
    for (const b of balayages) expect(b.status()).toBe(200);
    // Tranches de 50 au plus, dernière ajustée au reste (écran) — jamais plus que le plafond.
    for (const b of balayages) {
      expect((b.request().postDataJSON() as { limit: number }).limit).toBeLessThanOrEqual(50);
    }
    await verifierIndicateurs(page, derniere);
    expect(derniere()!.verifies).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: 'Contrôler tout le fonds' })).toBeEnabled();

    // Le document du test, jamais contrôlé, l'a été — et il est conforme.
    const etat = (await api.get(`/documents/${doc.documentId}/integrity`)) as EtatIntegrite;
    expect(etat.dateLastVerified).not.toBeNull();
    expect(etat.integrityOk).toBe(true);
    expect(etat.files.length).toBeGreaterThan(0);
    for (const f of etat.files) expect(f.hash).toMatch(/^[0-9a-f]{64}$/);
    // Il ne figure pas parmi les non-conformes.
    await expect(page.getByRole('link', { name: doc.label, exact: true })).toHaveCount(0);
  });

  /**
   * L'altération d'un binaire passe par `E2E_ARCHIVES_PATH` (le `ARCHIVES_PATH` de l'API de test),
   * où les fichiers sont rangés par tenant (`<coffre>/<tenantId>/<vaultName>`). Le binaire altéré
   * est celui du document créé par le test, dans la base jetable, et il est restauré à la fin quoi
   * qu'il arrive.
   */
  const coffre = process.env.E2E_ARCHIVES_PATH;

  test('ARC-32 détecte un binaire altéré sur le coffre et le liste parmi les non-conformes', async ({
    page,
    api,
    uniq,
  }) => {
    test.fixme(
      !coffre,
      'E2E_ARCHIVES_PATH non défini : la pile E2E n’expose pas son coffre, impossible d’altérer un binaire de test',
    );
    const u = uniq('ARC-32');
    const doc = await creerDocumentArchive(api, { label: `${u} doc` });

    // Référence : premier contrôle (pose l'empreinte si besoin), conforme.
    const initial = (await api.post(
      `/documents/${doc.documentId}/integrity/verify`,
      {},
    )) as Verification;
    expect(initial.integrityOk).toBe(true);
    const etat = (await api.get(`/documents/${doc.documentId}/integrity`)) as EtatIntegrite;
    const cible = join(coffre!, String(await tenantCourant(api)), etat.files[0]!.vaultName);
    const original = await readFile(cible);

    try {
      await writeFile(cible, Buffer.concat([original, Buffer.from('\n<!-- altération E2E -->\n')]));
      const controle = (await api.post(
        `/documents/${doc.documentId}/integrity/verify`,
        {},
      )) as Verification;
      expect(controle.integrityOk).toBe(false);
      expect(controle.files[0]!.status).toBe('mismatch');

      const derniere = await ouvrirIntegrite(page);
      expect(derniere()!.nonConformes).toBeGreaterThan(0);
      const lien = page.getByRole('link', { name: doc.label, exact: true });
      await expect(lien).toBeVisible();
      await expect(lien).toHaveAttribute('href', `/documents/${doc.documentId}`);
      await expect(
        page.getByRole('row').filter({ hasText: doc.label }).getByText('Intégrité non garantie'),
      ).toBeVisible();
    } finally {
      await writeFile(cible, original);
    }

    // Restauré : de nouveau conforme, et sorti de la liste.
    const retabli = (await api.post(
      `/documents/${doc.documentId}/integrity/verify`,
      {},
    )) as Verification;
    expect(retabli.integrityOk).toBe(true);
    const nonConformes = (await api.get('/documents/integrity/non-compliant')) as Array<{
      documentId: number;
    }>;
    expect(nonConformes.map((n) => n.documentId)).not.toContain(doc.documentId);
  });

  test('ARC-33 sans le menu, l’écran et les routes d’intégrité du fonds sont refusés', async ({
    page,
    api,
    apiAs,
    loginAs,
    uniq,
  }) => {
    const u = uniq('ARC-33');
    const sans = await creerUtilisateurAvecMenus(api, {
      prefix: `${u}-sans`,
      menus: [MENUS.autre],
    });
    const avec = await creerUtilisateurAvecMenus(api, {
      prefix: `${u}-avec`,
      menus: [MENUS.integrite],
    });

    const clientSans = await apiAs(sans.username, sans.password);
    expect((await clientSans.raw.get('/documents/integrity/coverage')).status()).toBe(403);
    expect((await clientSans.raw.get('/documents/integrity/non-compliant')).status()).toBe(403);
    expect((await clientSans.raw.post('/documents/integrity/sweep', { limit: 1 })).status()).toBe(
      403,
    );
    expect(
      (await clientSans.raw.post('/documents/integrity/seal-fonds', { limit: 1 })).status(),
    ).toBe(403);
    // Contrôle positif : le menu suffit (lecture seule ici, pour ne pas balayer le fonds partagé).
    const clientAvec = await apiAs(avec.username, avec.password);
    expect((await clientAvec.raw.get('/documents/integrity/coverage')).status()).toBe(200);
    expect((await clientAvec.raw.get('/documents/integrity/non-compliant')).status()).toBe(200);

    await loginAs(page, sans.username, sans.password);
    await deplierNavigation(page);
    await attendreEcranRefuse(page, '/archives/integrite');
    // Aucun chiffre n'est affiché : l'écran de refus remplace les indicateurs.
    for (const libelle of [
      'Documents au fonds',
      'Empreintes posées',
      'Documents vérifiés',
      'Non conformes',
      'Documents scellés',
    ]) {
      await expect(indicateur(page, libelle)).toHaveCount(0);
    }
    // Rien n'est présenté comme un fonds sans écart.
    await expect(page.getByText('Aucun écart constaté')).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Recherche', exact: true })).toBeVisible();
    await expect(
      page.getByRole('menuitem', { name: 'Intégrité du fonds', exact: true }),
    ).toHaveCount(0);
  });
});

test.describe('Intégrité du fonds — échec de lecture et confirmation du scellement', () => {
  const INDICATEURS = [
    'Documents au fonds',
    'Empreintes posées',
    'Documents vérifiés',
    'Non conformes',
    'Documents scellés',
  ];

  test('ARC-76 une lecture en échec est dite : ni chiffre, ni « Aucun écart constaté »', async ({
    page,
  }) => {
    const retablir = await panneDeLecture(page, '/documents/integrity/coverage');
    await page.goto('/archives/integrite');
    const indicateursEnEchec = page.getByText(
      'Les indicateurs du fonds n’ont pas pu être chargés : aucun chiffre ci-dessous n’est fiable.',
      { exact: true },
    );
    await expect(indicateursEnEchec).toBeVisible();
    await expect(
      page.getByText('La liste des documents non conformes n’a pas pu être chargée', {
        exact: true,
      }),
    ).toBeVisible();
    for (const libelle of INDICATEURS) await expect(indicateur(page, libelle)).toHaveText('—');
    await expect(page.getByText('Aucun écart constaté')).toHaveCount(0);

    await retablir();
    const couverture = page.waitForResponse(estCouverture);
    await page.getByRole('button', { name: 'Réessayer' }).first().click();
    expect((await couverture).status()).toBe(200);
    await expect(indicateursEnEchec).toHaveCount(0);
    await expect(indicateur(page, 'Documents au fonds')).not.toHaveText('—');
  });

  test('ARC-77 le scellement du fonds demande confirmation, et l’annuler n’envoie rien', async ({
    page,
  }) => {
    // Le fonds est partagé : la couverture affichée est retouchée pour qu'il reste à sceller.
    await page.route(
      (url) => url.pathname.endsWith('/api/documents/integrity/coverage'),
      async (route) => {
        const reponse = await route.fetch();
        const couverture = (await reponse.json()) as Couverture;
        await route.fulfill({ response: reponse, json: { ...couverture, documents: 3, scelles: 1 } });
      },
    );
    const envois: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().endsWith('/api/documents/integrity/seal-fonds')) {
        envois.push(r.url());
      }
    });

    await page.goto('/archives/integrite');
    await expect(indicateur(page, 'Documents scellés')).toHaveText('1 / 3');
    await page.getByRole('button', { name: 'Sceller les documents non scellés' }).click();
    const confirmation = page.getByRole('dialog');
    // AntD répète le titre dans un nœud réservé aux lecteurs d’écran : on vise le titre affiché.
    await expect(confirmation.locator('.ant-modal-confirm-title')).toHaveText('Sceller les documents non scellés ?');
    await expect(confirmation).toContainText('2 documents ne sont pas encore scellés.');
    await expect(confirmation).toContainText('ne peut pas être annulé');
    await confirmation.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(envois).toEqual([]);
  });
});
