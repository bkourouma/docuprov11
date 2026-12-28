// Docu-Flow : un brouillon déjà enregistré avec des valeurs hors bornes (antérieur à la borne) reste ouvrable et
// corrigeable dans l'éditeur. La valeur est écrite dans la base jetable de la pile : l'API la refuserait.

import { test, expect } from '../../../fixtures';
import { createDefinition, type WfDefinitionVersionDto } from '../_helpers/wf-api';
import { sql, sqlId } from '../_helpers/db';
import { editorToolbar, gotoEditor } from '../_helpers/ui';

test('WF-96 Bornes du graphe : un brouillon enregistré hors bornes s’ouvre, l’erreur est sur le champ, la correction s’enregistre', async ({
  page,
  api,
  uniq,
}) => {
  const { definition } = await createDefinition(api, {
    name: uniq('Bornes du graphe'),
    graph: {
      schemaVersion: 1,
      start: 'saisie',
      steps: [
        { key: 'saisie', name: 'Saisie', type: 'formulaire', assignee: { kind: 'initiator' }, next: [{ to: 'analyse' }] },
        { key: 'analyse', name: 'Analyse', type: 'agent', agent: { objective: 'Résumer la demande', tools: [] }, next: [] },
      ],
    },
  });
  const id = sqlId(definition.wfDefinitionId);
  sql(
    `UPDATE wf_definition_version SET graph = jsonb_set(jsonb_set(graph, '{steps,0,reminderAfterHours}', '90000'), ` +
      `'{steps,1,agent,maxCostPerRun}', '20000000000') WHERE definition_id = ${id}`,
  );

  await gotoEditor(page, definition.wfDefinitionId);
  const issues = page.getByRole('region', { name: 'Problèmes du workflow' });
  await expect(issues.getByText(/le délai de relance doit être un nombre entier d'heures compris entre 1 et 8760/)).toBeVisible();
  await expect(issues.getByText(/le coût maximal par exécution .*compris entre 0 et 9999999999/)).toBeVisible();

  await page.locator('.react-flow__node[data-id="saisie"]').click();
  const reminder = page.getByRole('spinbutton', { name: 'Relance (heures)' });
  await expect(reminder).toHaveValue('90000');
  await expect(reminder).toHaveAttribute('aria-invalid', 'true');
  await expect(reminder).toHaveAccessibleDescription(/nombre entier d’heures entre 1 et 8760/);
  await reminder.fill('24');
  await expect(reminder).not.toHaveAttribute('aria-invalid', 'true');

  await page.locator('.react-flow__node[data-id="analyse"]').click();
  const cost = page.getByRole('spinbutton', { name: 'Coût maximal par exécution' });
  await expect(cost).toBeVisible();
  await expect(cost).toHaveAttribute('aria-invalid', 'true');
  await expect(cost).toHaveAccessibleDescription(/Indiquez un coût entre 0 et 9\s999\s999\s999\./);
  await cost.fill('2');
  await expect(cost).not.toHaveAttribute('aria-invalid', 'true');
  await expect(issues.getByText(/le délai de relance|le coût maximal/)).toHaveCount(0);

  const saved = page.waitForResponse((r) => /\/draft$/.test(r.url()) && r.request().method() === 'PUT');
  await editorToolbar(page).getByRole('button', { name: 'Enregistrer le brouillon' }).click();
  expect((await saved).status()).toBe(200);
  const draft = await api.get<WfDefinitionVersionDto>(`/workflows/definitions/${definition.wfDefinitionId}/versions/1`);
  expect(draft.graph.steps[0]?.reminderAfterHours).toBe(24);
  expect(draft.graph.steps[1]?.agent?.maxCostPerRun).toBe(2);
});
