// Docu-Flow : parcours de bout en bout (scénarios WF-01 à WF-04, docs/e2e/scenarios-workflows.md).
//
// Acteurs (créés par test, avec uniq()) :
// - l'administrateur (fixture `page`/`api`) conçoit et publie ;
// - le lanceur (menu « Lancer ») lance, saisit et corrige ;
// - deux valideurs SANS menu Docu-Flow : la boîte n'exige aucun menu, l'assignation suffit
//   (docs/workflow-moteur.md section 5).
// Graphe : approvalCircuitGraph (saisie -> validation -> visa, voie de correction sur refus).

import { test, expect } from '../../../fixtures';
import {
  WF_INSTANCE_STATUS,
  delegateItem,
  WF_MENUS,
  WF_TASK_STATUS,
  approvalCircuitGraph,
  createDefinition,
  createPublishedDefinition,
  findInboxEntry,
  getInstance,
  completeItem,
  launchInstance,
  listInbox,
  rejectItem,
  waitForInstanceStatus,
} from '../_helpers/wf-api';
import { createWfUser } from '../_helpers/users';
import { openSessionAs } from '../_helpers/session';
import {
  checkRadioButton,
  delegateFromDrawer,
  eventJournal,
  gotoEditor,
  gotoInbox,
  gotoInstance,
  inboxCard,
  instanceFact,
  openCompleteForm,
  openInboxItem,
  publishFromEditor,
  rejectFromDrawer,
  stepsTimeline,
  submitApproval,
  submitForm,
  toast,
} from '../_helpers/ui';

test.describe('Docu-Flow : parcours de bout en bout', () => {
  test('WF-01 Concevoir, publier, lancer, traiter à deux valideurs avec renvoi en correction, suivre jusqu’au terme', async ({
    page,
    api,
    browser,
    loginAs,
    uniq,
  }) => {
    test.slow(); // trois sessions, une douzaine d'écrans
    const launcher = await createWfUser(api, { prefix: uniq('wf01-lanceur'), menus: [WF_MENUS.launch] });
    const v1 = await createWfUser(api, { prefix: uniq('wf01-valideur1'), menus: [] });
    const v2 = await createWfUser(api, { prefix: uniq('wf01-valideur2'), menus: [] });
    const name = uniq('WF-01 Demande d’achat');

    // 1. Conception : définition créée par l'API (brouillon), publiée PAR L'ÉCRAN.
    const created = await createDefinition(api, {
      name,
      description: 'Parcours E2E : saisie, validation, correction, visa.',
      graph: approvalCircuitGraph({
        validator: { kind: 'user', id: v1.userGroupId },
        secondValidator: { kind: 'user', id: v2.userGroupId },
      }),
    });
    const definitionId = created.definition.wfDefinitionId;
    await gotoEditor(page, definitionId);
    await publishFromEditor(page, 1, 'Première version (E2E)');
    // Version publiée = lecture seule : le palette signale la lecture seule.
    await expect(page.getByText('Version en lecture seule')).toBeVisible();

    // 2. Lancement par l'écran (lanceur).
    const l = await openSessionAs(browser, loginAs, launcher);
    const v1s = await openSessionAs(browser, loginAs, v1);
    const v2s = await openSessionAs(browser, loginAs, v2);
    try {
      await l.page.goto('/workflows/lancer');
      await l.page.getByRole('button', { name: `Lancer le workflow ${name}` }).click();
      const modal = l.page.getByRole('dialog', { name: `Lancer « ${name} »` });
      await expect(modal).toBeVisible();
      await modal.getByRole('button', { name: 'Lancer', exact: true }).click();
      await expect(toast(l.page, 'Workflow lancé.')).toBeVisible();
      await expect(l.page).toHaveURL(/\/workflows\/instances\/\d+$/);
      const instanceId = l.page.url().split('/').pop() as string;

      // 3. Saisie par le lanceur (sans menu conception : formulaire générique nom / valeur).
      await gotoInbox(l.page);
      let drawer = await openInboxItem(l.page, 'Saisie de la demande', name);
      await submitForm(l.page, drawer, { objet: 'Achat de 3 scanners', montant: '1200' }, 'generic');

      // 4. Premier valideur : refus => renvoi en correction (voie conditionnée last.approved = false).
      await gotoInbox(v1s.page);
      drawer = await openInboxItem(v1s.page, 'Validation du responsable', name);
      await rejectFromDrawer(v1s.page, drawer, 'Merci de préciser le fournisseur.');
      await expect(v1s.page.getByRole('button', { name: /^Validation du responsable, Workflow / })).toHaveCount(0);

      // 5. Correction par le lanceur.
      await gotoInbox(l.page);
      drawer = await openInboxItem(l.page, 'Correction de la demande', name);
      await submitForm(l.page, drawer, { objet: 'Achat de 3 scanners (fournisseur X)', montant: '1200' }, 'generic');

      // 6. Premier valideur : second passage, approuvé.
      await gotoInbox(v1s.page);
      drawer = await openInboxItem(v1s.page, 'Validation du responsable (passage 2)', name);
      await submitApproval(v1s.page, drawer, true, 'Conforme.');

      // 7. Second valideur : visa final, approuvé => fin du workflow.
      await gotoInbox(v2s.page);
      drawer = await openInboxItem(v2s.page, 'Visa final', name);
      await submitApproval(v2s.page, drawer, true);

      // 8. Suivi par le lanceur : statut « Terminée », étapes franchies, journal lisible.
      await waitForInstanceStatus(api, instanceId, WF_INSTANCE_STATUS.completed);
      await gotoInstance(l.page, instanceId);
      await expect(instanceFact(l.page, 'Statut')).toHaveText('Terminée');
      await expect(instanceFact(l.page, 'Workflow')).toHaveText(name);
      await expect(instanceFact(l.page, 'Version')).toHaveText('Version n° 1');
      const steps = stepsTimeline(l.page);
      for (const title of [
        'Saisie de la demande',
        'Validation du responsable',
        'Correction de la demande',
        'Validation du responsable (passage 2)',
        'Visa final',
      ]) {
        await expect(steps.getByText(title, { exact: true })).toBeVisible();
      }
      const journal = eventJournal(l.page);
      await expect(journal.getByText('a démarré le workflow')).toBeVisible();
      await expect(journal.getByText('a refusé la tâche')).toBeVisible();
      await expect(journal.getByText('a terminé le workflow')).toBeVisible();
      // Filtre par famille : seules les validations restent.
      await checkRadioButton(l.page, 'Validations');
      await expect(journal.getByText('a terminé le workflow')).toHaveCount(0);
      await expect(journal.getByText('a accepté la validation')).toHaveCount(2);

      // 9. Liste « Suivi des workflows » : l'instance est terminée, au nom du workflow.
      await l.page.goto('/workflows/instances');
      const row = l.page.getByRole('row').filter({ has: l.page.getByRole('link', { name: instanceId, exact: true }) });
      await expect(row).toBeVisible();
      await expect(row.getByRole('cell', { name, exact: true })).toBeVisible();
      await expect(row.getByText('Terminée')).toBeVisible();

      // 10. Contrôle API : journal complet et acteurs justes.
      const detail = await getInstance(api, instanceId);
      const types = detail.events.map((e) => e.eventType);
      expect(types).toContain('task.rejected');
      expect(types.filter((t) => t === 'validation.accepted')).toHaveLength(2);
      expect(types).toContain('instance.completed');
      const visa = detail.tasks.find((t) => t.stepKey === 'visa');
      expect(visa?.completedBy).toBe(v2.userGroupId);
      expect(detail.tasks.filter((t) => t.stepKey === 'validation').map((t) => t.attempt).sort()).toEqual([1, 2]);
    } finally {
      await Promise.all([l.close(), v1s.close(), v2s.close()]);
    }
  });

  test('WF-02 Refus sans voie de correction : instance suspendue, puis reprise par le lanceur', async ({
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    const launcher = await createWfUser(api, { prefix: uniq('wf02-lanceur'), menus: [WF_MENUS.launch] });
    const v = await createWfUser(api, { prefix: uniq('wf02-valideur'), menus: [] });
    const name = uniq('WF-02 Visa');
    const { definition } = await createPublishedDefinition(api, {
      name,
      graph: approvalCircuitGraph({ validator: { kind: 'user', id: v.userGroupId } }),
    });
    const asLauncher = await apiAs(launcher.username, launcher.password);
    const asV = await apiAs(v.username, v.password);
    const instance = await launchInstance(asLauncher, definition.wfDefinitionId);

    // Avance jusqu'au visa par l'API.
    const saisie = await findInboxEntry(asLauncher, instance.wfInstanceId, 'saisie');
    await completeItem(asLauncher, saisie.item.wfInboxItemId, { values: { objet: 'Visa' } });
    const validation = await findInboxEntry(asV, instance.wfInstanceId, 'validation');
    await completeItem(asV, validation.item.wfInboxItemId, { approved: true });
    // Refus du visa (étape finale, aucune arête conditionnée) => suspension (docs/workflow-moteur.md 3.8).
    const visa = await findInboxEntry(asV, instance.wfInstanceId, 'visa');
    await rejectItem(asV, visa.item.wfInboxItemId, 'Pièce manquante.');
    await waitForInstanceStatus(api, instance.wfInstanceId, WF_INSTANCE_STATUS.suspended);

    const l = await openSessionAs(browser, loginAs, launcher);
    try {
      await gotoInstance(l.page, instance.wfInstanceId);
      await expect(instanceFact(l.page, 'Statut')).toHaveText('Suspendue');
      await expect(eventJournal(l.page).getByText('a suspendu le workflow')).toBeVisible();
      await l.page.getByRole('button', { name: 'Reprendre', exact: true }).click();
      const modal = l.page.getByRole('dialog', { name: 'Reprendre cette instance ?' });
      await modal.getByRole('button', { name: 'Reprendre l’instance' }).click();
      await expect(toast(l.page, 'Instance reprise.')).toBeVisible();
      await expect(instanceFact(l.page, 'Statut')).toHaveText('En attente');
    } finally {
      await l.close();
    }
    // La dernière étape est rouverte (passage 2) dans la boîte du valideur.
    const reopened = await findInboxEntry(asV, instance.wfInstanceId, 'visa');
    expect(reopened.task.attempt).toBe(2);
    expect(reopened.item.title).toBe('Visa final (passage 2)');
  });

  test('WF-03 Annulation par le lanceur : tâches annulées, boîte du valideur vidée', async ({ api, apiAs, browser, loginAs, uniq }) => {
    const launcher = await createWfUser(api, { prefix: uniq('wf03-lanceur'), menus: [WF_MENUS.launch] });
    const v = await createWfUser(api, { prefix: uniq('wf03-valideur'), menus: [] });
    const name = uniq('WF-03 Annulation');
    const { definition } = await createPublishedDefinition(api, {
      name,
      graph: approvalCircuitGraph({ validator: { kind: 'user', id: v.userGroupId } }),
    });
    const asLauncher = await apiAs(launcher.username, launcher.password);
    const asV = await apiAs(v.username, v.password);
    const instance = await launchInstance(asLauncher, definition.wfDefinitionId);
    const saisie = await findInboxEntry(asLauncher, instance.wfInstanceId, 'saisie');
    await completeItem(asLauncher, saisie.item.wfInboxItemId, { values: { objet: 'À annuler' } });
    await findInboxEntry(asV, instance.wfInstanceId, 'validation');

    const l = await openSessionAs(browser, loginAs, launcher);
    try {
      await gotoInstance(l.page, instance.wfInstanceId);
      await l.page.getByRole('button', { name: 'Annuler', exact: true }).click();
      const modal = l.page.getByRole('dialog', { name: 'Annuler cette instance ?' });
      await modal.getByLabel('Motif (facultatif)').fill('Demande retirée.');
      await modal.getByRole('button', { name: 'Annuler l’instance' }).click();
      await expect(toast(l.page, 'Instance annulée.')).toBeVisible();
      await expect(instanceFact(l.page, 'Statut')).toHaveText('Annulée');
      // État terminal : plus aucune action proposée.
      await expect(l.page.getByRole('button', { name: 'Suspendre', exact: true })).toHaveCount(0);
      await expect(l.page.getByRole('button', { name: 'Reprendre', exact: true })).toHaveCount(0);
    } finally {
      await l.close();
    }
    const detail = await getInstance(api, instance.wfInstanceId);
    expect(detail.tasks.find((t) => t.stepKey === 'validation')?.status).toBe(WF_TASK_STATUS.cancelled);
    const { items } = await listInbox(asV);
    expect(items.filter((e) => e.item.instanceId === instance.wfInstanceId)).toHaveLength(0);
  });

  test('WF-04 « Ne pas approuver » termine la validation et suit la voie conditionnée (renvoi), distinct du refus', async ({
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    const launcher = await createWfUser(api, { prefix: uniq('wf04-lanceur'), menus: [WF_MENUS.launch] });
    const v = await createWfUser(api, { prefix: uniq('wf04-valideur'), menus: [] });
    const name = uniq('WF-04 Avis négatif');
    const { definition } = await createPublishedDefinition(api, {
      name,
      graph: approvalCircuitGraph({ validator: { kind: 'user', id: v.userGroupId } }),
    });
    const asLauncher = await apiAs(launcher.username, launcher.password);
    const instance = await launchInstance(asLauncher, definition.wfDefinitionId);
    const saisie = await findInboxEntry(asLauncher, instance.wfInstanceId, 'saisie');
    await completeItem(asLauncher, saisie.item.wfInboxItemId, { values: { objet: 'Avis' } });

    const vs = await openSessionAs(browser, loginAs, v);
    try {
      await gotoInbox(vs.page);
      const drawer = await openInboxItem(vs.page, 'Validation du responsable', name);
      await submitApproval(vs.page, drawer, false, 'Montant trop élevé.');
    } finally {
      await vs.close();
    }
    // Clôture « approved: false » : validation.rejected au journal, tâche TERMINÉE (pas « rejetée »), correction ouverte.
    const correction = await findInboxEntry(asLauncher, instance.wfInstanceId, 'correction');
    expect(correction.item.title).toBe('Correction de la demande');
    const detail = await getInstance(api, instance.wfInstanceId);
    const types = detail.events.map((e) => e.eventType);
    expect(types).toContain('validation.rejected');
    expect(types).not.toContain('task.rejected');
    const validation = detail.tasks.find((t) => t.stepKey === 'validation');
    expect(validation?.status).toBe(WF_TASK_STATUS.completed);
    expect(validation?.result).toEqual({ approved: false, comment: 'Montant trop élevé.' });
  });

  test('WF-05 Deux valideurs à l’écran décident au même instant : une seule décision, l’autre est informé', async ({
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    const v1 = await createWfUser(api, { prefix: uniq('wf05-valideur1'), menus: [] });
    const v2 = await createWfUser(api, { prefix: uniq('wf05-valideur2'), menus: [] });
    await api.patch(`/users/${v2.userId}`, { roleId: v1.roleId });
    const name = uniq('WF-05 Simultané');
    const { definition } = await createPublishedDefinition(api, {
      name,
      graph: approvalCircuitGraph({ validator: { kind: 'role', id: v1.roleId }, secondValidator: { kind: 'initiator' } }),
    });
    const instance = await launchInstance(api, definition.wfDefinitionId);
    const saisie = await findInboxEntry(api, instance.wfInstanceId, 'saisie');
    await completeItem(api, saisie.item.wfInboxItemId, { values: { objet: 'WF-05' } });
    await findInboxEntry(await apiAs(v1.username, v1.password), instance.wfInstanceId, 'validation');

    const a = await openSessionAs(browser, loginAs, v1);
    const b = await openSessionAs(browser, loginAs, v2);
    try {
      const prepare = async (page: typeof a.page, approved: boolean) => {
        await gotoInbox(page);
        const drawer = await openInboxItem(page, 'Validation du responsable', name);
        const form = await openCompleteForm(drawer);
        await form.getByRole('radio', { name: approved ? 'Approuver' : 'Ne pas approuver', exact: true }).check();
        const response = () => page.waitForResponse((r) => /\/api\/workflows\/inbox\/\d+\/complete$/.test(r.url()));
        return { page, drawer, submit: form.getByRole('button', { name: 'Terminer la tâche' }), response };
      };
      const sides = [await prepare(a.page, true), await prepare(b.page, false)];
      const responses = sides.map((side) => side.response());
      await Promise.all(sides.map((side) => side.submit.click()));
      const statuses = (await Promise.all(responses)).map((r) => r.status());
      expect([...statuses].sort()).toEqual([200, 409]);

      const winner = sides[statuses.indexOf(200)]!;
      const loser = sides[statuses.indexOf(409)]!;
      await expect(toast(winner.page, 'Tâche terminée.')).toBeVisible();
      await expect(toast(loser.page, 'Actualisation…')).toBeVisible();
      await expect(loser.drawer.getByText(/L.instance a été modifiée entre-temps|Cette tâche a déjà été traitée/)).toBeVisible();
      await expect(loser.drawer.getByRole('button', { name: 'Terminer la tâche' })).toHaveCount(0);
      await loser.page.keyboard.press('Escape');
      await expect(inboxCard(loser.page, 'Validation du responsable', name)).toHaveCount(0);

      await findInboxEntry(api, instance.wfInstanceId, statuses[0] === 200 ? 'visa' : 'correction');
      const detail = await getInstance(api, instance.wfInstanceId);
      expect(detail.tasks.filter((t) => t.stepKey === 'visa' || t.stepKey === 'correction')).toHaveLength(1);
      expect(detail.events.filter((e) => /^validation\.(accepted|rejected)$/.test(e.eventType))).toHaveLength(1);
    } finally {
      await Promise.all([a.close(), b.close()]);
    }
  });

  test('WF-06 Délégation à l’écran, refus par le délégué, retour au lanceur et journal lisible', async ({
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    // Plusieurs sessions ouvertes l’une après l’autre : environ 40 s au calme, trop près de la limite commune.
    test.setTimeout(150_000);
    const launcher = await createWfUser(api, { prefix: uniq('wf06-lanceur'), menus: [WF_MENUS.launch] });
    const from = await createWfUser(api, { prefix: uniq('wf06-titulaire'), menus: [] });
    const to = await createWfUser(api, { prefix: uniq('wf06-delegue'), menus: [] });
    const name = uniq('WF-06 Délégation');
    const { definition } = await createPublishedDefinition(api, {
      name,
      graph: approvalCircuitGraph({ validator: { kind: 'user', id: from.userGroupId } }),
    });
    const asLauncher = await apiAs(launcher.username, launcher.password);
    const instance = await launchInstance(asLauncher, definition.wfDefinitionId);
    const saisie = await findInboxEntry(asLauncher, instance.wfInstanceId, 'saisie');
    await completeItem(asLauncher, saisie.item.wfInboxItemId, { values: { objet: 'WF-06' } });

    const a = await openSessionAs(browser, loginAs, from);
    const b = await openSessionAs(browser, loginAs, to);
    try {
      await gotoInbox(b.page); // la boîte du délégué est déjà ouverte, et vide
      await expect(inboxCard(b.page, 'Validation du responsable', name)).toHaveCount(0);

      await gotoInbox(a.page);
      let drawer = await openInboxItem(a.page, 'Validation du responsable', name);
      await delegateFromDrawer(a.page, drawer, to.userGroupId, 'Je suis absent cette semaine.');
      await expect(inboxCard(a.page, 'Validation du responsable', name)).toHaveCount(0);

      await b.page.getByRole('button', { name: 'Actualiser', exact: true }).click();
      drawer = await openInboxItem(b.page, 'Validation du responsable', name);
      await rejectFromDrawer(b.page, drawer, 'Justificatif manquant.');
      await expect(inboxCard(b.page, 'Validation du responsable', name)).toHaveCount(0);
    } finally {
      await Promise.all([a.close(), b.close()]);
    }
    await findInboxEntry(asLauncher, instance.wfInstanceId, 'correction');
    const l = await openSessionAs(browser, loginAs, launcher);
    try {
      await gotoInstance(l.page, instance.wfInstanceId);
      const journal = eventJournal(l.page);
      await expect(journal.getByText('a délégué la tâche')).toBeVisible();
      await expect(journal.getByText('a refusé la tâche')).toBeVisible();
      await expect(journal.getByText('Justificatif manquant.', { exact: false }).first()).toBeVisible();
      await expect(instanceFact(l.page, 'Statut')).toHaveText('En attente');
    } finally {
      await l.close();
    }
  });

  test('WF-07 Tâche décidée ailleurs pendant que l’écran est ouvert : le refus tardif est expliqué, rien n’est rejoué', async ({
    api,
    apiAs,
    browser,
    loginAs,
    uniq,
  }) => {
    const v = await createWfUser(api, { prefix: uniq('wf07-valideur'), menus: [] });
    const other = await createWfUser(api, { prefix: uniq('wf07-remplacant'), menus: [] });
    const name = uniq('WF-07 Périmée');
    const { definition } = await createPublishedDefinition(api, {
      name,
      graph: approvalCircuitGraph({ validator: { kind: 'user', id: v.userGroupId }, secondValidator: { kind: 'initiator' } }),
    });
    const instance = await launchInstance(api, definition.wfDefinitionId);
    const saisie = await findInboxEntry(api, instance.wfInstanceId, 'saisie');
    await completeItem(api, saisie.item.wfInboxItemId, { values: { objet: 'WF-07' } });
    const asV = await apiAs(v.username, v.password);
    const entry = await findInboxEntry(asV, instance.wfInstanceId, 'validation');

    const s = await openSessionAs(browser, loginAs, v);
    try {
      await gotoInbox(s.page);
      const drawer = await openInboxItem(s.page, 'Validation du responsable', name);
      await expect(drawer.getByRole('button', { name: 'Rejeter' })).toBeEnabled();
      // Depuis un autre appareil, la même personne délègue la tâche.
      await delegateItem(asV, entry.item.wfInboxItemId, other.userGroupId);

      await drawer.getByRole('button', { name: 'Rejeter' }).click();
      const modal = s.page.getByRole('dialog', { name: 'Rejeter cette tâche ?' });
      const refused = s.page.waitForResponse((r) => /\/api\/workflows\/inbox\/\d+\/reject$/.test(r.url()));
      await modal.getByRole('button', { name: 'Confirmer le refus' }).click();
      expect((await refused).status()).toBeGreaterThanOrEqual(400);
      // Un message en français, sans code ni trace ; la boîte relue ne montre plus la tâche.
      const alert = s.page.locator('.ant-modal, .ant-drawer').getByRole('alert').filter({ hasText: /\S/ }).first();
      await expect(alert).toBeVisible();
      await expect(alert).not.toContainText(/\b\d{3}\b|Error|Exception|[A-Z]{3,}_[A-Z_]+/);
      await s.page.getByRole('button', { name: 'Actualiser', exact: true }).first().dispatchEvent('click');
      await expect(inboxCard(s.page, 'Validation du responsable', name)).toHaveCount(0);
    } finally {
      await s.close();
    }
    const detail = await getInstance(api, instance.wfInstanceId);
    expect(detail.events.map((e) => e.eventType)).not.toContain('task.rejected');
    expect(detail.tasks.find((t) => t.stepKey === 'validation')?.status).toBeLessThan(2);
  });

});
