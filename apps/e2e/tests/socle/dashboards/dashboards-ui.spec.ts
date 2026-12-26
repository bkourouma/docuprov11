import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures';
import { createRestrictedUser } from '../_helpers/accounts';
import { openModule } from '../_helpers/securite';
import { modaleStable } from '../_helpers/animations';
import {
  AGENCEMENT_DEFAUT,
  IDS_DEFAUT,
  LAYOUT_PATH,
  MENU_DASHBOARDS,
  OVERVIEW_PATH,
  TITRES_LECTURE,
  WIDGET_TITRES,
  joursEntre,
  ouvrirTableauDeBord,
  position,
  reponseApi,
  requeteApi,
  widget,
  type Agencement,
  type Placement,
} from '../_helpers/dashboards';

/**
 * Tableaux de bord Docu-Archives — écran `/dashboards` (SOC-78..83, SOC-87).
 *
 * L'agencement est PAR UTILISATEUR : chaque test crée son propre compte (rôle limité à
 * `/dashboards`) et s'y connecte, pour ne jamais partager une disposition avec un autre test ni avec
 * l'administrateur. D'où un contexte de page vierge, sans le storageState administrateur.
 */
test.use({ storageState: { cookies: [], origins: [] } });

/** Boîte d'une cellule une fois la transition de la grille (200 ms) terminée. */
async function boiteStable(page: Page, id: string) {
  let precedente = await widget(page, id).boundingBox();
  await expect
    .poll(
      async () => {
        const b = await widget(page, id).boundingBox();
        const stable = JSON.stringify(b) === JSON.stringify(precedente);
        precedente = b;
        return stable;
      },
      { intervals: [250, 250, 500] },
    )
    .toBe(true);
  if (!precedente) throw new Error(`widget ${id} sans boîte`);
  return precedente;
}

const lireAgencement = async (client: { get(path: string): Promise<unknown> }) =>
  (await client.get(LAYOUT_PATH)) as Agencement;

test.describe('Tableaux de bord — affichage', () => {
  test('SOC-78 affiche l’agencement livré à un utilisateur qui n’a rien personnalisé', async ({
    page,
    api,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    await loginAs(page, u.username, u.password);
    await expect(page).toHaveURL(/\/dashboards$/);
    // Premier chargement terminé avant de recharger : ses réponses ne se mêlent pas au second.
    await expect(widget(page, 'kpis')).toBeVisible();

    const { agencement, filtre } = await ouvrirTableauDeBord(page);
    expect(agencement.parDefaut).toBe(true);
    expect(agencement.colonnes).toBe(12);
    expect(agencement.widgets.map(position)).toEqual(AGENCEMENT_DEFAUT);
    // Tout le catalogue est proposé : chaque widget n'exige que l'accès à l'écran.
    expect(agencement.disponibles.map((d) => d.id).sort()).toEqual([...IDS_DEFAUT].sort());
    // Période initiale : 30 derniers jours, bornes incluses.
    expect(joursEntre(String(filtre.dateFrom), String(filtre.dateTo))).toBe(29);

    for (const id of IDS_DEFAUT) {
      await expect(widget(page, id)).toBeVisible();
      await expect(widget(page, id)).toContainText(TITRES_LECTURE[id as keyof typeof TITRES_LECTURE]);
    }
    await expect(widget(page, 'kpis').getByText('Documents archivés')).toBeVisible();
    await expect(page.getByText('Bienvenue sur Docu-Archives')).toBeVisible();
    // Hors mode édition, aucun contrôle de retrait n'est proposé.
    await expect(page.getByRole('button', { name: /^Retirer / })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Personnaliser' })).toBeEnabled();
  });

  test('SOC-79 le filtre de période relance l’agrégat avec les bornes du préréglage', async ({
    page,
    api,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    await loginAs(page, u.username, u.password);
    // La redirection d'arrivée est terminée avant de rouvrir l'écran.
    await expect(widget(page, 'kpis')).toBeVisible();
    await ouvrirTableauDeBord(page);

    // On attend la RÉPONSE de chaque préréglage avant de passer au suivant : sinon la réponse encore
    // en vol du préréglage précédent serait prise pour celle du suivant.
    const sept = page.waitForResponse(reponseApi(OVERVIEW_PATH, 'POST'));
    const periode = page.getByLabel('Période affichée');
    await periode.getByText('7 j', { exact: true }).click();
    const rep7 = await sept;
    expect(rep7.status()).toBe(200);
    const corps7 = rep7.request().postDataJSON() as { dateFrom: string; dateTo: string };
    expect(joursEntre(corps7.dateFrom, corps7.dateTo)).toBe(6);
    expect(corps7).toMatchObject({ granularity: 'day', basis: 'created_at' });

    const annee = page.waitForResponse(reponseApi(OVERVIEW_PATH, 'POST'));
    await periode.getByText('Année', { exact: true }).click();
    const repA = await annee;
    expect(repA.status()).toBe(200);
    const corpsA = repA.request().postDataJSON() as { dateFrom: string; dateTo: string };
    expect(corpsA.dateFrom).toBe(`${corpsA.dateTo.slice(0, 4)}-01-01`);

    const jour = page.waitForResponse(reponseApi(OVERVIEW_PATH, 'POST'));
    await periode.getByText('Aujourd’hui', { exact: true }).click();
    const rep = await jour;
    expect(rep.status()).toBe(200);
    const corpsJ = rep.request().postDataJSON() as Record<string, string>;
    expect(corpsJ.dateFrom).toBe(corpsJ.dateTo);

    // Plage personnalisée : le sélecteur de dates apparaît.
    await periode.getByText('Personnalisée', { exact: true }).click();
    await expect(page.getByPlaceholder('Date de début')).toBeVisible();

    // En mode édition, le filtre est masqué : c'est la grille qu'on manipule.
    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await expect(page.getByText('7 j', { exact: true })).toBeHidden();
  });

  test('SOC-79 la période personnalisée relance l’agrégat avec les deux dates saisies', async ({
    page,
    api,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    await loginAs(page, u.username, u.password);
    await expect(widget(page, 'kpis')).toBeVisible();
    await ouvrirTableauDeBord(page);
    await page.getByLabel('Période affichée').getByText('Personnalisée', { exact: true }).click();

    const debut = page.getByLabel('Date de début');
    const fin = page.getByLabel('Date de fin');
    const attendue = page.waitForResponse(
      (r) =>
        reponseApi(OVERVIEW_PATH, 'POST')(r) &&
        (r.request().postDataJSON() as { dateFrom: string }).dateFrom === '2026-03-01',
    );
    await debut.click();
    await debut.fill('01/03/2026');
    await debut.press('Enter');
    await fin.fill('31/03/2026');
    await fin.press('Enter');
    const rep = await attendue;
    expect(rep.status()).toBe(200);
    expect(rep.request().postDataJSON()).toMatchObject({
      dateFrom: '2026-03-01',
      dateTo: '2026-03-31',
    });
    await expect(page.getByText('Du 01/03/2026 au 31/03/2026')).toBeVisible();
  });
});

test.describe('Tableaux de bord — personnalisation', () => {
  test('SOC-80 ajoute un widget par la modale et le conserve après rechargement', async ({
    page,
    api,
    apiAs,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    const client = await apiAs(u.username, u.password);
    await client.put(LAYOUT_PATH, {
      widgets: AGENCEMENT_DEFAUT.filter((w) => w.id !== 'evolution'),
    });
    await loginAs(page, u.username, u.password);
    // La redirection d'arrivée est terminée avant de rouvrir l'écran.
    await expect(widget(page, 'kpis')).toBeVisible();
    await ouvrirTableauDeBord(page);
    await expect(widget(page, 'kpis')).toBeVisible();
    await expect(widget(page, 'evolution')).toHaveCount(0);

    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await page.getByRole('button', { name: 'Ajouter un widget' }).click();
    const modale = page.getByRole('dialog', { name: 'Ajouter un widget' });
    await expect(modale).toBeVisible();
    // Seul le widget NON placé est proposé : un widget ne figure qu'une fois.
    await expect(modale.getByText(WIDGET_TITRES.evolution, { exact: true })).toBeVisible();
    await expect(modale.getByRole('button', { name: 'Ajouter', exact: true })).toHaveCount(1);
    await modale.getByRole('button', { name: 'Ajouter', exact: true }).click();
    // La modale reste ouverte pour enchaîner les ajouts ; plus rien à ajouter, elle le dit.
    await expect(modale.getByText('Tous les widgets sont déjà affichés')).toBeVisible();
    await modale.getByRole('button', { name: 'Fermer', exact: true }).click();
    await expect(modale).toBeHidden();
    await expect(widget(page, 'evolution')).toBeVisible();

    const enregistre = page.waitForResponse(reponseApi(LAYOUT_PATH, 'PUT'));
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    const rep = await enregistre;
    expect(rep.status()).toBe(200);
    const envoye = (rep.request().postDataJSON() as { widgets: Placement[] }).widgets;
    expect(envoye.map((w) => w.id)).toContain('evolution');
    await expect(page.getByText('Tableau de bord enregistré')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Personnaliser' })).toBeVisible();

    const lu = await lireAgencement(client);
    expect(lu.parDefaut).toBe(false);
    expect(lu.widgets.map((w) => w.id).sort()).toEqual([...IDS_DEFAUT].sort());

    await ouvrirTableauDeBord(page);
    await expect(widget(page, 'evolution')).toBeVisible();
  });

  test('SOC-81 retire un widget ; « Annuler » abandonne, « Enregistrer » le retire durablement', async ({
    page,
    api,
    apiAs,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    const client = await apiAs(u.username, u.password);
    await loginAs(page, u.username, u.password);
    // La redirection d'arrivée est terminée avant de rouvrir l'écran.
    await expect(widget(page, 'kpis')).toBeVisible();
    await ouvrirTableauDeBord(page);

    let puts = 0;
    page.on('request', (r) => {
      if (requeteApi(LAYOUT_PATH, 'PUT')(r)) puts += 1;
    });

    // Retrait puis abandon : le serveur n'est pas touché, le widget revient.
    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await page.getByRole('button', { name: `Retirer ${WIDGET_TITRES.dossier}` }).click();
    await expect(widget(page, 'dossier')).toHaveCount(0);
    await page.getByRole('button', { name: 'Annuler', exact: true }).click();
    await expect(widget(page, 'dossier')).toBeVisible();
    expect(puts).toBe(0);
    expect((await lireAgencement(client)).parDefaut).toBe(true);

    // Retrait puis enregistrement.
    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await page.getByRole('button', { name: `Retirer ${WIDGET_TITRES.dossier}` }).click();
    const enregistre = page.waitForResponse(reponseApi(LAYOUT_PATH, 'PUT'));
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    expect((await enregistre).status()).toBe(200);
    await expect(page.getByText('Tableau de bord enregistré')).toBeVisible();

    const lu = await lireAgencement(client);
    expect(lu.parDefaut).toBe(false);
    expect(lu.widgets.map((w) => w.id)).toEqual(IDS_DEFAUT.filter((id) => id !== 'dossier'));

    await ouvrirTableauDeBord(page);
    await expect(widget(page, 'dossier')).toHaveCount(0);
    for (const id of IDS_DEFAUT.filter((i) => i !== 'dossier')) {
      await expect(widget(page, id)).toBeVisible();
    }
  });

  test('SOC-82 une disposition personnalisée est conservée telle quelle et réaffichée', async ({
    page,
    api,
    apiAs,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    const client = await apiAs(u.username, u.password);
    // Croissance en tête, chiffres clés dessous, « type » seul sur la moitié DROITE.
    const perso: Placement[] = [
      { id: 'evolution', x: 0, y: 0, w: 12, h: 9 },
      { id: 'kpis', x: 0, y: 9, w: 12, h: 5 },
      { id: 'type', x: 6, y: 14, w: 6, h: 9 },
    ];

    const enregistre = (await client.put(LAYOUT_PATH, { widgets: perso })) as Agencement;
    expect(enregistre.parDefaut).toBe(false);
    expect(enregistre.widgets.map(position)).toEqual(perso);
    // Persistance réelle : relu par un nouvel appel, pas seulement renvoyé par le PUT.
    expect((await lireAgencement(client)).widgets.map(position)).toEqual(perso);

    await loginAs(page, u.username, u.password);
    // La redirection d'arrivée est terminée avant de rouvrir l'écran.
    await expect(widget(page, 'kpis')).toBeVisible();
    await ouvrirTableauDeBord(page);
    for (const id of ['dossier', 'plan']) await expect(widget(page, id)).toHaveCount(0);

    const boite = async (id: string) => {
      const b = await widget(page, id).boundingBox();
      if (!b) throw new Error(`widget ${id} sans boîte`);
      return b;
    };
    // La grille se positionne après mesure du conteneur : on attend l'ordre attendu, sans délai fixe.
    await expect
      .poll(async () => (await boite('evolution')).y < (await boite('kpis')).y)
      .toBe(true);
    await expect.poll(async () => (await boite('kpis')).y < (await boite('type')).y).toBe(true);
    await expect
      .poll(async () => {
        const [k, t] = [await boite('kpis'), await boite('type')];
        return t.x > k.x + k.width / 3;
      })
      .toBe(true);
  });

  /**
   * Glisser-déposer react-grid-layout à la souris réelle. L'agencement de départ est posé par l'API
   * (deux widgets côte à côte, visibles sans défilement) : le déplacement d'une demi-grille a un
   * résultat unique, « type » passe à droite et « dossier » est repoussé sous lui.
   */
  test('SOC-82 glisser l’en-tête d’un widget le déplace et l’enregistre', async ({
    page,
    api,
    apiAs,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    const client = await apiAs(u.username, u.password);
    await client.put(LAYOUT_PATH, {
      widgets: [
        { id: 'type', x: 0, y: 0, w: 6, h: 9 },
        { id: 'dossier', x: 6, y: 0, w: 6, h: 9 },
      ],
    });
    await loginAs(page, u.username, u.password);
    // La redirection d'arrivée est terminée avant de rouvrir l'écran.
    await expect(widget(page, 'type')).toBeVisible();
    await ouvrirTableauDeBord(page);
    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await expect(page.locator('.react-grid-item')).toHaveCount(2);

    const de = await boiteStable(page, 'type');
    const vers = await boiteStable(page, 'dossier');
    const poignee = await widget(page, 'type').locator('.tdb-poignee').boundingBox();
    if (!poignee) throw new Error('poignée introuvable');
    const depart = { x: poignee.x + 30, y: poignee.y + poignee.height / 2 };
    await page.mouse.move(depart.x, depart.y);
    await page.mouse.down();
    await page.mouse.move(depart.x + (vers.x - de.x), depart.y, { steps: 20 });
    await page.mouse.up();
    await expect.poll(async () => Math.round((await boiteStable(page, 'type')).x)).toBe(Math.round(vers.x));

    const enregistre = page.waitForResponse(reponseApi(LAYOUT_PATH, 'PUT'));
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    const rep = await enregistre;
    expect(rep.status()).toBe(200);
    const envoye = (rep.request().postDataJSON() as { widgets: Placement[] }).widgets;
    expect(envoye.find((w) => w.id === 'type')).toMatchObject({ x: 6, y: 0, w: 6, h: 9 });
    expect(envoye.find((w) => w.id === 'dossier')).toMatchObject({ x: 6, y: 9, w: 6, h: 9 });
    const lu = await lireAgencement(client);
    expect(lu.widgets.find((w) => w.id === 'type')).toMatchObject({ x: 6, y: 0 });
  });

  test('SOC-82 le coin inférieur droit redimensionne un widget et enregistre w et h', async ({
    page,
    api,
    apiAs,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    const client = await apiAs(u.username, u.password);
    await client.put(LAYOUT_PATH, { widgets: [{ id: 'type', x: 0, y: 0, w: 6, h: 9 }] });
    await loginAs(page, u.username, u.password);
    await expect(widget(page, 'type')).toBeVisible();
    await ouvrirTableauDeBord(page);
    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await expect(page.locator('.react-grid-item')).toHaveCount(1);

    const avant = await boiteStable(page, 'type');
    // Pas d'une colonne et d'une ligne, gouttière comprise (16 px, `GEOMETRIE_GRILLE`).
    const colonne = (avant.width + 16) / 6;
    const ligne = (avant.height + 16) / 9;
    const coin = widget(page, 'type').locator('.react-resizable-handle');
    const c = await coin.boundingBox();
    if (!c) throw new Error('coin de redimensionnement introuvable');
    const depart = { x: c.x + c.width / 2, y: c.y + c.height / 2 };
    await page.mouse.move(depart.x, depart.y);
    await page.mouse.down();
    await page.mouse.move(depart.x + 2 * colonne, depart.y + 2 * ligne, { steps: 20 });
    await page.mouse.up();
    await expect
      .poll(async () => Math.round((await boiteStable(page, 'type')).width))
      .toBeGreaterThan(Math.round(avant.width + colonne));

    const enregistre = page.waitForResponse(reponseApi(LAYOUT_PATH, 'PUT'));
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    const rep = await enregistre;
    expect(rep.status()).toBe(200);
    const envoye = (rep.request().postDataJSON() as { widgets: Placement[] }).widgets;
    expect(envoye).toEqual([{ id: 'type', x: 0, y: 0, w: 8, h: 11 }]);
    expect((await lireAgencement(client)).widgets.map(position)).toEqual(envoye);
  });

  test('SOC-83 « Réinitialiser » rétablit l’agencement livré et supprime la personnalisation', async ({
    page,
    api,
    apiAs,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, [MENU_DASHBOARDS]);
    const client = await apiAs(u.username, u.password);
    await client.put(LAYOUT_PATH, { widgets: [{ id: 'kpis', x: 0, y: 0, w: 12, h: 5 }] });
    await loginAs(page, u.username, u.password);
    // La redirection d'arrivée est terminée avant de rouvrir l'écran.
    await expect(widget(page, 'kpis')).toBeVisible();
    await ouvrirTableauDeBord(page);
    await expect(widget(page, 'type')).toHaveCount(0);

    await page.getByRole('button', { name: 'Personnaliser' }).click();
    await page.getByRole('button', { name: 'Réinitialiser' }).click();
    // La réinitialisation demande une confirmation.
    const confirmation = page.getByRole('dialog', { name: 'Rétablir l’agencement par défaut ?' });
    await expect(confirmation).toBeVisible();
    const reinit = page.waitForResponse(reponseApi(LAYOUT_PATH, 'DELETE'));
    await modaleStable(page);
    await confirmation.getByRole('button', { name: 'Réinitialiser' }).click();
    expect((await reinit).status()).toBe(200);
    await expect(page.getByText('Agencement par défaut rétabli')).toBeVisible();
    // Sortie du mode édition, grille livrée.
    await expect(page.getByRole('button', { name: 'Personnaliser' })).toBeVisible();
    for (const id of IDS_DEFAUT) await expect(widget(page, id)).toBeVisible();

    const lu = await lireAgencement(client);
    expect(lu.parDefaut).toBe(true);
    expect(lu.widgets.map(position)).toEqual(AGENCEMENT_DEFAUT);

    await ouvrirTableauDeBord(page);
    for (const id of IDS_DEFAUT) await expect(widget(page, id)).toBeVisible();
  });
});

test.describe('Tableaux de bord — utilisateur sans le menu /dashboards', () => {
  test('SOC-87 sans /dashboards : arrivée sur le premier écran autorisé, « Accès refusé » par l’adresse', async ({
    page,
    api,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, ['/search']);
    await loginAs(page, u.username, u.password);
    await expect(page).toHaveURL(/\/search$/);
    // La racine mène au même écran.
    await page.goto('/');
    await expect(page).toHaveURL(/\/search$/);

    const appels: string[] = [];
    page.on('request', (r) => {
      if (new URL(r.url()).pathname.startsWith('/api/analytics')) appels.push(r.url());
    });
    await page.goto('/dashboards');
    await expect(page.getByText(/Accès refusé/)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(appels).toEqual([]);
  });

  test('SOC-87 pas d’entrée « Tableaux de bord » sans le menu', async ({
    page,
    api,
    uniq,
    loginAs,
  }) => {
    const u = await createRestrictedUser(api, uniq, ['/search']);
    await loginAs(page, u.username, u.password);
    await expect(page).toHaveURL(/\/search$/);
    const panel = await openModule(page, 'Docu-Archives');
    await expect(panel.getByRole('menuitem', { name: 'Recherche', exact: true })).toBeVisible();
    await expect(panel.getByRole('menuitem', { name: 'Tableaux de bord', exact: true })).toHaveCount(0);
  });
});

test('SOC-101 mise en page : filtre en liste à 390 px, chiffres clés sans vide à 1280 px', async ({
  openPage,
  newTenant,
}) => {
  const tenant = await newTenant();
  const page = await openPage({ as: tenant, path: '/dashboards' });
  await page.setViewportSize({ width: 1280, height: 900 });
  const chiffres = page.locator('[data-widget="kpis"]');
  const suivant = page.locator('[data-widget="type"]');
  await expect(chiffres.getByText('Documents archivés')).toBeVisible();
  await expect(suivant).toBeVisible();
  await expect
    .poll(async () => {
      const a = await chiffres.boundingBox();
      const b = await suivant.boundingBox();
      return Math.round(b!.y - (a!.y + a!.height));
    })
    .toBeLessThanOrEqual(24);

  await page.setViewportSize({ width: 390, height: 844 });
  const filtre = page.getByRole('combobox', { name: 'Période affichée' });
  await expect(filtre).toBeVisible();
  const depassement = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await expect.poll(depassement).toBeLessThanOrEqual(0);
  const lecture = page.waitForRequest((r) => r.url().endsWith('/api/analytics/overview'));
  await page.locator('.ant-select').filter({ has: filtre }).click();
  await page.locator('.ant-select-dropdown:visible').getByTitle('Depuis le début de l’année').click();
  expect((await lecture).postDataJSON().dateFrom).toMatch(/-01-01$/);
});
