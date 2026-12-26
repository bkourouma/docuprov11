// Docu-Flow : éditeur de définitions, canevas @xyflow/react et vue liste (scénarios WF-15 à WF-22).
//
// Stratégie : la définition est créée par l'API ; l'écran ne sert qu'aux manipulations ciblées (ajout d'une étape
// par la palette, liaison par la vue liste puis par le canevas, erreurs de graphe expliquées, enregistrement,
// publication, version figée). Sélecteurs : apps/web/app/workflows/conception/_components/**.

import type { Locator, Page } from '@playwright/test';
import { test, expect, inspecterEcran } from '../../../fixtures';
import {
  WF_DEFINITION_STATUS,
  WF_MENUS,
  createDefinition,
  createPublishedDefinition,
  singleFormGraph,
  unreachableStepGraph,
  updateDraft,
  type WfDefinitionVersionDto,
  type WfGraph,
} from '../_helpers/wf-api';
import { adminUserGroupId, createWfUser } from '../_helpers/users';
import { openSessionAs } from '../_helpers/session';
import { confirmDialog, editorToolbar, escapeRegExp, gotoEditor, publishFromEditor, toast } from '../_helpers/ui';

interface DefinitionDetail {
  definition: { wfDefinitionId: number; status: number; name: string };
  versions: Array<{ versionNumber: number; status: number }>;
}

/** Bouton de la palette « Ajouter une étape » (nom accessible = libellé du type + description). */
function paletteButton(page: Page, typeLabel: string) {
  return page
    .getByRole('region', { name: 'Ajouter une étape' })
    .getByRole('button', { name: new RegExp(`^${escapeRegExp(typeLabel)}`) });
}

/** Passe en vue liste (Segmented antd « Mode d'affichage »). */
async function showListView(page: Page): Promise<void> {
  await page.getByRole('radiogroup', { name: 'Mode d’affichage' }).getByText('Vue liste', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Étapes du workflow' })).toBeVisible();
}

/** Élément de la vue liste pour une étape (nom accessible « Étape « X », type … »). */
function outlineStep(page: Page, stepName: string) {
  return page
    .locator('li.wfc-outline-step')
    .filter({ has: page.getByRole('button', { name: new RegExp(`^Étape « ${escapeRegExp(stepName)} »`) }) });
}

/** Relie deux étapes depuis la vue liste (« Ajouter une transition » puis « Relier »). */
async function linkInOutline(page: Page, fromName: string, toName: string): Promise<void> {
  const item = outlineStep(page, fromName);
  await item.getByRole('combobox', { name: 'Ajouter une transition' }).click();
  await page.locator('.ant-select-dropdown:visible').getByTitle(toName, { exact: true }).click();
  await item.getByRole('button', { name: 'Relier' }).click();
  await expect(item.getByRole('list', { name: `Transitions sortantes de « ${fromName} »` }).getByText(toName)).toBeVisible();
}

/** Deux étapes « Début » et « Contrôle », reliées ou non. */
function twoStepGraph(linked: boolean): WfGraph {
  return {
    schemaVersion: 1,
    start: 'debut',
    steps: [
      { key: 'debut', name: 'Début', type: 'formulaire', assignee: { kind: 'initiator' }, next: linked ? [{ to: 'controle' }] : [] },
      { key: 'controle', name: 'Contrôle', type: 'checklist', assignee: { kind: 'initiator' }, next: [] },
    ],
  };
}

/** Glisser à la souris de la sortie d'une étape vers l'entrée d'une autre. */
async function connectWithMouse(page: Page, from: string, to: string): Promise<void> {
  const centre = async (locator: Locator) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error('poignée invisible');
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const edge = page.locator(`.react-flow__edge[data-id="${from}->${to}"]`);
  // Un glisser lancé pendant que le canevas remesure les étapes est perdu : on le refait ; la liaison reste exigée.
  await expect(async () => {
    if ((await edge.count()) === 0) {
      await page.locator('.react-flow').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const a = await centre(page.locator(`.react-flow__node[data-id="${from}"] .react-flow__handle.source`));
      const b = await centre(page.locator(`.react-flow__node[data-id="${to}"] .react-flow__handle.target`));
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 8 });
      await page.mouse.move(b.x, b.y, { steps: 8 });
      await page.mouse.up();
    }
    await expect(edge).toHaveCount(1, { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
}

/** Transition du canevas, par son nom accessible. */
function canvasEdge(page: Page, from: string, to: string): Locator {
  return page.locator(`[aria-label^="Transition de « ${from} » vers « ${to} »"]`);
}

/** Clic de souris au milieu du tracé d'une transition (le centre de sa boîte peut tomber à côté de la courbe). */
async function clickEdge(page: Page, from: string, to: string): Promise<void> {
  const edge = canvasEdge(page, from, to);
  // Le canevas peut redessiner ses transitions pendant qu'il remesure les étapes : le tracé lu est alors
  // détaché de la page. On reprend la mesure et le clic ensemble ; la sélection reste exigée.
  await expect(async () => {
    // Un point du tracé que rien ne recouvre (autre transition, étape, mini-carte).
    const point = await edge.locator('path.react-flow__edge-path').evaluate((el) => {
      const path = el as unknown as SVGPathElement;
      if (!path.isConnected) throw new Error('transition redessinée pendant la mesure');
      path.closest('.react-flow')!.scrollIntoView({ block: 'center' });
      const group = path.closest('.react-flow__edge');
      for (const fraction of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const local = path.getPointAtLength(path.getTotalLength() * fraction);
        const screen = new DOMPoint(local.x, local.y).matrixTransform(path.getScreenCTM()!);
        if (document.elementFromPoint(screen.x, screen.y)?.closest('.react-flow__edge') === group) {
          return { x: screen.x, y: screen.y };
        }
      }
      throw new Error('transition entièrement recouverte');
    });
    await page.mouse.click(point.x, point.y);
    // Le panneau peut déjà montrer une autre transition : c'est la sélection de celle-ci qui fait foi.
    await expect(edge).toHaveClass(/(^|\s)selected(\s|$)/, { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Propriétés de la transition' })).toBeVisible();
}

/** Ajuste la vue puis attend que les étapes soient immobiles. */
async function fitCanvas(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Ajuster la vue à toutes les étapes' }).click();
  const viewport = page.locator('.react-flow__viewport');
  let previous = '';
  await expect
    .poll(async () => {
      const current = (await viewport.getAttribute('style')) ?? '';
      const stable = current === previous;
      previous = current;
      return stable;
    })
    .toBe(true);
}

async function saveDraft(page: Page): Promise<void> {
  const saved = page.waitForResponse((r) => /\/api\/workflows\/definitions\/\d+\/draft$/.test(r.url()) && r.request().method() === 'PUT');
  await editorToolbar(page).getByRole('button', { name: 'Enregistrer le brouillon' }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByText(/^Brouillon enregistré à \d{2}:\d{2}\.$/)).toBeVisible();
}

test.describe('Docu-Flow : éditeur de définitions', () => {
  test('WF-15 Ajouter une étape par la palette, la relier en vue liste, enregistrer puis publier', async ({ page, api, uniq }) => {
    const name = uniq('WF-15 Éditeur');
    const { definition } = await createDefinition(api, { name, graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);

    // Ajout d'une étape « Validation » : non reliée, elle est signalée et bloque la publication.
    await paletteButton(page, 'Validation').click();
    await expect(page.getByRole('heading', { name: 'Étape jamais utilisée' })).toBeVisible();
    await expect(page.getByText('Publication impossible : Enregistrez le brouillon avant de publier.')).toBeVisible();
    await expect(editorToolbar(page).getByRole('button', { name: 'Publier', exact: true })).toBeDisabled();

    // Liaison « Saisie de la demande » -> « Validation » par la vue liste (équivalent accessible du canevas).
    await showListView(page);
    await linkInOutline(page, 'Saisie de la demande', 'Validation');
    await expect(page.getByRole('heading', { name: 'Étape jamais utilisée' })).toHaveCount(0);

    await saveDraft(page);
    await publishFromEditor(page, 1);

    const detail = await api.get<DefinitionDetail>(`/workflows/definitions/${definition.wfDefinitionId}`);
    expect(detail.definition.status).toBe(WF_DEFINITION_STATUS.published);
    const v1 = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
    expect(v1.graph.steps.map((s) => s.type)).toEqual(['formulaire', 'validation']);
    expect(v1.graph.steps[0]?.next?.map((e) => e.to)).toEqual([v1.graph.steps[1]?.key]);
  });

  test('WF-16 Relier deux étapes en glissant d’une poignée à l’autre dans le canevas', async ({ page, api, uniq }) => {
    const name = uniq('WF-16 Canevas');
    const { definition } = await createDefinition(api, {
      name,
      graph: {
        schemaVersion: 1,
        start: 'debut',
        steps: [
          { key: 'debut', name: 'Début', type: 'formulaire', assignee: { kind: 'initiator' }, next: [] },
          { key: 'controle', name: 'Contrôle', type: 'checklist', assignee: { kind: 'initiator' }, next: [] },
        ],
      },
    });
    await gotoEditor(page, definition.wfDefinitionId);
    const source = page.locator('.react-flow__node[data-id="debut"] .react-flow__handle.source');
    const target = page.locator('.react-flow__node[data-id="controle"] .react-flow__handle.target');
    await expect(source).toBeVisible();
    await expect(target).toBeVisible();
    await source.dragTo(target);
    await expect(page.locator('[aria-label^="Transition de « Début » vers « Contrôle »"]')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: 'Étape jamais utilisée' })).toHaveCount(0);

    await saveDraft(page);
    const draft = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
    expect(draft.graph.steps.find((s) => s.key === 'debut')?.next?.map((e) => e.to)).toEqual(['controle']);
  });

  test('WF-17 Graphe non publiable : problème expliqué en français, publication bloquée à l’écran et refusée par l’API (422)', async ({
    page,
    api,
    uniq,
  }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-17 Orpheline'), graph: unreachableStepGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    const issues = page.getByRole('region', { name: 'Problèmes du workflow' });
    await expect(issues.getByRole('heading', { name: 'Étape jamais utilisée' })).toBeVisible();
    await expect(issues.getByText(/Aucun chemin ne mène à l'étape .*Étape orpheline/)).toBeVisible();
    await expect(page.getByText('Publication impossible : Corrigez les problèmes signalés avant de publier.')).toBeVisible();
    await expect(editorToolbar(page).getByRole('button', { name: 'Publier', exact: true })).toBeDisabled();

    // « Aller à l'étape » sélectionne l'étape fautive dans le panneau de propriétés.
    await issues.getByRole('button', { name: 'Aller à l’étape « Étape orpheline »' }).click();
    await expect(page.getByRole('region', { name: 'Propriétés de l’étape' }).getByLabel('Nom de l’étape')).toHaveValue('Étape orpheline');

    const refused = await api.raw.post(`/workflows/definitions/${definition.wfDefinitionId}/publish`, {});
    expect(refused.status()).toBe(422);
    const body = (await refused.json()) as { issues?: Array<{ code: string; stepKey?: string }> };
    expect(body.issues?.some((i) => i.code === 'UNREACHABLE_STEP' && i.stepKey === 'orpheline')).toBe(true);
  });

  test('WF-18 « Vérifier » un brouillon correct annonce qu’il est publiable', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-18 Vérifier'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    const verified = page.waitForResponse((r) => /\/api\/workflows\/definitions\/\d+\/validate$/.test(r.url()));
    await editorToolbar(page).getByRole('button', { name: 'Vérifier', exact: true }).click();
    expect((await verified).status()).toBe(200);
    await expect(toast(page, 'Vérification réussie : aucun problème, le workflow peut être publié.')).toBeVisible();
  });

  test('WF-19 Nom d’étape vide : l’enregistrement est bloqué avant l’envoi, avec une explication', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-19 Nom vide'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    await showListView(page);
    await outlineStep(page, 'Saisie de la demande').getByRole('button', { name: /^Étape « Saisie de la demande »/ }).click();
    const panel = page.getByRole('region', { name: 'Propriétés de l’étape' });
    await panel.getByLabel('Nom de l’étape').fill('');
    await expect(panel.getByText('Le nom de l’étape est obligatoire.')).toBeVisible();

    let draftCalls = 0;
    page.on('request', (r) => {
      if (/\/api\/workflows\/definitions\/\d+\/draft$/.test(r.url()) && r.method() === 'PUT') draftCalls += 1;
    });
    await editorToolbar(page).getByRole('button', { name: 'Enregistrer le brouillon' }).click();
    await expect(toast(page, /^Enregistrement impossible, complétez d’abord : /)).toBeVisible();
    expect(draftCalls).toBe(0);
    const draft = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
    expect(draft.graph.steps[0]?.name).toBe('Saisie de la demande');
  });

  test('WF-20 Version publiée en lecture seule ; « Créer un brouillon à partir de cette version » ouvre la version 2', async ({
    page,
    api,
    uniq,
  }) => {
    const { definition } = await createPublishedDefinition(api, { name: uniq('WF-20 Immuable'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    await expect(page.getByText('Version en lecture seule')).toBeVisible();
    await expect(editorToolbar(page).getByRole('button', { name: 'Enregistrer le brouillon' })).toBeDisabled();
    await expect(paletteButton(page, 'Validation')).toBeDisabled();

    await editorToolbar(page).getByRole('button', { name: 'Plus' }).click();
    const created = page.waitForResponse((r) => /\/api\/workflows\/definitions\/\d+\/draft$/.test(r.url()) && r.request().method() === 'PUT');
    await page.getByRole('menuitem', { name: 'Créer un brouillon à partir de cette version' }).click();
    expect((await created).status()).toBe(200);
    await expect(toast(page, 'Brouillon (version n° 2) créé à partir de la version n° 1.')).toBeVisible();
    await expect(paletteButton(page, 'Validation')).toBeEnabled();

    const versions = page.getByRole('region', { name: 'Versions' });
    await expect(versions.getByText('Version n° 1')).toBeVisible();
    await expect(versions.getByText('Version n° 2')).toBeVisible();
    const detail = await api.get<DefinitionDetail>(`/workflows/definitions/${definition.wfDefinitionId}`);
    expect(detail.versions.map((v) => v.versionNumber).sort()).toEqual([1, 2]);
  });

  test('WF-21 Quitter l’éditeur avec des modifications non enregistrées demande confirmation', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-21 Sortie'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    await paletteButton(page, 'Checklist').click();

    await page.locator('.ant-breadcrumb').getByRole('link', { name: 'Conception des workflows' }).click();
    const confirm = confirmDialog(page, 'Quitter sans enregistrer ?');
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: 'Rester', exact: true }).click();
    // L'éditeur reporte la version ouverte dans l'URL (`?version=n`, EditorView.tsx setUrlVersion).
    await expect(page).toHaveURL(new RegExp(`/workflows/conception/${definition.wfDefinitionId}(\\?version=1)?$`));

    await page.locator('.ant-breadcrumb').getByRole('link', { name: 'Conception des workflows' }).click();
    await confirmDialog(page, 'Quitter sans enregistrer ?').getByRole('button', { name: 'Quitter sans enregistrer' }).click();
    await expect(page).toHaveURL(/\/workflows\/conception$/);
    const draft = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
    expect(draft.graph.steps).toHaveLength(1);
  });

  test('WF-25 Vue liste : supprimer une transition puis une étape, enregistrer', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-25 Suppression'), graph: twoStepGraph(true) });
    await gotoEditor(page, definition.wfDefinitionId);
    await showListView(page);

    await outlineStep(page, 'Début').getByRole('button', { name: 'Supprimer la transition vers Contrôle' }).click();
    await expect(page.getByRole('heading', { name: 'Étape jamais utilisée' })).toBeVisible();
    await expect(editorToolbar(page).getByRole('button', { name: 'Publier', exact: true })).toBeDisabled();

    await outlineStep(page, 'Contrôle').getByRole('button', { name: 'Supprimer l’étape « Contrôle »' }).click();
    await page.getByRole('tooltip').getByRole('button', { name: 'Supprimer', exact: true }).click();
    await expect(outlineStep(page, 'Contrôle')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Étape jamais utilisée' })).toHaveCount(0);

    await saveDraft(page);
    const draft = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
    expect(draft.graph.steps.map((s) => s.key)).toEqual(['debut']);
    expect(draft.graph.steps[0]?.next ?? []).toEqual([]);
  });

  test('WF-26 Ctrl+S enregistre le brouillon ; les modifications survivent au rechargement', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-26 Raccourci'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    await showListView(page);
    await outlineStep(page, 'Saisie de la demande').getByRole('button', { name: /^Étape « Saisie de la demande »/ }).click();
    await page.getByRole('region', { name: 'Propriétés de l’étape' }).getByLabel('Nom de l’étape').fill('Demande initiale');

    const saved = page.waitForResponse((r) => /\/api\/workflows\/definitions\/\d+\/draft$/.test(r.url()) && r.request().method() === 'PUT');
    await page.keyboard.press('Control+s');
    expect((await saved).status()).toBe(200);
    await expect(page.getByText(/^Brouillon enregistré à \d{2}:\d{2}\.$/)).toBeVisible();

    await gotoEditor(page, definition.wfDefinitionId);
    await showListView(page);
    await expect(outlineStep(page, 'Demande initiale')).toBeVisible();
  });

  test('WF-27 La dernière étape d’un workflow ne peut pas être supprimée', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-27 Dernière'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    await showListView(page);
    await expect(
      outlineStep(page, 'Saisie de la demande').getByRole('button', { name: 'Supprimer l’étape « Saisie de la demande »' }),
    ).toBeDisabled();
  });

  test('WF-28 Canevas : sélectionner une transition au clavier puis la supprimer', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-28 Clavier'), graph: twoStepGraph(true) });
    await gotoEditor(page, definition.wfDefinitionId);
    const edge = page.locator('[aria-label^="Transition de « Début » vers « Contrôle »"]');
    await expect(edge).toHaveCount(1);
    await edge.focus();
    await edge.press('Enter');
    await page.keyboard.press('Delete');
    await expect(edge).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Étape jamais utilisée' })).toBeVisible();

    await saveDraft(page);
    const draft = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
    expect(draft.graph.steps.find((s) => s.key === 'debut')?.next ?? []).toEqual([]);
  });

  test('WF-29 Escalade : incomplète, elle est signalée ; sans délai, la publication est refusée (422)', async ({ page, api, uniq }) => {
    const { definition } = await createDefinition(api, { name: uniq('WF-29 Escalade'), graph: singleFormGraph() });
    await gotoEditor(page, definition.wfDefinitionId);
    await showListView(page);
    await outlineStep(page, 'Saisie de la demande').getByRole('button', { name: /^Étape « Saisie de la demande »/ }).click();
    const panel = page.getByRole('region', { name: 'Propriétés de l’étape' });
    await panel.getByRole('switch', { name: 'Escalader si l’échéance est dépassée' }).click();
    await expect(
      panel.getByText('Escalade incomplète : elle ne sera enregistrée qu’une fois la cible et le délai renseignés'),
    ).toBeVisible();

    const graph = singleFormGraph();
    const step = graph.steps[0]!;
    step.dueInHours = 1;
    step.config = { ...step.config, escalation: { assignee: { kind: 'user', id: await adminUserGroupId(api) } } };
    await updateDraft(api, definition.wfDefinitionId, { graph });
    const refused = await api.raw.post(`/workflows/definitions/${definition.wfDefinitionId}/publish`, {});
    expect(refused.status()).toBe(422);
    const body = (await refused.json()) as { issues?: Array<{ code: string; stepKey?: string }> };
    expect(body.issues).toContainEqual(expect.objectContaining({ code: 'ESCALATION_INVALID', stepKey: 'saisie' }));
  });

  test('WF-22 Concepteur non administrateur : ni lien « Outils autorisés », ni marquage faible risque ; API 403', async ({
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    const designer = await createWfUser(api, { prefix: uniq('wf22-concepteur'), menus: [WF_MENUS.design] });
    const { definition } = await createDefinition(api, { name: uniq('WF-22 Concepteur'), graph: singleFormGraph() });
    const asDesigner = await apiAs(designer.username, designer.password);
    expect((await asDesigner.raw.post(`/workflows/definitions/${definition.wfDefinitionId}/low-risk`, { isLowRisk: true })).status()).toBe(403);
    expect((await asDesigner.raw.get(`/workflows/agents/definitions/${definition.wfDefinitionId}/tool-grants`)).status()).toBe(403);

    const s = await openSessionAs(browser, loginAs, designer);
    try {
      await gotoEditor(s.page, definition.wfDefinitionId);
      await expect(editorToolbar(s.page).getByRole('link', { name: 'Outils autorisés' })).toHaveCount(0);
      await expect(s.page.getByRole('switch', { name: 'Workflow à faible risque' })).toHaveCount(0);
      // Le concepteur peut tout de même enregistrer et vérifier son brouillon.
      await expect(editorToolbar(s.page).getByRole('button', { name: 'Vérifier', exact: true })).toBeEnabled();
    } finally {
      await s.close();
    }
  });

  test('WF-90 Tout à la souris : ajouter, déposer, relier, supprimer, renommer, enregistrer, publier, relire à l’identique', async ({
    page,
    api,
    uniq,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1600, height: 950 });
    const { definition } = await createDefinition(api, { name: uniq('WF-90 Souris'), graph: singleFormGraph() });
    const versionPath = `/workflows/definitions/${definition.wfDefinitionId}/versions/1`;
    await gotoEditor(page, definition.wfDefinitionId);
    const nodes = page.locator('.react-flow__node');
    const panel = page.getByRole('region', { name: 'Propriétés de l’étape' });

    // Ajout par clic dans la palette, puis par glisser-déposer sur le canevas.
    await paletteButton(page, 'Validation').click();
    await expect(nodes).toHaveCount(2);
    await fitCanvas(page);
    await paletteButton(page, 'Checklist').dragTo(page.locator('.react-flow__pane'), { targetPosition: { x: 80, y: 60 } });
    await expect(nodes).toHaveCount(3);
    await paletteButton(page, 'Checklist').click();
    await paletteButton(page, 'Affectation').click();
    await expect(nodes).toHaveCount(5);
    await fitCanvas(page);
    // Deux étapes homonymes ne se distinguent pas à l'écran : la seconde est renommée.
    await page.locator('.react-flow__node[data-id="checklist_2"]').click();
    await panel.getByLabel('Nom de l’étape').fill('Archivage');

    // Liaisons à la souris.
    await connectWithMouse(page, 'saisie', 'validation');
    await expect(canvasEdge(page, 'Saisie de la demande', 'Validation')).toHaveCount(1);
    await connectWithMouse(page, 'validation', 'checklist');
    await connectWithMouse(page, 'validation', 'checklist_2');
    await connectWithMouse(page, 'saisie', 'affectation');
    await expect(page.locator('.react-flow__edge')).toHaveCount(4);
    await fitCanvas(page);

    // Condition qui lit le résultat de l'étape « Validation » par sa clé.
    await clickEdge(page, 'Validation', 'Checklist');
    const edgePanel = page.getByRole('region', { name: 'Propriétés de la transition' });
    await edgePanel.getByRole('switch', { name: 'Conditionnelle' }).click();
    await edgePanel.getByLabel('Champ du contexte').fill('steps.validation.approved');
    await edgePanel.getByLabel('Valeur', { exact: true }).fill('false');
    await edgePanel.getByLabel('Libellé de la transition').fill('À corriger');

    // Suppression d'une transition puis d'une étape, par les boutons du panneau.
    await clickEdge(page, 'Saisie de la demande', 'Affectation');
    await edgePanel.getByRole('button', { name: 'Supprimer la transition' }).click();
    await page.getByRole('tooltip').getByRole('button', { name: 'Supprimer', exact: true }).click();
    await expect(page.locator('.react-flow__edge')).toHaveCount(3);
    await fitCanvas(page); // l'étape déliée change de place
    await page.locator('.react-flow__node[data-id="affectation"]').click({ position: { x: 24, y: 12 } });
    await panel.getByRole('button', { name: 'Supprimer l’étape' }).click();
    await page.getByRole('tooltip').getByRole('button', { name: 'Supprimer', exact: true }).click();
    await expect(nodes).toHaveCount(4);

    // Renommage (nom et clé technique) : la condition suit la nouvelle clé.
    await page.locator('.react-flow__node[data-id="validation"]').click();
    await panel.getByLabel('Nom de l’étape').fill('Contrôle hiérarchique');
    await panel.getByText('Détails techniques', { exact: true }).click();
    await panel.getByLabel('Clé technique').fill('controle_hierarchique');
    await panel.getByLabel('Clé technique').press('Enter');
    await expect(page.locator('.react-flow__node[data-id="controle_hierarchique"]')).toContainText('Contrôle hiérarchique');
    await expect(page.locator('.react-flow__edge')).toHaveCount(3);
    await fitCanvas(page);
    await clickEdge(page, 'Contrôle hiérarchique', 'Checklist');
    await expect(edgePanel.getByLabel('Champ du contexte')).toHaveValue('steps.controle_hierarchique.approved');
    // « last.approved », « last.choice » : exemples de chemins proposés au concepteur, pas des clés de traduction.
    await page.evaluate(() => window.scrollTo(0, 0));
    await inspecterEcran(page, 'WF-90 éditeur graphique', { ignorer: [/^last\.(approved|choice)$/] });

    await saveDraft(page);
    const saved = await api.get<WfDefinitionVersionDto>(versionPath);
    expect(saved.graph.steps.map((s) => s.key).sort()).toEqual(['checklist', 'checklist_2', 'controle_hierarchique', 'saisie']);
    const controle = saved.graph.steps.find((s) => s.key === 'controle_hierarchique')!;
    expect(controle.name).toBe('Contrôle hiérarchique');
    expect(controle.next).toEqual([
      { to: 'checklist', label: 'À corriger', condition: { field: 'steps.controle_hierarchique.approved', op: 'eq', value: false } },
      expect.objectContaining({ to: 'checklist_2' }),
    ]);
    expect(saved.graph.steps.find((s) => s.key === 'saisie')?.next?.map((e) => e.to)).toEqual(['controle_hierarchique']);

    await publishFromEditor(page, 1);
    await page.reload();
    await expect(page.getByText('Version en lecture seule')).toBeVisible();
    await expect(nodes).toHaveCount(4);
    await expect(page.locator('.react-flow__edge')).toHaveCount(3);
    for (const [from, to] of [
      ['Saisie de la demande', 'Contrôle hiérarchique'],
      ['Contrôle hiérarchique', 'Checklist'],
    ] as const) {
      await expect(canvasEdge(page, from, to).first()).toBeVisible();
    }
    await fitCanvas(page);
    await clickEdge(page, 'Contrôle hiérarchique', 'Checklist');
    await expect(edgePanel.getByLabel('Champ du contexte')).toHaveValue('steps.controle_hierarchique.approved');
    await expect(edgePanel.getByLabel('Libellé de la transition')).toHaveValue('À corriger');
    await expect(edgePanel.getByLabel('Valeur', { exact: true })).toHaveValue('false');
    const published = await api.get<WfDefinitionVersionDto>(versionPath);
    expect(published.graph).toEqual(saved.graph);
  });

});
