// Docu-Flow : étapes IA réelles avec le serveur IA simulé, sur un client propre à chaque test (WF-91 à WF-94).
// Réponse valide, réponse illisible, panne, plafond de coût : ce que voit l'utilisateur, et aucune instance bloquée.

import type { Page } from '@playwright/test';
import { test, expect, inspecterEcran, type ApiClient, type TestTenant } from '../../../fixtures';
import { agentGraph, setWorkflowBudget } from '../_helpers/agents';
import {
  WF_INSTANCE_STATUS,
  completeItem,
  createPublishedDefinition,
  findInboxEntry,
  getInstance,
  launchInstance,
  waitForInstanceStatus,
  type WfGraph,
} from '../_helpers/wf-api';
import { eventJournal, gotoInbox, gotoInstance, openInboxItem, toast } from '../_helpers/ui';

/** Ni code d'erreur, ni identifiant technique, ni trace dans le texte lu par l'utilisateur. */
const RAW_CODE =
  /\b(provider_error|invalid_output|budget_exceeded\w*|ai_disabled|max_steps|tool_denied|timeout|stopped|wait|undefined|null)\b|Error:|panne simulée|\{"/;

async function launchAgent(admin: ApiClient, name: string) {
  const { definition } = await createPublishedDefinition(admin, { name, graph: agentGraph() });
  const instance = await launchInstance(admin, definition.wfDefinitionId);
  return { definition, instance };
}

/** La tâche est revenue à un humain : journal lisible, tâche terminable à l'écran, instance menée à son terme. */
async function expectHumanFallback(
  page: Page,
  admin: ApiClient,
  instanceId: string,
  name: string,
  reason: RegExp,
): Promise<void> {
  const entry = await findInboxEntry(admin, instanceId, 'analyse');
  expect(entry.item.kind).toBe(0);
  await gotoInstance(page, instanceId);
  const journal = eventJournal(page);
  await expect(journal.getByText('a confié la décision à un humain')).toBeVisible();
  await expect(journal.getByText(reason)).toBeVisible();
  await expect(journal).not.toContainText(RAW_CODE);
  await expect(journal).not.toContainText('Avis de l’agent');

  await gotoInbox(page);
  const drawer = await openInboxItem(page, entry.item.title, name);
  await expect(drawer.getByRole('button', { name: 'Terminer', exact: true })).toBeEnabled();
  await expect(drawer).not.toContainText(RAW_CODE);
  await completeItem(admin, entry.item.wfInboxItemId, { suite: 'Traité à la main' });
  await waitForInstanceStatus(admin, instanceId, WF_INSTANCE_STATUS.completed);
}

test.describe('Docu-Flow : étapes IA', () => {
  let tenant: TestTenant;
  let admin: ApiClient;

  test.beforeEach(async ({ newTenant, apiAs, ai }) => {
    tenant = await newTenant();
    admin = await apiAs(tenant.admin.username, tenant.admin.password);
    await ai.enable(tenant);
  });

  test('WF-91 Réponse valide : proposition expliquée, acceptée à l’écran, instance terminée', async ({ ai, openPage }) => {
    ai.respond({
      type: 'final',
      result: { suite: 'Transmettre au service des achats' },
      explanation: 'Le dossier est complet : la demande relève du service des achats.',
      confidence: 0.94,
    });
    const name = 'WF-91 Tri des demandes';
    const { instance } = await launchAgent(admin, name);
    const entry = await findInboxEntry(admin, instance.wfInstanceId, 'analyse');
    expect(entry.item.kind).toBe(1);

    const page = await openPage({ as: tenant });
    await gotoInbox(page);
    const drawer = await openInboxItem(page, entry.item.title, name);
    await expect(drawer.getByRole('heading', { name: 'Ce que l’agent propose et pourquoi' })).toBeVisible();
    await expect(drawer.getByText('Le dossier est complet : la demande relève du service des achats.')).toBeVisible();
    await expect(drawer.locator('.wfb-proposal')).toHaveText('suite : Transmettre au service des achats');
    // Les codes internes de l'agent restent repliés sous « Détails techniques ».
    await expect(drawer).not.toContainText('suggestion_only', { useInnerText: true });
    await expect(drawer).not.toContainText(RAW_CODE, { useInnerText: true });
    await inspecterEcran(page, 'WF-91 tâche avec proposition IA');
    await drawer.getByRole('button', { name: 'Accepter la proposition' }).click();
    await expect(toast(page, 'Proposition acceptée.')).toBeVisible();
    await waitForInstanceStatus(admin, instance.wfInstanceId, WF_INSTANCE_STATUS.completed);
  });

  test('WF-92 Réponse illisible du modèle : expliquée en clair, la tâche revient à un humain', async ({ ai, openPage }) => {
    ai.respond('<html>ceci n’est pas la réponse attendue</html>');
    const name = 'WF-92 Réponse illisible';
    const { instance } = await launchAgent(admin, name);
    const page = await openPage({ as: tenant });
    await expectHumanFallback(page, admin, instance.wfInstanceId, name, /Réponse du modèle refusée \(format non conforme\)/);
    expect(ai.requests.length).toBeGreaterThan(0);
  });

  test('WF-93 Panne du service d’IA : expliquée en clair, la tâche revient à un humain', async ({ ai, openPage }) => {
    ai.fail(503);
    const name = 'WF-93 Panne IA';
    const { instance } = await launchAgent(admin, name);
    const page = await openPage({ as: tenant });
    await expectHumanFallback(page, admin, instance.wfInstanceId, name, /Le service d'IA n'a pas pu répondre/);
    expect(ai.requests.length).toBeGreaterThan(0);
  });

  test('WF-94 Plafond de coût atteint : aucun appel au modèle, la tâche revient à un humain', async ({ ai, openPage }) => {
    const name = 'WF-94 Plafond atteint';
    const { definition } = await createPublishedDefinition(admin, { name, graph: agentGraph() });
    await setWorkflowBudget(admin, definition.wfDefinitionId, { capAmount: 0, currency: 'EUR' });
    const instance = await launchInstance(admin, definition.wfDefinitionId);
    const page = await openPage({ as: tenant });
    await expectHumanFallback(page, admin, instance.wfInstanceId, name, /Plafond de coût du workflow atteint/);
    expect(ai.requests).toHaveLength(0);
  });

  test('WF-95 Étape de génération, IA en panne : la tâche reste à traiter à la main', async ({ ai, openPage }) => {
    ai.fail(503);
    const name = 'WF-95 Génération en panne';
    const graph: WfGraph = {
      schemaVersion: 1,
      start: 'redaction',
      steps: [{ key: 'redaction', name: 'Rédaction de la réponse', type: 'generation', assignee: { kind: 'initiator' }, next: [] }],
    };
    const { definition } = await createPublishedDefinition(admin, { name, graph });
    const instance = await launchInstance(admin, definition.wfDefinitionId, {
      context: { templateId: 'modele-inexistant', instruction: 'Répondre à la demande.' },
    });
    const entry = await findInboxEntry(admin, instance.wfInstanceId, 'redaction');
    expect(entry.item.kind).toBe(0);
    const page = await openPage({ as: tenant });
    await gotoInbox(page);
    const drawer = await openInboxItem(page, entry.item.title, name);
    await expect(drawer.getByRole('button', { name: 'Terminer', exact: true })).toBeEnabled();
    await expect(drawer).not.toContainText(RAW_CODE);
    await completeItem(admin, entry.item.wfInboxItemId, { content: 'Réponse rédigée à la main.' });
    await waitForInstanceStatus(admin, instance.wfInstanceId, WF_INSTANCE_STATUS.completed);
    expect((await getInstance(admin, instance.wfInstanceId)).instance.errorMessage).toBeNull();
  });
});
