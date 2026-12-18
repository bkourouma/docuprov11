// Docu-Flow W3 - balayages d'échéances et de seuils sur PostgreSQL RÉEL, schéma migré COMPLET et multi-tenant.
// Exécuté seulement si WF_TEST_DATABASE_URL pointe une base JETABLE où toutes les migrations sont appliquées (aucune
// table créée à la main). Client `createPrismaClient()` (extension de cloisonnement active) ; tenants et comptes créés en
// contexte plateforme, données métier dans `runAsTenant` ; les balayages sont exercés dans le contexte d'un tenant et par
// le point d'entrée réel du tick (`createWorkflowSweepsProcessor`, global ou ciblé).
// Les données du tenant principal portent un identifiant d'exécution et sont retirées en fin de test ; les tenants de test
// sont suspendus en fin de spec pour que les ticks globaux suivants les ignorent.
import { Prisma } from '@prisma/client';
import { runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';
import {
  createSweepCursors,
  createWorkflowSweepsProcessor,
  runDeadlineSweep as runDeadlineSweepInContext,
  runThresholdSweep as runThresholdSweepInContext,
} from './workflow-deadlines.processor';
import { triggerIdempotencyKey } from './workflow-deadlines.keys';
import type { WfEventPayload } from './workflow-deadlines.events';
import {
  asPrismaClient,
  createTestTenant,
  describeDb,
  openTestDb,
  suspendTestTenants,
  type TestTenant,
} from './workflow-integration.helpers';

describeDb('balayages W3 sur PostgreSQL (multi-tenant)', () => {
  let db: ExtendedPrismaClient;
  let prisma: ReturnType<typeof asPrismaClient>;
  let A: TestTenant; // tenant principal
  let B: TestTenant; // second tenant actif
  let D: TestTenant; // suspension passée
  let S: TestTenant; // suspendu
  const created: number[] = [];
  const RUN = `w3-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const hour = 3_600_000;
  // `timestamptz(0)` arrondit à la seconde : dates butoirs à la seconde entière, avec marge d'une demi-heure pour que
  // `hoursOverdue` (heures entières, arrondi bas) reste stable quel que soit l'instant d'exécution.
  const wholeSecondsAgo = (ms: number) => new Date(Math.floor((Date.now() - ms) / 1000) * 1000);
  const cleanups: Array<() => Promise<unknown>> = [];

  // Tout accès métier du tenant principal passe par son contexte.
  const inA = <T>(fn: () => Promise<T>): Promise<T> => runAsTenant(A.tenantId, fn);
  const runDeadlineSweep = (...a: Parameters<typeof runDeadlineSweepInContext>) =>
    inA(() => runDeadlineSweepInContext(...a));
  const runThresholdSweep = (...a: Parameters<typeof runThresholdSweepInContext>) =>
    inA(() => runThresholdSweepInContext(...a));

  const ids = {
    roleId: 0,
    definitionId: 0,
    versionId: 0,
    deadlineTriggerId: 0,
    thresholdTriggerId: 0,
    mailId: 0,
    otherMailId: 0,
    metaDataId: 0,
    documentId: 0,
    smallDocumentId: 0,
    badDocumentId: 0,
  };
  const instanceIds: bigint[] = [];

  /** Définition + version + déclencheur d'échéance + courrier échu dans un tenant (chaque tenant a son propre jeu). */
  async function seedDeadlineSet(t: TestTenant, tag: string, opts: { dueMsAgo?: number } = {}) {
    return runAsTenant(t.tenantId, async () => {
      const role = await db.role.create({ data: { name: `role-${tag}-${RUN}` } });
      const def = await db.wfDefinition.create({ data: { name: `def-${tag}-${RUN}` } });
      await db.wfDefinitionVersion.create({
        data: {
          definitionId: def.wfDefinitionId,
          versionNumber: 1,
          graph: { schemaVersion: 1, start: 'a', steps: [{ key: 'a', name: 'A', type: 'formulaire', next: [] }] },
        },
      });
      const trigger = await db.wfTrigger.create({
        data: {
          definitionId: def.wfDefinitionId,
          name: `echeance-${tag}-${RUN}`,
          eventType: 'deadline.reached',
          conditions: {},
          runAsUserGroupId: t.members[0]!.userGroupId,
        },
      });
      const mail = await db.mail.create({
        data: {
          title: `mail-${tag}-${RUN}`,
          date: new Date(),
          destinataireRoleId: role.roleId,
          dateButoire: wholeSecondsAgo(opts.dueMsAgo ?? 3 * hour + hour / 2),
        },
      });
      return { triggerId: trigger.wfTriggerId, mailId: mail.mailId };
    });
  }

  beforeAll(async () => {
    db = openTestDb();
    prisma = asPrismaClient(db);
    const mk = async (tag: string, suspended = false) => {
      const t = await createTestTenant(db, RUN, tag, { suspended, memberCount: 1 });
      created.push(t.tenantId);
      return t;
    };
    A = await mk('a');
    B = await mk('b');
    D = await mk('d');
    S = await mk('s', true);

    await inA(async () => {
      const role = await db.role.create({ data: { name: `role-${RUN}` } });
      ids.roleId = role.roleId;
      const def = await db.wfDefinition.create({ data: { name: `def-${RUN}` } });
      ids.definitionId = def.wfDefinitionId;
      const version = await db.wfDefinitionVersion.create({
        data: {
          definitionId: def.wfDefinitionId,
          versionNumber: 1,
          graph: { schemaVersion: 1, start: 'a', steps: [{ key: 'a', name: 'A', type: 'formulaire', next: [] }] },
        },
      });
      ids.versionId = version.wfDefinitionVersionId;

      const meta = await db.metaData.create({ data: { label: `meta-${RUN}`, dataType: 2 } });
      ids.metaDataId = meta.metaDataId;

      const runAs = A.members[0]!.userGroupId;
      const dTrigger = await db.wfTrigger.create({
        data: {
          definitionId: def.wfDefinitionId,
          name: `echeance-${RUN}`,
          eventType: 'deadline.reached',
          conditions: {},
          runAsUserGroupId: runAs,
        },
      });
      ids.deadlineTriggerId = dTrigger.wfTriggerId;
      const tTrigger = await db.wfTrigger.create({
        data: {
          definitionId: def.wfDefinitionId,
          name: `seuil-${RUN}`,
          eventType: 'threshold.crossed',
          conditions: { threshold: { metaDataId: meta.metaDataId, op: 'gt', value: 1000 } },
          runAsUserGroupId: runAs,
        },
      });
      ids.thresholdTriggerId = tTrigger.wfTriggerId;

      // Courrier échu (3 h) + courrier déjà traité (ne doit jamais être émis).
      const mail = await db.mail.create({
        data: {
          title: `mail-${RUN}`,
          date: new Date(),
          destinataireRoleId: role.roleId,
          dateButoire: wholeSecondsAgo(3 * hour + hour / 2),
        },
      });
      ids.mailId = mail.mailId;
      const done = await db.mail.create({
        data: {
          title: `mail-traite-${RUN}`,
          date: new Date(),
          destinataireRoleId: role.roleId,
          dateButoire: wholeSecondsAgo(3 * hour + hour / 2),
          dateTraited: new Date(),
        },
      });
      ids.otherMailId = done.mailId;

      // Trois documents : au-dessus du seuil, sous le seuil, valeur non numérique.
      const mkDoc = async (suffix: string, value: string) => {
        const doc = await db.document.create({ data: { label: `doc-${suffix}-${RUN}` } });
        await db.documentMetadataValue.create({
          data: { documentId: doc.documentId, metaDataId: meta.metaDataId, value },
        });
        return doc.documentId;
      };
      ids.documentId = await mkDoc('haut', '1500');
      ids.smallDocumentId = await mkDoc('bas', '999');
      ids.badDocumentId = await mkDoc('texte', '12abc');
    });
  });

  afterAll(async () => {
    const attempt = async (fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch {
        /* nettoyage au mieux : base jetable */
      }
    };
    await attempt(() =>
      inA(async () => {
        await db.wfInstance.deleteMany({ where: { wfInstanceId: { in: instanceIds } } });
        await db.wfTrigger.deleteMany({
          where: { wfTriggerId: { in: [ids.deadlineTriggerId, ids.thresholdTriggerId] } },
        });
        await db.document.deleteMany({
          where: { documentId: { in: [ids.documentId, ids.smallDocumentId, ids.badDocumentId] } },
        });
        await db.metaData.deleteMany({ where: { metaDataId: ids.metaDataId } });
        await db.mail.deleteMany({ where: { mailId: { in: [ids.mailId, ids.otherMailId] } } });
      }),
    );
    await attempt(() => suspendTestTenants(db, created));
    await db.$disconnect();
  });

  afterEach(async () => {
    while (cleanups.length > 0) {
      try {
        await inA(() => cleanups.pop()!());
      } catch {
        /* nettoyage au mieux : base jetable */
      }
    }
  });

  const mine = (events: WfEventPayload[], triggerId: number) =>
    events.filter((e) => e.triggerId === triggerId);

  it("émet pour l'échéance échue, puis plus une fois l'instance de la clé créée", async () => {
    const now = new Date();
    const first: WfEventPayload[] = [];
    await runDeadlineSweep(prisma, now, (e) => void first.push(e));
    const events = mine(first, ids.deadlineTriggerId);
    expect(events.map((e) => e.subjectId)).toEqual([String(ids.mailId)]); // le courrier traité est exclu
    const e = events[0]!;
    expect(e).toMatchObject({ type: 'deadline.reached', subjectType: 'mail', triggerId: ids.deadlineTriggerId });
    expect(e.fields.destinataireRoleId).toBe(ids.roleId);
    expect(e.fields.hoursOverdue).toBe(3);
    expect(e.occurrenceKey).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const key = triggerIdempotencyKey(ids.deadlineTriggerId, e);
    const instance = await inA(() =>
      db.wfInstance.create({
        data: {
          definitionId: ids.definitionId,
          definitionVersionId: ids.versionId,
          startedBy: A.members[0]!.userGroupId,
          triggerId: ids.deadlineTriggerId,
          idempotencyKey: key,
        },
      }),
    );
    instanceIds.push(instance.wfInstanceId);

    const second: WfEventPayload[] = [];
    await runDeadlineSweep(prisma, now, (ev) => void second.push(ev));
    expect(mine(second, ids.deadlineTriggerId)).toHaveLength(0);
  });

  it("émet pour le document au-dessus du seuil seulement, puis plus une fois l'instance créée", async () => {
    const now = new Date();
    const first: WfEventPayload[] = [];
    await runThresholdSweep(prisma, now, (e) => void first.push(e));
    const events = mine(first, ids.thresholdTriggerId);
    expect(events.map((e) => e.subjectId)).toEqual([String(ids.documentId)]);
    expect(events[0]!.fields).toMatchObject({ metaDataId: ids.metaDataId, value: 1500, thresholdValue: 1000 });

    const instance = await inA(() =>
      db.wfInstance.create({
        data: {
          definitionId: ids.definitionId,
          definitionVersionId: ids.versionId,
          startedBy: A.members[0]!.userGroupId,
          triggerId: ids.thresholdTriggerId,
          idempotencyKey: triggerIdempotencyKey(ids.thresholdTriggerId, events[0]!),
        },
      }),
    );
    instanceIds.push(instance.wfInstanceId);

    const second: WfEventPayload[] = [];
    await runThresholdSweep(prisma, now, (ev) => void second.push(ev));
    expect(mine(second, ids.thresholdTriggerId)).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // Conditions `match` reportées en SQL et pagination à curseur
  // -------------------------------------------------------------------------

  const mkDeadlineTrigger = async (match: Prisma.InputJsonValue[]) => {
    const t = await inA(() =>
      db.wfTrigger.create({
        data: {
          definitionId: ids.definitionId,
          name: `echeance-match-${RUN}-${Math.floor(Math.random() * 1e6)}`,
          eventType: 'deadline.reached',
          conditions: { match },
          runAsUserGroupId: A.members[0]!.userGroupId,
        },
      }),
    );
    cleanups.push(() => db.wfTrigger.deleteMany({ where: { wfTriggerId: t.wfTriggerId } }));
    return t.wfTriggerId;
  };

  const mkMails = async (count: number, status: number, dueMsAgo: number) => {
    const data = Array.from({ length: count }, (_, i) => ({
      title: `mail-bulk-${RUN}-${status}-${i}`,
      date: new Date(),
      destinataireRoleId: ids.roleId,
      status,
      dateButoire: wholeSecondsAgo(dueMsAgo),
    }));
    await inA(() => db.mail.createMany({ data }));
    cleanups.push(() => db.mail.deleteMany({ where: { title: { startsWith: `mail-bulk-${RUN}-${status}-` } } }));
  };

  const mkThresholdTrigger = async (metaDataId: number, match: Prisma.InputJsonValue[]) => {
    const t = await inA(() =>
      db.wfTrigger.create({
        data: {
          definitionId: ids.definitionId,
          name: `seuil-match-${RUN}-${Math.floor(Math.random() * 1e6)}`,
          eventType: 'threshold.crossed',
          conditions: { threshold: { metaDataId, op: 'gt', value: 1000 }, match },
          runAsUserGroupId: A.members[0]!.userGroupId,
        },
      }),
    );
    cleanups.push(() => db.wfTrigger.deleteMany({ where: { wfTriggerId: t.wfTriggerId } }));
    return t.wfTriggerId;
  };

  /** Une métadonnée entière dédiée (ou fournie) + `count` documents de valeur donnée, isolés des autres tests. */
  const mkDocuments = async (tag: string, count: number, value: number, meta?: number) =>
    inA(async () => {
      let metaDataId = meta;
      if (metaDataId === undefined) {
        const m = await db.metaData.create({ data: { label: `meta-${tag}-${RUN}`, dataType: 2 } });
        metaDataId = m.metaDataId;
        cleanups.push(() => db.metaData.deleteMany({ where: { metaDataId: m.metaDataId } }));
      }
      await db.document.createMany({
        data: Array.from({ length: count }, (_, i) => ({ label: `doc-${tag}-${RUN}-${value}-${i}` })),
      });
      const docs = await db.document.findMany({
        where: { label: { startsWith: `doc-${tag}-${RUN}-${value}-` } },
        select: { documentId: true },
        orderBy: { documentId: 'asc' },
      });
      await db.documentMetadataValue.createMany({
        data: docs.map((d) => ({ documentId: d.documentId, metaDataId: metaDataId as number, value: String(value) })),
      });
      cleanups.push(() => db.document.deleteMany({ where: { documentId: { in: docs.map((d) => d.documentId) } } }));
      return { metaDataId, documentIds: docs.map((d) => d.documentId) };
    });

  it('beaucoup de courriers non conformes ne masquent pas un courrier conforme (échéances)', async () => {
    // 230 courriers non conformes (statut 0), plus anciens donc triés AVANT le conforme (statut 3).
    await mkMails(230, 0, 20 * hour);
    await mkMails(1, 3, 2 * hour);
    const triggerId = await mkDeadlineTrigger([{ field: 'subject.status', op: 'eq', value: 3 }]);
    const events: WfEventPayload[] = [];
    const res = await runDeadlineSweep(prisma, new Date(), (e) => void events.push(e), undefined, createSweepCursors());
    const mineEvents = mine(events, triggerId);
    expect(mineEvents).toHaveLength(1);
    expect(mineEvents[0]!.fields.status).toBe(3);
    expect(res.errors).toBe(0);
  });

  it('neq et exists reportés en SQL : un champ NULL passe neq, pas exists', async () => {
    await mkMails(2, 1, 2 * hour); // confidentialite_id NULL
    const neq = await mkDeadlineTrigger([
      { field: 'subject.status', op: 'eq', value: 1 },
      { field: 'subject.confidentialiteId', op: 'neq', value: 5 },
    ]);
    const exists = await mkDeadlineTrigger([
      { field: 'subject.status', op: 'eq', value: 1 },
      { field: 'subject.confidentialiteId', op: 'exists' },
    ]);
    const events: WfEventPayload[] = [];
    await runDeadlineSweep(prisma, new Date(), (e) => void events.push(e), undefined, createSweepCursors());
    expect(mine(events, neq)).toHaveLength(2);
    expect(mine(events, exists)).toHaveLength(0);
  });

  it('plus de 200 courriers conformes : deux ticks émettent tout (curseur partagé, aucune instance créée)', async () => {
    await mkMails(230, 4, 5 * hour);
    const triggerId = await mkDeadlineTrigger([{ field: 'subject.status', op: 'eq', value: 4 }]);
    const cursors = createSweepCursors();
    const events: WfEventPayload[] = [];
    const now = new Date();
    await runDeadlineSweep(prisma, now, (e) => void events.push(e), undefined, cursors);
    expect(mine(events, triggerId)).toHaveLength(200);
    await runDeadlineSweep(prisma, now, (e) => void events.push(e), undefined, cursors);
    const all = mine(events, triggerId).map((e) => e.subjectId);
    expect(all).toHaveLength(230);
    expect(new Set(all).size).toBe(230);
    expect(cursors.deadlines.has(triggerId)).toBe(false); // cycle terminé
  });

  it('beaucoup de documents non conformes ne masquent pas un document conforme (seuils)', async () => {
    // Même métadonnée : 230 documents de valeur 5 000 000 (non conformes à `value lt 100000`), puis un de 50 000.
    const first = await mkDocuments('masque', 230, 5_000_000);
    const second = await mkDocuments('masque', 1, 50_000, first.metaDataId);
    const triggerId = await mkThresholdTrigger(first.metaDataId, [{ field: 'subject.value', op: 'lt', value: 100000 }]);
    const events: WfEventPayload[] = [];
    await runThresholdSweep(prisma, new Date(), (e) => void events.push(e), undefined, createSweepCursors());
    expect(mine(events, triggerId).map((e) => e.subjectId)).toEqual([String(second.documentIds[0])]);
  });

  it('plus de 200 documents conformes : deux ticks émettent tout (curseur partagé)', async () => {
    const docs = await mkDocuments('pages', 230, 5000);
    const triggerId = await mkThresholdTrigger(docs.metaDataId, []);
    const cursors = createSweepCursors();
    const events: WfEventPayload[] = [];
    await runThresholdSweep(prisma, new Date(), (e) => void events.push(e), undefined, cursors);
    expect(mine(events, triggerId)).toHaveLength(200);
    await runThresholdSweep(prisma, new Date(), (e) => void events.push(e), undefined, cursors);
    const all = mine(events, triggerId).map((e) => e.subjectId);
    expect(all).toHaveLength(230);
    expect(new Set(all)).toEqual(new Set(docs.documentIds.map(String)));
    expect(cursors.thresholds.has(triggerId)).toBe(false);
  });

  it('un document épuré (état 3) est exclu des seuils, un document archivé (état 1) est évalué', async () => {
    const docs = await mkDocuments('etat', 3, 5000);
    await inA(async () => {
      await db.document.update({ where: { documentId: docs.documentIds[0]! }, data: { documentState: 1 } });
      await db.document.update({ where: { documentId: docs.documentIds[1]! }, data: { documentState: 3 } });
    });
    const triggerId = await mkThresholdTrigger(docs.metaDataId, []);
    const events: WfEventPayload[] = [];
    await runThresholdSweep(prisma, new Date(), (e) => void events.push(e), undefined, createSweepCursors());
    expect(new Set(mine(events, triggerId).map((e) => e.subjectId))).toEqual(
      new Set([String(docs.documentIds[0]), String(docs.documentIds[2])]),
    );
  });

  // -------------------------------------------------------------------------
  // Multi-tenant : tick réel (global / ciblé), tenant suspendu, échéance tombée pendant une suspension
  // -------------------------------------------------------------------------

  const mailIdsOf = (t: TestTenant) =>
    runAsTenant(t.tenantId, async () => (await db.mail.findMany({ select: { mailId: true } })).map((m) => String(m.mailId)));

  it('un balayage dans le tenant A ne voit jamais les courriers ni les déclencheurs du tenant B', async () => {
    const b = await seedDeadlineSet(B, 'iso');
    await mkMails(1, 2, 2 * hour);
    const triggerA = await mkDeadlineTrigger([{ field: 'subject.status', op: 'eq', value: 2 }]);
    const events: WfEventPayload[] = [];
    await runDeadlineSweep(prisma, new Date(), (e) => void events.push(e));
    expect(mine(events, triggerA)).toHaveLength(1); // le balayage fonctionne bien pour A
    expect(mine(events, b.triggerId)).toHaveLength(0);
    expect(events.map((e) => e.subjectId)).not.toContain(String(b.mailId));
  });

  it('tick global : chaque tenant actif est balayé dans son contexte, le tenant suspendu est ignoré', async () => {
    const b = await seedDeadlineSet(B, 'tick');
    const s = await seedDeadlineSet(S, 'tick');
    const events: WfEventPayload[] = [];
    const processor = createWorkflowSweepsProcessor(prisma, { emit: (e) => void events.push(e) });
    const res = await processor();
    expect(res.tenantsFailed).toBe(0);
    expect(res.tenants).toBeGreaterThanOrEqual(3); // A, B, D (S est suspendu)

    // Le déclencheur d'un tenant n'émet que pour les courriers de CE tenant.
    const [ownB, ownA] = await Promise.all([mailIdsOf(B), mailIdsOf(A)]);
    const emittedB = mine(events, b.triggerId).map((e) => e.subjectId);
    expect(emittedB).toContain(String(b.mailId));
    expect(emittedB.every((id) => ownB.includes(id))).toBe(true);
    const emittedA = mine(events, ids.deadlineTriggerId).map((e) => e.subjectId);
    expect(emittedA.every((id) => ownA.includes(id))).toBe(true);
    // Tenant suspendu : rien n'est émis, ni en tick global ni en tick ciblé.
    expect(mine(events, s.triggerId)).toHaveLength(0);
    const targeted = await processor({ tenantId: S.tenantId });
    expect(targeted).toMatchObject({ tenants: 0, tenantsSkipped: 1 });
    expect(mine(events, s.triggerId)).toHaveLength(0);
  });

  it('échéance tombée pendant une suspension passée : signalée (duringSuspension), une émission, les autres non marquées', async () => {
    const now = Date.now();
    const inside = await seedDeadlineSet(D, 'dans', { dueMsAgo: 7 * hour + hour / 2 });
    const outside = await runAsTenant(D.tenantId, () =>
      db.mail.create({
        data: {
          title: `mail-hors-${RUN}`,
          date: new Date(),
          destinataireRoleId: null,
          destinataireExpediteur: D.members[0]!.userGroupId,
          dateButoire: wholeSecondsAgo(hour + hour / 2),
        },
      }),
    );
    await runAsPlatform(async () => {
      await db.tenantSuspension.create({
        data: {
          tenantId: D.tenantId,
          action: 'suspend',
          reason: 'test',
          createdAt: new Date(Math.floor((now - 10 * hour) / 1000) * 1000),
        },
      });
      await db.tenantSuspension.create({
        data: {
          tenantId: D.tenantId,
          action: 'reactivate',
          reason: 'test',
          createdAt: new Date(Math.floor((now - 5 * hour) / 1000) * 1000),
        },
      });
    });
    const events: WfEventPayload[] = [];
    const processor = createWorkflowSweepsProcessor(prisma, { emit: (e) => void events.push(e) });
    const res = await processor({ tenantId: D.tenantId });
    expect(res).toMatchObject({ tenants: 1, tenantsSkipped: 0 });
    const own = mine(events, inside.triggerId);
    expect(own.map((e) => e.subjectId).sort()).toEqual([String(inside.mailId), String(outside.mailId)].sort());
    const flagged = own.filter((e) => e.duringSuspension === true).map((e) => e.subjectId);
    expect(flagged).toEqual([String(inside.mailId)]);
  });
});
