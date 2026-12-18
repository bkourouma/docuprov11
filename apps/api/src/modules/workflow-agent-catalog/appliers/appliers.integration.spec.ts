import { Prisma } from '@prisma/client';
import { createPrismaClient, runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';
import type { WfGraph } from '@archivage/types';
import { MailsService } from '../../courriers/mails.service';
import { DocumentsService } from '../../documents/documents.service';
import { AgentIdentityService } from '../../workflow-agents/identity/agent-identity.service';
import { AgentDataAdapter } from '../../workflow-agents/tools/agent-data.adapter';
import { WfEffectApplierHolder } from '../../workflows/engine/effect-applier';
import { WorkflowEngine } from '../../workflows/engine/engine';
import type { WfDirectory, WfExecutorOutcome, WfPrincipal } from '../../workflows/engine/engine.types';
import { WfExecutorRegistry } from '../../workflows/engine/executor-registry';
import { PrincipalService } from '../../workflows/principal.service';
import { assertDisposableDatabase, createItMembers, createItTenant } from '../../workflows/engine/wf-it-fixtures.fake';
import type { AuthUser } from '../../auth/auth.types';
import { countInstanceRelancesToday } from '../shared/relance-cap';
import { EffectRefusedError, type ActionApplier, type ApplierContext } from '../catalog.contracts';
import { ActionApplierRegistry } from './action-applier.registry';
import { DelegationApplier } from './delegation.applier';
import { ApplierRightsService } from './applier-rights';
import { EffectDispatcher } from './effect-dispatcher';
import { ImputableActorsService } from './imputable-actors.service';
import { ImputationBaseApplier, ImputationCourrierApplier } from './imputation.applier';
import { RelanceApplier } from './relance.applier';

// Test d'intégration PostgreSQL de l'applicateur d'effets (lot W6) : vrai moteur, vrai répartiteur, vrais
// applicateurs d'imputation, vraie identité (lanceur relu en base), vrais droits (menus, lecture du courrier) ;
// seul l'exécuteur d'agent est factice (il PROPOSE une imputation). Ne s'exécute que si WF_TEST_DATABASE_URL est
// définie (JAMAIS la base de développement : refus si elle est égale à DATABASE_URL). Données de test préfixées
// « wf6t » ; les courriers, imputations et notifications créés sont supprimés en fin de suite (le journal du
// moteur est en ajout seul : ses lignes restent). À lancer en série (`-i`).
//
// Client ÉTENDU (cloisonnement actif) comme en production, dans un tenant NEUF créé pour la suite : chaque test
// s'exécute dans son contexte. Les types d'imputation du référentiel (identifiants figés 5, 10, 14, 17 attendus par
// les applicateurs) sont créés dans ce tenant ; la clé primaire étant globale, les types laissés par une exécution
// précédente (tenants d'essai « essai-appliers-… » seulement) sont retirés au préalable, et ceux de cette suite en fin.

const url = process.env.WF_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Applicateur d’effets — intégration PostgreSQL'
  : 'Applicateur d’effets — intégration PostgreSQL (IGNORÉ : définir WF_TEST_DATABASE_URL)';

const TAG = `wf6t-${Date.now()}`;

suite(title, () => {
  jest.setTimeout(120_000);

  let prisma: ExtendedPrismaClient;
  let T = 0;
  /** `it` dont le corps s'exécute dans le contexte du tenant de la suite. */
  const itT = (name: string, fn: () => Promise<void>): void => {
    it(name, () => runAsTenant(T, fn));
  };
  const TYPE_IDS = [5, 10, 14, 17];
  let engine: WorkflowEngine;
  let executors: WfExecutorRegistry;
  let seq = 0;
  /** Courriers créés par la suite (nettoyés en fin de suite avec leurs imputations et notifications). */
  const mailIds: number[] = [];
  let next: () => WfExecutorOutcome = () => ({ kind: 'wait' });
  const ids: Record<'V' | 'L' | 'R' | 'N' | 'V2' | 'L2', { userId: number; userGroupId: number }> = {} as never;
  const principal = (who: keyof typeof ids): WfPrincipal => ({ userGroupId: ids[who].userGroupId, userId: ids[who].userId, groupIds: [], roleId: null });

  const compensate = jest.fn(async () => undefined);
  const directory: WfDirectory = { isUserGroupActive: () => Promise.resolve(true) };

  // Applicateurs FACTICES (clés propres au test) : écrit puis lève ; provoque un conflit de version après application.
  const writesThenThrows: ActionApplier = {
    toolKey: 'wf6t_ecrit_puis_leve',
    sideEffect: 1,
    parse: (a) => a,
    apply: async (ctx) => {
      await ctx.tx.notification.create({ data: { recipientUserGroupId: ids.R.userGroupId, message: `${TAG} ne doit pas rester`, targetType: 'wf6t' } });
      throw new EffectRefusedError('Refus factice après écriture.', 'wf6t_refus');
    },
  };
  const bumpsVersion: ActionApplier = {
    toolKey: 'wf6t_conflit_version',
    sideEffect: 1,
    parse: (a) => a,
    apply: async (ctx) => {
      // Simule une modification concurrente de l'instance : la mise à jour finale (row_version) échouera.
      await ctx.tx.wfInstance.update({ where: { wfInstanceId: BigInt(ctx.instanceId) }, data: { rowVersion: { increment: 1 } } });
      return { effects: [{ tool: 'wf6t_conflit_version', summary: {} }], compensate };
    },
  };

  beforeAll(async () => {
    assertDisposableDatabase(url);
    prisma = createPrismaClient({ datasourceUrl: url });
    await prisma.$connect();
    T = await createItTenant(prisma, 'appliers');
    // Types laissés par une exécution précédente dans un tenant d'essai : retirés (clé primaire globale).
    const old = await runAsPlatform(() =>
      prisma.tenant.findMany({ where: { slug: { startsWith: 'essai-appliers-' }, tenantId: { not: T } }, select: { tenantId: true } }),
    );
    for (const { tenantId } of old) {
      await runAsTenant(tenantId, () => prisma.mailInputationType.deleteMany({ where: { mailInputationTypeId: { in: TYPE_IDS } } }));
    }
    await runAsTenant(T, setupFixtures);
  });

  async function setupFixtures(): Promise<void> {
    // Référentiel des types d'imputation (valeurs figées du seed) du tenant de test.
    await prisma.mailInputationType.createMany({
      data: [
        { mailInputationTypeId: 5, label: 'Validation DG', suivi: false },
        { mailInputationTypeId: 10, label: 'Pour Suivi', suivi: true },
        { mailInputationTypeId: 14, label: 'Validation Direction', suivi: false },
        { mailInputationTypeId: 17, label: 'En copie', suivi: true },
      ],
    });

    const group = await prisma.appGroup.create({ data: { name: `${TAG} groupe` } });
    const role = async (name: string, menus: string[]) =>
      prisma.role.create({ data: { name: `${TAG} ${name}`, menus: { create: menus.map((menuKey) => ({ menuKey })) } } });
    const rValid = await role('valideur', ['/courriers/parapheur', '/courriers/suivi']);
    const rLaunch = await role('lanceur', ['/workflows/lancer', '/courriers/controle', '/courriers/suivi']);
    const rRecip = await role('destinataire', ['/courriers/suivi-dc']);
    const rNone = await role('sans-courrier', ['/ged/recherche']);
    const rSuivi = await role('suivi-seul', ['/courriers/suivi']);
    const user = async (key: keyof typeof ids, roleId: number) => {
      const u = await prisma.appUser.create({
        data: { username: `${TAG}-${key}`, firstName: 'Test', lastName: `${TAG} ${key}`, roleId },
      });
      const ug = await prisma.appUserGroup.create({ data: { userId: u.userId, groupId: group.groupId } });
      ids[key] = { userId: u.userId, userGroupId: ug.userGroupId };
    };
    await user('V', rValid.roleId);
    await user('L', rLaunch.roleId);
    await user('R', rRecip.roleId);
    await user('N', rNone.roleId);
    await user('V2', rSuivi.roleId);
    await user('L2', rLaunch.roleId);

    const applierRegistry = new ActionApplierRegistry();
    const actors = new ImputableActorsService(prisma as never);
    applierRegistry.register(new ImputationCourrierApplier(actors));
    applierRegistry.register(new ImputationBaseApplier(actors));
    applierRegistry.register(new RelanceApplier());
    applierRegistry.register(new DelegationApplier(actors));
    applierRegistry.register(writesThenThrows);
    applierRegistry.register(bumpsVersion);
    const identity = new AgentIdentityService(prisma as never, new PrincipalService(prisma as never));
    const mails = new MailsService(prisma as never, {} as never, {} as never);
    const adapter = new AgentDataAdapter(prisma as never, {} as never, {} as never, mails, new DocumentsService(prisma as never, {} as never, {} as never));
    const holder = new WfEffectApplierHolder();
    holder.set(new EffectDispatcher(applierRegistry, identity, new ApplierRightsService(adapter)));

    executors = new WfExecutorRegistry();
    executors.register({ taskType: 'agent', execute: () => Promise.resolve(next()) });
    engine = new WorkflowEngine(prisma as never, { registry: executors, directory, effects: holder });
  }

  afterAll(async () => {
    await engine?.whenIdle();
    if (prisma && T > 0) {
      await runAsTenant(T, async () => {
        if (mailIds.length > 0) {
          await prisma.notification.deleteMany({ where: { targetType: 'mail', targetId: { in: mailIds } } });
          await prisma.mail.deleteMany({ where: { mailId: { in: mailIds } } }); // supprime aussi les imputations (cascade)
        }
        await prisma.mailInputationType.deleteMany({ where: { mailInputationTypeId: { in: TYPE_IDS } } });
      });
    }
    await prisma?.$disconnect();
  });

  beforeEach(() => {
    compensate.mockClear();
  });

  async function newMail(mailTitle?: string): Promise<number> {
    seq += 1;
    const m = await prisma.mail.create({
      data: { title: mailTitle ?? `${TAG} courrier ${seq}`, date: new Date('2026-11-20'), mailType: 0, status: 0, destinataireExpediteur: ids.V.userGroupId },
    });
    mailIds.push(m.mailId);
    return m.mailId;
  }

  async function publish(assignee: number, config?: Record<string, unknown>): Promise<number> {
    seq += 1;
    const graph = {
      schemaVersion: 1,
      start: 'aiguiller',
      steps: [
        {
          key: 'aiguiller',
          name: 'Aiguiller le courrier',
          type: 'agent',
          assignee: { kind: 'user', id: assignee },
          agent: { objective: 'Imputer le courrier', tools: ['proposer_imputation_courrier'], confidenceThreshold: 0.8, autonomy: 'agit_avec_validation' },
          ...(config ? { config } : {}),
          next: [{ to: 'fin' }],
        },
        { key: 'fin', name: 'Fin', type: 'checklist', assignee: { kind: 'user', id: assignee }, config: { items: [{ key: 'ok' }] }, next: [] },
      ],
    } as unknown as WfGraph;
    const def = await prisma.wfDefinition.create({ data: { name: `${TAG}-wf-${seq}`, status: 1 } });
    await prisma.wfDefinitionVersion.create({
      data: { definitionId: def.wfDefinitionId, versionNumber: 1, status: 1, graph: graph as object, publishedAt: new Date(), publishedBy: 1 },
    });
    return def.wfDefinitionId;
  }

  const imputation = (mailId: number, userGroupId: number) => ({
    tool: 'proposer_imputation_courrier',
    arguments: { mailId, recipients: [{ userGroupId, mailInputationTypeId: 10, instructions: 'Pour traitement' }], rationale: 'Compétence RH' },
    sideEffect: 1,
    requiresValidation: true,
    preview: `Imputer le courrier ${mailId}`,
  });
  const proposeWith = (actions: unknown[]): WfExecutorOutcome => ({
    kind: 'propose',
    proposal: { mode: 'action', result: { service: 'RH' }, preparedActions: actions, suspicion_injection: false, autonomy: 1, reason: 'validation_required' },
    explanation: 'Imputer au service RH.',
    confidence: 0.9,
  });

  /** Lance une instance (agent qui propose `actions`) et renvoie l'élément kind 1 ouvert. */
  async function startWith(
    actions: unknown[],
    opts: { assignee?: keyof typeof ids; launcher?: keyof typeof ids; config?: Record<string, unknown> } = {},
  ) {
    next = () => proposeWith(actions);
    const definitionId = await publish(ids[opts.assignee ?? 'V'].userGroupId, opts.config);
    const res = await engine.startInstance({ definitionId, startedBy: ids[opts.launcher ?? 'L'].userGroupId, subjectType: 'mail', subjectId: '1' });
    await engine.whenIdle();
    const instanceId = res.instance.wfInstanceId;
    const item = await prisma.wfInboxItem.findFirstOrThrow({ where: { instanceId: BigInt(instanceId), kind: 1, status: 0 } });
    return { instanceId, item };
  }

  const events = (id: string) => prisma.wfEventLog.findMany({ where: { instanceId: BigInt(id) }, orderBy: { wfEventLogId: 'asc' } });
  const imputationsOf = (mailId: number) => prisma.mailInputation.findMany({ where: { mailId } });

  async function expectUntouched(instanceId: string, itemId: bigint, before: number, mailId?: number) {
    const item = await prisma.wfInboxItem.findUniqueOrThrow({ where: { wfInboxItemId: itemId } });
    expect(item.status).toBe(0);
    const task = await prisma.wfTask.findUniqueOrThrow({ where: { wfTaskId: item.taskId } });
    expect(task.status).toBeLessThanOrEqual(1);
    expect(task.completedAt).toBeNull();
    expect(await events(instanceId)).toHaveLength(before);
    if (mailId !== undefined) expect(await imputationsOf(mailId)).toHaveLength(0);
  }

  itT('agit avec validation : validation => imputation écrite, notification in-app, agent.acted + validation.accepted + task.completed', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([imputation(mailId, ids.R.userGroupId)]);
    await engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> });

    const rows = await imputationsOf(mailId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: ids.R.userGroupId, mailInputationTypeId: 10, createdBy: ids.V.userGroupId, dateTreated: null, deadline: null, instructions: 'Pour traitement' });
    const notes = await prisma.notification.findMany({ where: { recipientUserGroupId: ids.R.userGroupId, targetType: 'mail', targetId: mailId } });
    expect(notes).toHaveLength(1);
    const mail = await prisma.mail.findUniqueOrThrow({ where: { mailId } });
    expect(notes[0].message).toBe(`Courrier imputé : ${mail.title}`);

    const ev = await events(instanceId);
    const type = ev.map((e) => e.eventType);
    const acted = ev.find((e) => e.eventType === 'agent.acted')!;
    const completed = ev.find((e) => e.eventType === 'task.completed' && e.stepKey === 'aiguiller')!;
    const accepted = ev.find((e) => e.eventType === 'validation.accepted')!;
    expect(acted).toMatchObject({ actorKind: 2, validatedBy: ids.V.userGroupId, stepKey: 'aiguiller' });
    expect(acted.decision).toMatchObject({
      kind: 'effects_applied',
      validatedBy: ids.V.userGroupId,
      effects: [{ tool: 'proposer_imputation_courrier', summary: { status: 'applied', mailId, recipients: 1, created: [rows[0].mailInputationId] } }],
    });
    expect(JSON.stringify(acted.decision)).not.toContain('Pour traitement');
    expect(type.indexOf('agent.acted')).toBeLessThan(type.indexOf('task.completed'));
    // Même transaction : même horodatage de transition pour l'acte, la clôture et la validation.
    expect(acted.occurredAt.getTime()).toBe(completed.occurredAt.getTime());
    expect(accepted.occurredAt.getTime()).toBe(completed.occurredAt.getTime());
    expect(accepted.validatedBy).toBe(ids.V.userGroupId);

    // Plafond de relances : le format `decision.kind / effects[].tool` est lisible en SQL.
    const n = await prisma.$queryRaw<Array<{ n: bigint }>>`
      SELECT count(*)::bigint AS n FROM wf_event_log e CROSS JOIN LATERAL jsonb_array_elements(e.decision -> 'effects') x
       WHERE e.instance_id = ${BigInt(instanceId)} AND e.decision ->> 'kind' = 'effects_applied' AND x ->> 'tool' = 'proposer_imputation_courrier'`;
    expect(Number(n[0].n)).toBe(1);
  });

  itT('destinataire non imputable : refus expliqué, ROLLBACK complet (tâche, élément, journal, imputation)', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([imputation(mailId, ids.N.userGroupId)]);
    const before = (await events(instanceId)).length;
    await expect(
      engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({
      code: 'INVALID_INPUT',
      message: expect.stringContaining(`n°${ids.N.userGroupId}`),
      details: { code: 'recipient_not_imputable', tool: 'proposer_imputation_courrier' },
    });
    await expectUntouched(instanceId, item.wfInboxItemId, before, mailId);
  });

  itT('applicateur qui lève APRÈS avoir écrit : tout est annulé (imputation et notification comprises)', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([imputation(mailId, ids.R.userGroupId), { tool: 'wf6t_ecrit_puis_leve', arguments: {}, sideEffect: 1, requiresValidation: true, preview: 'x' }]);
    const before = (await events(instanceId)).length;
    await expect(
      engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { code: 'wf6t_refus', tool: 'wf6t_ecrit_puis_leve' } });
    await expectUntouched(instanceId, item.wfInboxItemId, before, mailId);
    expect(await prisma.notification.count({ where: { message: `${TAG} ne doit pas rester` } })).toBe(0);
    expect(await prisma.notification.count({ where: { targetType: 'mail', targetId: mailId } })).toBe(0);
  });

  itT('transaction en échec APRÈS l’application (conflit de version) : compensation appelée, rien enregistré', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([
      imputation(mailId, ids.R.userGroupId),
      { tool: 'wf6t_conflit_version', arguments: {}, sideEffect: 1, requiresValidation: true, preview: 'x' },
    ]);
    const before = (await events(instanceId)).length;
    const rowVersion = (await prisma.wfInstance.findUniqueOrThrow({ where: { wfInstanceId: BigInt(instanceId) } })).rowVersion;
    await expect(
      engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await engine.whenIdle();
    expect(compensate).toHaveBeenCalledTimes(1);
    await expectUntouched(instanceId, item.wfInboxItemId, before, mailId);
    expect((await prisma.wfInstance.findUniqueOrThrow({ where: { wfInstanceId: BigInt(instanceId) } })).rowVersion).toBe(rowVersion);
  });

  itT('valideur sans menu d’imputation : refus, rien enregistré', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([imputation(mailId, ids.R.userGroupId)], { assignee: 'V2' });
    const before = (await events(instanceId)).length;
    await expect(
      engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V2'), result: item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT', message: expect.stringContaining('valideur'), details: { code: 'menu_denied' } });
    await expectUntouched(instanceId, item.wfInboxItemId, before, mailId);
  });

  itT('lanceur désactivé depuis le lancement : refus, rien enregistré', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([imputation(mailId, ids.R.userGroupId)], { launcher: 'L2' });
    await prisma.appUser.update({ where: { userId: ids.L2.userId }, data: { isDisabled: true } });
    const before = (await events(instanceId)).length;
    await expect(
      engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { code: 'launcher_disabled' } });
    await expectUntouched(instanceId, item.wfInboxItemId, before, mailId);
  });

  itT('outil sans applicateur dans un lot mixte : refus `no_applier`, ROLLBACK complet (aucune imputation)', async () => {
    const mailId = await newMail();
    const { instanceId, item } = await startWith([
      imputation(mailId, ids.R.userGroupId),
      { tool: 'wf6t_sans_applicateur', arguments: { a: 1 }, sideEffect: 1, requiresValidation: true, preview: 'x' },
    ]);
    const before = (await events(instanceId)).length;
    await expect(
      engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({
      code: 'INVALID_INPUT',
      message: expect.stringContaining('wf6t_sans_applicateur'),
      details: { code: 'no_applier', tool: 'wf6t_sans_applicateur' },
    });
    await expectUntouched(instanceId, item.wfInboxItemId, before, mailId);
    expect(await prisma.notification.count({ where: { targetType: 'mail', targetId: mailId } })).toBe(0);
  });

  itT('aucun applicateur branché sur le moteur : refus `no_applier` ; niveau 0 et proposition sans action inchangés', async () => {
    const bare = new WorkflowEngine(prisma as never, { registry: executors, directory });
    const run = async (outcome: WfExecutorOutcome) => {
      next = () => outcome;
      const definitionId = await publish(ids.V.userGroupId);
      const res = await bare.startInstance({ definitionId, startedBy: ids.L.userGroupId, subjectType: 'mail', subjectId: '1' });
      await bare.whenIdle();
      const id = res.instance.wfInstanceId;
      const item = await prisma.wfInboxItem.findFirstOrThrow({ where: { instanceId: BigInt(id), kind: 1, status: 0 } });
      return { id, item };
    };
    const mailId = await newMail();
    const withActions = await run(proposeWith([imputation(mailId, ids.R.userGroupId)]));
    const before = (await events(withActions.id)).length;
    await expect(
      bare.completeTask({ taskId: withActions.item.taskId.toString(), principal: principal('V'), result: withActions.item.proposal as Record<string, unknown> }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { code: 'no_applier', tool: 'proposer_imputation_courrier' } });
    await expectUntouched(withActions.id, withActions.item.wfInboxItemId, before, mailId);

    const suggestion = await run({
      kind: 'propose',
      proposal: { mode: 'suggestion', result: {}, suggestedActions: [imputation(mailId, ids.R.userGroupId)], suspicion_injection: false, autonomy: 0 },
      explanation: 'Suggestion.',
      confidence: 0.9,
    });
    await bare.completeTask({ taskId: suggestion.item.taskId.toString(), principal: principal('V'), result: suggestion.item.proposal as Record<string, unknown> });
    const noAction = await run(proposeWith([]));
    await bare.completeTask({ taskId: noAction.item.taskId.toString(), principal: principal('V'), result: noAction.item.proposal as Record<string, unknown> });
    for (const id of [suggestion.id, noAction.id]) {
      const type = (await events(id)).map((e) => e.eventType);
      expect(type).toContain('validation.accepted');
      expect(type).not.toContain('agent.acted');
    }
    expect(await imputationsOf(mailId)).toHaveLength(0);
    await bare.whenIdle();
  });

  itT('outil de base proposer_imputation : cible « user » imputée (type rapproché par libellé)', async () => {
    const mailId = await newMail();
    const { item } = await startWith([
      {
        tool: 'proposer_imputation',
        arguments: { mailId, target: { kind: 'user', id: ids.R.userGroupId }, imputationType: 'validation dg', rationale: 'r' },
        sideEffect: 1,
        requiresValidation: true,
        preview: 'x',
      },
    ]);
    await engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> });
    const rows = await imputationsOf(mailId);
    expect(rows).toHaveLength(1);
    expect(rows[0].mailInputationTypeId).toBe(5);
    expect(rows[0].deadline).not.toBeNull(); // validation DG : +2 jours par défaut
  });

  itT('isolation : un courrier d’un autre tenant est introuvable pour le valideur, rien n’est enregistré', async () => {
    const other = await createItTenant(prisma, 'appliers-iso');
    const [foreignMember] = await createItMembers(prisma, other, 'appliers-iso', [null]);
    const foreignMail = await runAsTenant(other, () =>
      prisma.mail.create({
        data: { title: `${TAG} courrier étranger`, date: new Date('2026-11-20'), mailType: 0, status: 0, destinataireExpediteur: foreignMember!.userGroupId },
      }),
    );
    try {
      const { instanceId, item } = await startWith([imputation(foreignMail.mailId, ids.R.userGroupId)]);
      const before = (await events(instanceId)).length;
      await expect(
        engine.completeTask({ taskId: item.taskId.toString(), principal: principal('V'), result: item.proposal as Record<string, unknown> }),
      ).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { code: 'mail_not_readable' } });
      await expectUntouched(instanceId, item.wfInboxItemId, before);
      expect(await runAsTenant(other, () => prisma.mailInputation.count({ where: { mailId: foreignMail.mailId } }))).toBe(0);
    } finally {
      await runAsTenant(other, () => prisma.mail.deleteMany({ where: { mailId: foreignMail.mailId } }));
    }
  });

  // ---------------------------------------------------------------------------------------------------------
  // Relance et délégation (lot W7) : mêmes règles, vrai moteur, vraie base.
  // ---------------------------------------------------------------------------------------------------------

  const DAY = 24 * 3600 * 1000;
  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  /** Imputation ouverte (par défaut : à R, créée par V, en retard de 2 jours, type « Pour Suivi »). */
  async function newInputation(
    mailId: number,
    over: { userId?: number; createdBy?: number | null; deadline?: Date | null; typeId?: number; instructions?: string | null } = {},
  ) {
    return prisma.mailInputation.create({
      data: {
        mailId,
        userId: over.userId ?? ids.R.userGroupId,
        mailInputationTypeId: over.typeId ?? 10,
        createdBy: over.createdBy === undefined ? ids.V.userGroupId : over.createdBy,
        deadline: over.deadline === undefined ? new Date(Date.now() - 2 * DAY) : over.deadline,
        instructions: over.instructions === undefined ? 'Consignes' : over.instructions,
      },
    });
  }

  const relance = (mailId: number, mailInputationId: number, extra: Record<string, unknown> = {}) => ({
    tool: 'proposer_relance',
    arguments: { mailId, mailInputationId, recipientUserGroupId: ids.R.userGroupId, message: 'Merci de traiter ce courrier.', ...extra },
    sideEffect: 1,
    requiresValidation: true,
    preview: `Relancer pour le courrier ${mailId}`,
  });
  const delegation = (mailId: number, mailInputationId: number, delegateUserGroupId: number) => ({
    tool: 'proposer_delegation',
    arguments: { mailId, mailInputationId, delegateUserGroupId, rationale: 'Absence du titulaire' },
    sideEffect: 1,
    requiresValidation: true,
    preview: `Déléguer le courrier ${mailId}`,
  });
  const relanceNotes = (mailId: number, userGroupId: number) =>
    prisma.notification.findMany({ where: { recipientUserGroupId: userGroupId, targetType: 'mail', targetId: mailId, message: { startsWith: 'Relance : ' } } });

  const validate = (item: { taskId: bigint; proposal: unknown }, who: keyof typeof ids = 'V') =>
    engine.completeTask({ taskId: item.taskId.toString(), principal: principal(who), result: item.proposal as Record<string, unknown> });

  async function expectRefusedAndUntouched(
    instanceId: string,
    item: { wfInboxItemId: bigint; taskId: bigint; proposal: unknown },
    code: string,
    who: keyof typeof ids = 'V',
  ) {
    const before = (await events(instanceId)).length;
    await expect(validate(item, who)).rejects.toMatchObject({ code: 'INVALID_INPUT', details: { code } });
    await expectUntouched(instanceId, item.wfInboxItemId, before);
  }

  describe('relance (proposer_relance)', () => {
    itT('cas nominal : notification interne préfixée, lastReminderSent, effet journalisé sans contenu', async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId);
      const { instanceId, item } = await startWith([relance(mailId, inp.mailInputationId)]);
      await validate(item);

      const notes = await relanceNotes(mailId, ids.R.userGroupId);
      expect(notes.map((n) => n.message)).toEqual(['Relance : Merci de traiter ce courrier.']);
      expect((await prisma.mailInputation.findUniqueOrThrow({ where: { mailInputationId: inp.mailInputationId } })).lastReminderSent).not.toBeNull();
      const acted = (await events(instanceId)).find((e) => e.eventType === 'agent.acted')!;
      expect(acted.decision).toMatchObject({
        kind: 'effects_applied',
        effects: [{ tool: 'proposer_relance', summary: { mailId, mailInputationId: inp.mailInputationId, recipientUserGroupId: ids.R.userGroupId, escalated: false } }],
      });
      expect(JSON.stringify(acted.decision)).not.toContain('Merci de traiter');
    });

    itT('plafond par imputé et par jour : une seconde relance (autre instance) le même jour est refusée, rien enregistré', async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId);
      const first = await startWith([relance(mailId, inp.mailInputationId)]);
      const second = await startWith([relance(mailId, inp.mailInputationId)]);
      await validate(first.item);
      await expectRefusedAndUntouched(second.instanceId, second.item, 'relance_cap_target');
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(1);
    });

    itT('plafond par instance : 5 relances du lot passent (journal = 5), la 6e refuse TOUT le lot', async () => {
      const six: unknown[] = [];
      const mails: number[] = [];
      for (let i = 0; i < 6; i++) {
        const mailId = await newMail();
        mails.push(mailId);
        const inp = await newInputation(mailId);
        six.push(relance(mailId, inp.mailInputationId));
      }
      const refused = await startWith(six);
      await expectRefusedAndUntouched(refused.instanceId, refused.item, 'relance_cap_instance');
      for (const m of mails) expect(await relanceNotes(m, ids.R.userGroupId)).toHaveLength(0);

      const ok = await startWith(six.slice(0, 5));
      await validate(ok.item);
      for (const m of mails.slice(0, 5)) expect(await relanceNotes(m, ids.R.userGroupId)).toHaveLength(1);
      expect(await relanceNotes(mails[5], ids.R.userGroupId)).toHaveLength(0);
      expect(await countInstanceRelancesToday(prisma as never, ok.instanceId, new Date())).toBe(5);
    });

    itT('escalade : seul l’auteur de l’imputation peut être prévenu en plus (un tiers est refusé, l’auteur reçoit une copie)', async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId); // auteur = V
      const bad = await startWith([relance(mailId, inp.mailInputationId, { escalateToUserGroupId: ids.L.userGroupId })]);
      await expectRefusedAndUntouched(bad.instanceId, bad.item, 'escalation_not_author');
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(0);
      expect(await relanceNotes(mailId, ids.L.userGroupId)).toHaveLength(0);

      const good = await startWith([relance(mailId, inp.mailInputationId, { escalateToUserGroupId: ids.V.userGroupId })]);
      await validate(good.item);
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(1);
      const copy = await relanceNotes(mailId, ids.V.userGroupId);
      expect(copy).toHaveLength(1);
      expect(copy[0].message).toContain('copie à l’auteur de l’imputation');
    });

    itT('sans menu d’imputation (valideur non auteur) : refus `relance_not_allowed`, rien enregistré', async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId); // auteur = V ; le valideur ici est V2 (suivi seul)
      const { instanceId, item } = await startWith([relance(mailId, inp.mailInputationId)], { assignee: 'V2' });
      await expectRefusedAndUntouched(instanceId, item, 'relance_not_allowed', 'V2');
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(0);
    });

    itT('auteur de l’imputation sans menu d’imputation : accepté (règle « menu OU auteur »)', async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId, { createdBy: ids.V2.userGroupId });
      const { item } = await startWith([relance(mailId, inp.mailInputationId)], { assignee: 'V2' });
      await validate(item, 'V2');
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(1);
    });

    it.each([
      ['échéance dans le futur', () => new Date(Date.now() + 5 * DAY)],
      ['sans échéance', () => null],
    ])('imputation pas en retard (%s) : refus `not_late`, rien enregistré', (_n, deadline) => runAsTenant(T, async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId, { deadline: deadline() });
      const { instanceId, item } = await startWith([relance(mailId, inp.mailInputationId)]);
      await expectRefusedAndUntouched(instanceId, item, 'not_late');
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(0);
    }));
  });

  describe('délégation (proposer_delegation)', () => {
    const declared = (delegate: number, forUserGroupId: number) => ({ delegates: [{ userGroupId: delegate, forUserGroupId }] });

    itT('cas nominal : nouvelle imputation (type, consignes, échéance repris), notification, source intacte, effet sans contenu', async () => {
      const mailId = await newMail();
      const deadline = new Date(Math.floor((Date.now() + 3 * DAY) / 1000) * 1000); // colonne timestamptz(0) : précision à la seconde
      const src = await newInputation(mailId, { userId: ids.N.userGroupId, deadline, instructions: 'Voir pièce jointe', typeId: 17 });
      const { instanceId, item } = await startWith([delegation(mailId, src.mailInputationId, ids.R.userGroupId)], {
        config: declared(ids.R.userGroupId, ids.N.userGroupId),
      });
      await validate(item);

      const rows = await imputationsOf(mailId);
      expect(rows).toHaveLength(2);
      const created = rows.find((r) => r.mailInputationId !== src.mailInputationId)!;
      expect(created).toMatchObject({ userId: ids.R.userGroupId, mailInputationTypeId: 17, instructions: 'Voir pièce jointe', createdBy: ids.V.userGroupId, dateTreated: null });
      expect(created.deadline?.getTime()).toBe(deadline.getTime());
      expect(rows.find((r) => r.mailInputationId === src.mailInputationId)).toMatchObject({ userId: ids.N.userGroupId, dateTreated: null });
      const mail = await prisma.mail.findUniqueOrThrow({ where: { mailId } });
      const notes = await prisma.notification.findMany({ where: { recipientUserGroupId: ids.R.userGroupId, targetType: 'mail', targetId: mailId } });
      expect(notes.map((n) => n.message)).toEqual([`Courrier imputé : ${mail.title}`]);
      const acted = (await events(instanceId)).find((e) => e.eventType === 'agent.acted')!;
      expect(acted.decision).toMatchObject({
        kind: 'effects_applied',
        effects: [{ tool: 'proposer_delegation', summary: { status: 'created', mailId, sourceMailInputationId: src.mailInputationId, mailInputationId: created.mailInputationId } }],
      });
      expect(JSON.stringify(acted.decision)).not.toContain('Absence');
    });

    itT('doublon : imputation ouverte identique chez le délégataire => `already_present`, rien créé ni notifié', async () => {
      const mailId = await newMail();
      const src = await newInputation(mailId, { userId: ids.N.userGroupId });
      const dup = await newInputation(mailId, { userId: ids.R.userGroupId });
      const { instanceId, item } = await startWith([delegation(mailId, src.mailInputationId, ids.R.userGroupId)], {
        config: declared(ids.R.userGroupId, ids.N.userGroupId),
      });
      await validate(item);

      expect(await imputationsOf(mailId)).toHaveLength(2);
      expect(await prisma.notification.count({ where: { targetType: 'mail', targetId: mailId } })).toBe(0);
      const acted = (await events(instanceId)).find((e) => e.eventType === 'agent.acted')!;
      expect(acted.decision).toMatchObject({
        effects: [{ tool: 'proposer_delegation', summary: { status: 'already_present', mailInputationId: dup.mailInputationId } }],
      });
    });

    itT('délégataire non imputable (sans accès aux courriers) : refus `delegate_not_imputable`, rien enregistré', async () => {
      const mailId = await newMail();
      const src = await newInputation(mailId, { userId: ids.R.userGroupId });
      const { instanceId, item } = await startWith([delegation(mailId, src.mailInputationId, ids.N.userGroupId)], {
        config: declared(ids.N.userGroupId, ids.R.userGroupId),
      });
      await expectRefusedAndUntouched(instanceId, item, 'delegate_not_imputable');
      expect(await imputationsOf(mailId)).toHaveLength(1);
    });

    itT('délégataire non déclaré par le concepteur : refus `delegate_not_declared`', async () => {
      const mailId = await newMail();
      const src = await newInputation(mailId, { userId: ids.N.userGroupId });
      const { instanceId, item } = await startWith([delegation(mailId, src.mailInputationId, ids.R.userGroupId)]);
      await expectRefusedAndUntouched(instanceId, item, 'delegate_not_declared');
    });

    itT('titre du courrier tronqué à 300 caractères dans la notification', async () => {
      const mailId = await newMail(`${TAG} ${'x'.repeat(400)}`);
      const src = await newInputation(mailId, { userId: ids.N.userGroupId });
      const { item } = await startWith([delegation(mailId, src.mailInputationId, ids.R.userGroupId)], {
        config: declared(ids.R.userGroupId, ids.N.userGroupId),
      });
      await validate(item);
      const notes = await prisma.notification.findMany({ where: { recipientUserGroupId: ids.R.userGroupId, targetType: 'mail', targetId: mailId } });
      expect(notes).toHaveLength(1);
      const shown = notes[0].message.replace('Courrier imputé : ', '');
      expect(Array.from(shown)).toHaveLength(300);
      expect(shown.endsWith('…')).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------------------------------------
  // Concurrence : deux transactions RÉELLEMENT concurrentes (instances ou valideurs différents) visant la même
  // imputation / le même courrier. La transaction A applique puis GARDE sa transaction ouverte 700 ms ; B démarre
  // dès que A a appliqué. Sans verrou de ligne, B compte / cherche pendant que A n'a rien validé et les deux
  // réussissent ; avec `SELECT … FOR UPDATE` (courrier puis imputation), B attend la fin de A puis voit son écriture.
  // ---------------------------------------------------------------------------------------------------------
  describe('concurrence entre transactions de validation (verrous de ligne)', () => {
    const authUser = (k: keyof typeof ids): AuthUser => ({ userId: ids[k].userId, username: `${TAG}-${k}`, isAdmin: false, userGroupId: ids[k].userGroupId });

    function rawCtx(tx: Prisma.TransactionClient, instanceId: string, stepConfig: Record<string, unknown>): ApplierContext {
      return {
        tx,
        now: new Date(),
        instanceId,
        taskId: '1',
        stepKey: 'aiguiller',
        definitionVersionId: 1,
        subject: { type: 'mail', id: '1' },
        input: {},
        stepConfig,
        validatorPrincipal: principal('V'),
        rights: {
          validator: authUser('V'),
          launcher: authUser('L'),
          requireAnyMenu: async () => undefined,
          requireMailReadable: async () => undefined,
        },
        scratch: new Map<string, unknown>(),
      } as unknown as ApplierContext;
    }

    type Outcome<T> = { ok: true; v: T } | { ok: false; e: unknown };
    const settle = <T>(p: Promise<T>): Promise<Outcome<T>> => p.then((v) => ({ ok: true as const, v }), (e: unknown) => ({ ok: false as const, e }));

    /** A applique puis tient sa transaction ouverte ; B démarre dès que A a appliqué. Renvoie les deux issues. */
    async function race<T>(run: (ctx: ApplierContext) => Promise<T>, stepConfig: Record<string, unknown> = {}): Promise<[Outcome<T>, Outcome<T>]> {
      let appliedA!: () => void;
      const aApplied = new Promise<void>((resolve) => (appliedA = resolve));
      const options = { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 20_000, maxWait: 20_000 };
      const a = prisma.$transaction(async (tx) => {
        try {
          return await run(rawCtx(tx as unknown as Prisma.TransactionClient, '910001', stepConfig));
        } finally {
          appliedA();
          await sleep(700); // A garde sa transaction (et ses verrous) ouverte
        }
      }, options);
      const b = aApplied.then(() => prisma.$transaction((tx) => run(rawCtx(tx as unknown as Prisma.TransactionClient, '910002', stepConfig)), options));
      return Promise.all([settle(a), settle(b)]);
    }

    itT('(a) plafond de relances par imputé et par jour : deux validations concurrentes => UNE seule relance', async () => {
      const mailId = await newMail();
      const inp = await newInputation(mailId);
      const applier = new RelanceApplier();
      const args = applier.parse({ mailId, mailInputationId: inp.mailInputationId, recipientUserGroupId: ids.R.userGroupId, message: 'Relance concurrente' });
      const [a, b] = await race((ctx) => applier.apply(ctx, args));
      expect(a.ok).toBe(true);
      expect(b).toMatchObject({ ok: false, e: { code: 'relance_cap_target' } });
      expect(await relanceNotes(mailId, ids.R.userGroupId)).toHaveLength(1);
    });

    itT('(b) imputation en doublon : deux validations concurrentes vers le même acteur => UNE seule imputation', async () => {
      const mailId = await newMail();
      const imputer = new ImputationCourrierApplier(new ImputableActorsService(prisma as never));
      const args = imputer.parse({ mailId, recipients: [{ userGroupId: ids.R.userGroupId, mailInputationTypeId: 10 }], rationale: 'Concurrence' });
      const [a, b] = await race((ctx) => imputer.apply(ctx, args));
      const statuses = [a, b].map((r) => (r.ok ? (r.v.effects[0].summary as { status: string }).status : 'refus'));
      expect(statuses).toEqual(['applied', 'already_present']);
      expect(await imputationsOf(mailId)).toHaveLength(1);
      expect(await prisma.notification.count({ where: { targetType: 'mail', targetId: mailId } })).toBe(1);
    });

    itT('(b) délégation en doublon : deux validations concurrentes vers le même délégataire => UNE seule nouvelle imputation', async () => {
      const mailId = await newMail();
      const src = await newInputation(mailId, { userId: ids.N.userGroupId });
      const delegator = new DelegationApplier(new ImputableActorsService(prisma as never));
      const args = delegator.parse({ mailId, mailInputationId: src.mailInputationId, delegateUserGroupId: ids.R.userGroupId, rationale: 'Concurrence' });
      const [a, b] = await race((ctx) => delegator.apply(ctx, args), { delegates: [{ userGroupId: ids.R.userGroupId }] });
      const statuses = [a, b].map((r) => (r.ok ? (r.v.effects[0].summary as { status: string }).status : 'refus'));
      expect(statuses).toEqual(['created', 'already_present']);
      expect(await imputationsOf(mailId)).toHaveLength(2); // source + une seule délégation
    });
  });
});
