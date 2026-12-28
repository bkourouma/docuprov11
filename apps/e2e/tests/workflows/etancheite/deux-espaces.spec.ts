// Docu-Flow : étanchéité entre deux clients (WF-87). Listes, fiches, définition, boîte et minuteries retenues d'un
// client sont invisibles d'un autre ; ses plafonds et son arrêt d'urgence sont sans effet ailleurs.

import { test, expect } from '../../../fixtures';
import { agentGraph, getBudget, setEmergencyStop } from '../_helpers/agents';
import { sql, sqlId } from '../_helpers/db';
import {
  createPublishedDefinition,
  findInboxEntry,
  getInstance,
  launchInstance,
  listInbox,
  singleFormGraph,
} from '../_helpers/wf-api';
import { eventJournal, gotoInstance } from '../_helpers/ui';

test.describe('Docu-Flow : étanchéité entre deux clients', () => {
  test('WF-87 Définition, instance, boîte et minuterie retenue d’un client sont introuvables depuis un autre', async ({
    newTenant,
    apiAs,
    secondApi,
    openPage,
    uniq,
  }) => {
    const tenant = await newTenant();
    const admin = await apiAs(tenant.admin.username, tenant.admin.password);
    const name = uniq('WF-87 Confidentiel');
    const graph = singleFormGraph();
    graph.steps[0]!.dueInHours = 1;
    const { definition } = await createPublishedDefinition(admin, { name, graph });
    const instance = await launchInstance(admin, definition.wfDefinitionId);
    const entry = await findInboxEntry(admin, instance.wfInstanceId, 'saisie');
    // Minuterie placée en retenue directement en base (le parcours réel de retenue est couvert par WF-88).
    sql(
      `UPDATE wf_timer SET payload = coalesce(payload, '{}'::jsonb) || '{"heldForValidation": true}'::jsonb WHERE tenant_id = ${sqlId(tenant.tenantId)}`,
    );
    const held = await admin.get<{ items: Array<{ timerId: string }> }>(`workflows/instances/${instance.wfInstanceId}/held-timers`);
    expect(held.items).toHaveLength(1);
    const timerId = held.items[0]!.timerId;

    const definitionId = definition.wfDefinitionId;
    const instanceId = instance.wfInstanceId;
    for (const path of [
      `workflows/definitions/${definitionId}`,
      `workflows/definitions/${definitionId}/versions/1`,
      `workflows/instances/${instanceId}`,
      `workflows/instances/${instanceId}/held-timers`,
    ]) {
      expect((await secondApi.raw.get(path)).status(), path).toBe(404);
    }
    for (const [path, body] of [
      [`workflows/instances/${instanceId}/held-timers/${timerId}/release`, {}],
      [`workflows/instances/${instanceId}/cancel`, {}],
      [`workflows/inbox/${entry.item.wfInboxItemId}/claim`, {}],
      [`workflows/inbox/${entry.item.wfInboxItemId}/complete`, { result: {} }],
    ] as const) {
      expect((await secondApi.raw.post(path, body)).status(), path).toBe(404);
    }
    // Lancer la définition d'un autre client : même réponse que pour une définition qui n'existe pas.
    const launch = async (id: number) => {
      const res = await secondApi.raw.post('workflows/instances', { definitionId: id });
      return { status: res.status(), message: ((await res.json()) as { message?: string }).message };
    };
    const foreign = await launch(definitionId);
    expect(foreign.status).toBeGreaterThanOrEqual(400);
    expect(foreign).toEqual(await launch(999_999_999));
    const lists = JSON.stringify([
      await secondApi.get('workflows/definitions?limit=100'),
      await secondApi.get('workflows/instances?limit=100'),
      await listInbox(secondApi),
    ]);
    expect(lists).not.toContain(name);

    // À l'écran, depuis l'autre client.
    const page = await openPage({ as: 'second' });
    for (const path of ['/workflows/conception', '/workflows/administration', '/workflows/instances', '/workflows/boite', '/workflows/lancer']) {
      const loaded = page.waitForResponse((r) => /\/api\/workflows\//.test(r.url()) && r.request().method() === 'GET');
      await page.goto(path);
      await loaded;
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expect(page.getByText(name)).toHaveCount(0);
    }
    await page.goto(`/workflows/instances/${instanceId}`);
    await expect(page.getByText('Instance introuvable ou hors de votre périmètre.')).toBeVisible();
    await page.goto(`/workflows/conception/${definitionId}`);
    await expect(page.getByText(/introuvable/i).first()).toBeVisible();
    await expect(page.getByText(name)).toHaveCount(0);

    // Rien n'a bougé chez le propriétaire.
    const detail = await getInstance(admin, instanceId);
    expect(detail.events.map((e) => e.eventType)).not.toContain('timer.released');
  });

  test('WF-87 Arrêt d’urgence et plafond global d’un client : sans effet sur les agents d’un autre', async ({
    newTenant,
    apiAs,
    openPage,
    ai,
  }) => {
    const stopped = await newTenant();
    const free = await newTenant();
    const stoppedAdmin = await apiAs(stopped.admin.username, stopped.admin.password);
    const freeAdmin = await apiAs(free.admin.username, free.admin.password);
    await ai.enable(stopped);
    await ai.enable(free);
    ai.respond({ type: 'final', result: { suite: 'Classer' }, explanation: 'Dossier à classer.', confidence: 0.95 });

    await stoppedAdmin.put('workflows/agents/budget', { definitionId: null, capAmount: 0, currency: 'EUR' });
    await setEmergencyStop(stoppedAdmin, null, true, 'Essai d’étanchéité');
    expect((await getBudget(freeAdmin)).global.emergencyStop).toBe(false);
    expect((await getBudget(freeAdmin)).global.capAmount).toBeNull();

    const run = async (admin: typeof freeAdmin) => {
      const { definition } = await createPublishedDefinition(admin, { name: 'WF-87 Agent', graph: agentGraph() });
      const instance = await launchInstance(admin, definition.wfDefinitionId);
      return { instance, entry: await findInboxEntry(admin, instance.wfInstanceId, 'analyse') };
    };
    const blocked = await run(stoppedAdmin);
    expect(blocked.entry.item.kind).toBe(0);
    expect(ai.requests).toHaveLength(0);
    const working = await run(freeAdmin);
    expect(working.entry.item.kind).toBe(1);
    expect(ai.requests.length).toBeGreaterThan(0);

    const page = await openPage({ as: stopped });
    await gotoInstance(page, blocked.instance.wfInstanceId);
    await expect(eventJournal(page).getByText(/Arrêt d'urgence global actif/)).toBeVisible();
    await page.goto('/workflows/administration/plafonds');
    await expect(page.getByText('Arrêt global : actif')).toBeVisible();
    const other = await openPage({ as: free, path: '/workflows/administration/plafonds' });
    await expect(other.getByText('Arrêt global : inactif')).toBeVisible();
  });
});
