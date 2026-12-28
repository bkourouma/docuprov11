/**
 * Étanchéité entre organisations : documents, courriers, espaces et workflows restent dans la
 * leur, à l'écran comme par l'API, y compris quand un même compte passe de l'une à l'autre.
 * Chaque absence constatée a son témoin : l'organisation qui détient l'objet le voit, l'ouvre et
 * le trouve, et l'écran vide est attendu sur un texte visible.
 */
import type { APIResponse, Page } from '@playwright/test';
import { expect, test, uniq, type E2EFixtures } from '../../fixtures';
import { createApiClient, MailClient, operatorClient } from '../../support';
import { expectRefusal } from './_helpers';
import {
  closeTenants,
  createIsolatedPair,
  createPublishedSpace,
  createSharedAccountPair,
  DETAIL_ROUTES,
  FILE_ROUTES,
  LINKED_ROUTES,
  listScreens,
  objectScreens,
  UNUSED_IDS,
  WRITE_ATTEMPTS,
  type IsolatedTenant,
} from './_helpers/isolation-data';

/** Ouvrir et garnir deux organisations. */
const SETUP_TIMEOUT = 180_000;
const SCREENS_TIMEOUT = 150_000;

/** Exécute `run` dans un navigateur neuf, avec la session de l'organisation. */
async function inTenant(
  openPage: E2EFixtures['openPage'],
  tenant: IsolatedTenant,
  path: string,
  run: (page: Page) => Promise<void>,
): Promise<void> {
  const page = await openPage({ as: { token: tenant.token }, path });
  try {
    await run(page);
  } finally {
    await page.context().close();
  }
}

/** Texte affiché à l'identique (titre, lien, cellule ou message). */
const shown = (page: Page, text: string) => page.getByText(text, { exact: true }).first();

/** Ni l'écran ni le titre de l'onglet ne portent le marqueur de l'autre organisation. */
async function expectNoTrace(page: Page, other: IsolatedTenant): Promise<void> {
  await expect(page.locator('body')).not.toContainText(other.marker);
  await expect(page).not.toHaveTitle(new RegExp(other.marker));
}

async function searchFor(page: Page, field: string, text: string): Promise<void> {
  const input = page.getByLabel(field, { exact: true });
  await input.fill(text);
  await input.press('Enter');
}

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });

const switcher = (page: Page, current: IsolatedTenant) =>
  page.getByRole('button', { name: `Changer d’organisation : ${current.name}` });

async function switchTenant(page: Page, from: IsolatedTenant, to: IsolatedTenant): Promise<void> {
  await switcher(page, from).click();
  await page.getByRole('menuitem').filter({ hasText: to.name }).click();
  await expect(page).toHaveURL(/\/dashboards/);
  await expect(switcher(page, to)).toBeVisible();
}

/** Avis reçu par l'administrateur à l'archivage de son courrier. */
const closingNotice = (page: Page, tenant: IsolatedTenant) =>
  shown(page, `Courrier archivé : ${tenant.labels.closedMail}`);

/** Contenu des stockages du navigateur pour l'onglet courant. */
const browserStorage = (page: Page) =>
  page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));

const openNotifications = (page: Page) =>
  page.getByRole('button', { name: 'Notifications', exact: true }).click();

test.describe('deux organisations', () => {
  // Lecture seule : les tests du groupe partagent les deux mêmes organisations.
  test.describe.configure({ mode: 'default' });

  let opened: IsolatedTenant[] = [];
  let a: IsolatedTenant;
  let b: IsolatedTenant;

  test.beforeAll(async () => {
    test.setTimeout(SETUP_TIMEOUT);
    const operator = await operatorClient();
    try {
      [a, b] = await createIsolatedPair(operator);
    } finally {
      await operator.dispose();
    }
    opened = [a, b];
  });

  test.afterAll(async () => {
    await closeTenants(...opened);
  });

  test('PLA-60 les listes ne montrent que les objets de l’organisation', async ({ openPage }) => {
    test.setTimeout(SCREENS_TIMEOUT);
    for (const [own, other] of [
      [a, b],
      [b, a],
    ] as const) {
      await inTenant(openPage, own, '/dashboards', async (page) => {
        for (const screen of listScreens(own)) {
          await test.step(`${own.name} : ${screen.path}`, async () => {
            await page.goto(screen.path);
            await expect(shown(page, screen.label)).toBeVisible();
            await expectNoTrace(page, other);
          });
        }
      });
    }
  });

  test('PLA-61 l’adresse d’un objet ne s’ouvre que dans son organisation', async ({ openPage }) => {
    test.setTimeout(SCREENS_TIMEOUT);
    await inTenant(openPage, a, '/dashboards', async (page) => {
      for (const screen of objectScreens(a)) {
        await test.step(`${a.name} : ${screen.path}`, async () => {
          await page.goto(screen.path);
          await expect(shown(page, screen.label)).toBeVisible();
        });
      }
    });
    await inTenant(openPage, b, '/dashboards', async (page) => {
      for (const screen of objectScreens(a)) {
        await test.step(`${b.name} : ${screen.path}`, async () => {
          await page.goto(screen.path);
          await expect(shown(page, screen.notFound)).toBeVisible();
          await expectNoTrace(page, a);
        });
      }
    });

    await test.step('une même adresse de publication ouvre l’espace de chacune', async () => {
      const slug = uniq('commun');
      const twins = [
        { tenant: a, label: `Jumeau ${uniq('un')}` },
        { tenant: b, label: `Jumeau ${uniq('deux')}` },
      ];
      for (const twin of twins) await createPublishedSpace(twin.tenant.api, twin.label, slug);
      for (const twin of twins) {
        await inTenant(openPage, twin.tenant, `/espaces/publie/${slug}`, async (page) => {
          await expect(page.getByRole('heading', { level: 1, name: twin.label })).toBeVisible();
        });
      }
    });
  });

  test('PLA-62 API : un identifiant d’une autre organisation répond comme un identifiant inconnu', async () => {
    for (const route of DETAIL_ROUTES) {
      await test.step(route(a.ids), async () => {
        expect((await a.api.raw.get(route(a.ids))).status()).toBe(200);
        const foreign = await expectRefusal(await b.api.raw.get(route(a.ids)), 404);
        const unknown = await expectRefusal(await b.api.raw.get(route(UNUSED_IDS)), 404);
        expect(foreign.message).toBe(unknown.message);
      });
    }
    for (const route of LINKED_ROUTES) {
      await test.step(route(a.ids), async () => {
        expect(await a.api.get<unknown[]>(route(a.ids))).toHaveLength(1);
        const foreign = await b.api.raw.get(route(a.ids));
        const unknown = await b.api.raw.get(route(UNUSED_IDS));
        expect(foreign.status()).toBe(unknown.status());
        expect(await foreign.json()).toEqual(await unknown.json());
      });
    }
  });

  test('PLA-63 fichiers, fiche et exports réservés à l’organisation', async () => {
    const anonymous = await createApiClient();
    for (const route of FILE_ROUTES) {
      await test.step(route(a.ids), async () => {
        const served = await a.api.raw.get(route(a.ids));
        expect(served.status()).toBe(200);
        expect((await served.body()).length).toBeGreaterThan(0);
        await expectRefusal(await b.api.raw.get(route(a.ids)), 404);
        await expectRefusal(await anonymous.raw.get(route(a.ids)), 401);
      });
    }
    await anonymous.dispose();

    await test.step('fichier demandé sous un document de l’organisation', async () => {
      const mixed = { ...b.ids, version: a.ids.version, file: a.ids.file };
      await expectRefusal(await b.api.raw.get(`documents/${mixed.document}/files/${mixed.file}/content`), 404);
      await expectRefusal(
        await b.api.raw.get(
          `documents/${mixed.document}/versions/${mixed.version}/files/${mixed.file}/content`,
        ),
        404,
      );
    });

    await test.step('fiche d’imputation', async () => {
      const path = `courriers/${a.ids.mail}/fiche-imputation/pdf`;
      expect((await a.api.raw.post(path, {})).status()).toBe(200);
      await expectRefusal(await b.api.raw.post(path, {}), 404);
    });

    await test.step('export des documents', async () => {
      const csv = (tenant: IsolatedTenant): Promise<APIResponse> =>
        tenant.api.raw.post('documents/export', { format: 'csv' });
      expect(await (await csv(a)).text()).toContain(a.labels.document);
      const exported = await (await csv(b)).text();
      expect(exported).toContain(b.labels.document);
      expect(exported).not.toContain(a.marker);
    });
  });

  test('PLA-64 recherche de documents et de courriers', async ({ openPage }) => {
    test.setTimeout(SCREENS_TIMEOUT);
    const searches = [
      {
        path: '/search',
        field: 'Rechercher dans les documents',
        label: (tenant: IsolatedTenant) => tenant.labels.document,
        none: 'Aucun document ne correspond à ces critères',
      },
      {
        path: '/courriers/recherche',
        field: 'Rechercher un courrier',
        label: (tenant: IsolatedTenant) => tenant.labels.closedMail,
        none: 'Aucun courrier archivé ne correspond',
      },
    ];
    await inTenant(openPage, a, '/dashboards', async (page) => {
      for (const search of searches) {
        await page.goto(search.path);
        await searchFor(page, search.field, a.marker);
        await expect(link(page, search.label(a))).toBeVisible();
      }
    });
    await inTenant(openPage, b, '/dashboards', async (page) => {
      for (const search of searches) {
        await page.goto(search.path);
        await searchFor(page, search.field, a.marker);
        await expect(shown(page, search.none)).toBeVisible();
        await expect(link(page, search.label(a))).toHaveCount(0);
        await searchFor(page, search.field, b.marker);
        await expect(link(page, search.label(b))).toBeVisible();
      }
    });

    await test.step('API', async () => {
      const documents = await a.api.post<{ rows: Array<{ documentId: number }> }>('documents/search', {
        fullText: a.marker,
      });
      expect(documents.rows.map((row) => row.documentId)).toContain(a.ids.document);
      const mails = await a.api.post<{ rows: Array<{ mailId: number }> }>('courriers/recherche', {
        fullText: a.marker,
      });
      expect(mails.rows.map((row) => row.mailId)).toContain(a.ids.closedMail);
      for (const path of ['documents/search', 'courriers/recherche']) {
        expect(await b.api.post(path, { fullText: a.marker })).toMatchObject({ total: 0, rows: [] });
      }
    });
  });

  test('PLA-65 recherche d’espaces et de workflows, palette de commandes', async ({ openPage }) => {
    test.setTimeout(SCREENS_TIMEOUT);
    const filters = [
      {
        path: '/espaces',
        field: 'Rechercher un espace',
        label: (tenant: IsolatedTenant) => tenant.labels.space,
        none: 'Aucun espace ne correspond à ce filtre.',
      },
      {
        path: '/workflows/conception',
        field: 'Rechercher un workflow',
        label: (tenant: IsolatedTenant) => tenant.labels.workflow,
        none: 'Aucun workflow ne correspond à ces critères.',
      },
    ];
    await inTenant(openPage, a, '/dashboards', async (page) => {
      for (const filter of filters) {
        await page.goto(filter.path);
        await searchFor(page, filter.field, a.marker);
        await expect(link(page, filter.label(a))).toBeVisible();
      }
    });
    await inTenant(openPage, b, '/dashboards', async (page) => {
      for (const filter of filters) {
        await page.goto(filter.path);
        await searchFor(page, filter.field, b.marker);
        await expect(link(page, filter.label(b))).toBeVisible();
        await searchFor(page, filter.field, a.marker);
        await expect(shown(page, filter.none)).toBeVisible();
        await expect(link(page, filter.label(a))).toHaveCount(0);
      }

      // La palette ne propose que des écrans et des actions : son témoin est une commande.
      await page.getByRole('button', { name: 'Aller à un écran (Ctrl+K)' }).click();
      const palette = page.getByRole('combobox', { name: 'Rechercher un écran ou une action' });
      await palette.fill('Rechercher des documents');
      await expect(page.getByRole('option', { name: /Rechercher des documents/ })).toBeVisible();
      await palette.fill(a.marker);
      await expect(shown(page, `Aucune commande pour « ${a.marker} »`)).toBeVisible();
      await expect(page.getByRole('option')).toHaveCount(0);
    });
  });

  test('PLA-66 recherche IA sans service : résultats de l’organisation seulement', async ({ openPage }) => {
    const question = (page: Page) => page.getByLabel('Votre question', { exact: true });
    const run = (page: Page, action: string) => page.getByRole('button', { name: action, exact: true }).click();
    for (const action of ['Rechercher', 'Poser la question']) {
      await inTenant(openPage, a, '/recherche-ia', async (page) => {
        await question(page).fill(a.marker);
        await run(page, action);
        await expect(shown(page, 'L’IA est désactivée')).toBeVisible();
        await expect(link(page, a.labels.document)).toBeVisible();
      });
      await inTenant(openPage, b, '/recherche-ia', async (page) => {
        await question(page).fill(a.marker);
        await run(page, action);
        await expect(shown(page, 'L’IA est désactivée')).toBeVisible();
        await expect(shown(page, 'Aucun résultat pour cette recherche')).toBeVisible();
        await expect(link(page, a.labels.document)).toHaveCount(0);
        await question(page).fill(b.marker);
        await run(page, action);
        await expect(link(page, b.labels.document)).toBeVisible();
      });
    }
  });

  test('PLA-67 API : aucune écriture sur les objets d’une autre organisation', async () => {
    await test.step('témoin : l’organisation modifie son espace et lance son workflow', async () => {
      expect((await a.api.raw.patch(`spaces/${a.ids.space}`, { label: a.labels.space })).status()).toBe(200);
      expect(
        (await a.api.raw.post('workflows/instances', { definitionId: a.ids.workflow })).status(),
      ).toBe(201);
    });

    for (const attempt of WRITE_ATTEMPTS) {
      await test.step(attempt.name, async () => {
        const foreign = await expectRefusal(await attempt.send(b.api, b.ids, a.ids), attempt.status);
        const unknown = await expectRefusal(await attempt.send(b.api, b.ids, UNUSED_IDS), attempt.status);
        expect(foreign.message).toBe(unknown.message);
      });
    }

    await test.step('les objets visés sont inchangés', async () => {
      expect(await a.api.get(`documents/${a.ids.document}`)).toMatchObject({ label: a.labels.document });
      expect(await a.api.get(`courriers/${a.ids.mail}`)).toMatchObject({
        title: a.labels.mail,
        dateTraited: null,
      });
      expect(await a.api.get(`courriers/${a.ids.mail}/documents`)).toHaveLength(1);
      expect(await a.api.get(`spaces/${a.ids.space}`)).toMatchObject({ label: a.labels.space });
      const { definition } = await a.api.get<{ definition: { name: string } }>(
        `workflows/definitions/${a.ids.workflow}`,
      );
      expect(definition.name).toBe(a.labels.workflow);
      for (const tenant of [a, b]) {
        const attached = await tenant.api.get<Array<{ documentId: number }>>(
          `spaces/${tenant.ids.space}/documents`,
        );
        expect(attached.map((row) => row.documentId).sort((x, y) => x - y)).toEqual(
          [tenant.ids.document, tenant.ids.text].sort((x, y) => x - y),
        );
      }
    });
  });
});

test('PLA-68 bascule : listes, recherche, notifications et fil d’Ariane de la nouvelle organisation', async ({
  openPage,
  operatorApi,
}) => {
  test.setTimeout(SETUP_TIMEOUT + SCREENS_TIMEOUT);
  const [first, second] = await createSharedAccountPair(operatorApi, new MailClient());
  const page = await openPage({ as: { token: first.token } });

  await test.step('avant la bascule, l’écran porte les données de la première', async () => {
    await page.goto('/courriers/recherche');
    await searchFor(page, 'Rechercher un courrier', first.marker);
    await expect(link(page, first.labels.closedMail)).toBeVisible();
    await expect.poll(() => browserStorage(page)).toContain(first.marker);
    await page.goto(`/espaces/${first.ids.space}`);
    await expect(page.getByRole('heading', { level: 1, name: first.labels.space })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: first.labels.space }).first()).toBeVisible();
    await openNotifications(page);
    await expect(closingNotice(page, first)).toBeVisible();
    await page.keyboard.press('Escape');
  });

  await switchTenant(page, first, second);
  expect(await browserStorage(page)).not.toContain(first.marker);
  await expectNoTrace(page, first);

  await test.step('notifications', async () => {
    await openNotifications(page);
    await expect(closingNotice(page, second)).toBeVisible();
    await expectNoTrace(page, first);
  });

  await test.step('recherche sans les critères précédents', async () => {
    await page.goto('/courriers/recherche');
    await expect(link(page, second.labels.closedMail)).toBeVisible();
    await expect(page.getByLabel('Rechercher un courrier', { exact: true })).toHaveValue('');
    await expectNoTrace(page, first);
  });

  for (const screen of listScreens(second)) {
    await test.step(`liste ${screen.path}`, async () => {
      await page.goto(screen.path);
      await expect(shown(page, screen.label)).toBeVisible();
      await expectNoTrace(page, first);
    });
  }
  await closeTenants(first, second);
});

test('PLA-69 bascule : les adresses et onglets déjà ouverts ne montrent plus l’ancienne organisation', async ({
  openPage,
  operatorApi,
}) => {
  test.setTimeout(SETUP_TIMEOUT + SCREENS_TIMEOUT);
  const [first, second] = await createSharedAccountPair(operatorApi, new MailClient());
  const spacePath = `/espaces/${first.ids.space}`;
  const page = await openPage({ as: { token: first.token }, path: spacePath });
  await expect(page.getByRole('heading', { level: 1, name: first.labels.space })).toBeVisible();

  const tabs: Array<{ tab: Page; path: string; notFound: string }> = [];
  for (const screen of objectScreens(first)) {
    const tab = await page.context().newPage();
    await tab.goto(screen.path);
    await expect(shown(tab, screen.label)).toBeVisible();
    tabs.push({ tab, path: screen.path, notFound: screen.notFound });
  }

  await switchTenant(page, first, second);

  for (const { tab, path, notFound } of tabs) {
    await test.step(`onglet ${path}`, async () => {
      await expect(shown(tab, notFound)).toBeVisible();
      expect(new URL(tab.url()).pathname).toBe(path);
      await expectNoTrace(tab, first);
    });
  }

  await test.step('retour arrière du navigateur', async () => {
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`${spacePath}$`));
    await expect(shown(page, 'Cet espace est introuvable ou inaccessible.')).toBeVisible();
    await expectNoTrace(page, first);
  });
  await closeTenants(first, second);
});
