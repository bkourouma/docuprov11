import {
  Prisma,
  getTenantContext,
  getTenantScope,
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  type DmmfDatamodelLike,
} from '@archivage/db';
import { WfActorKind } from '@archivage/types';
import { createFakeClient, InMemoryDb } from '../../common/tenant/in-memory-prisma.fake';
import { AgentEventSink } from './agent-event-sink.service';

// Faux client : opérations de modèle cloisonnées par le VRAI crochet de l'extension (DMMF du client
// généré) ; le comptage brut est interprété d'après son texte, le filtre tenant n'étant appliqué que
// s'il figure dans la requête (comme en PostgreSQL). Tenants 1 et 2.

const DATAMODEL = Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike;
const T1 = 1;
const T2 = 2;

interface Captured {
  sql: string;
  values: unknown[];
  contextTenant: number | null;
}

function paramAfter(q: Prisma.Sql, marker: string): unknown {
  const at = q.sql.indexOf(marker);
  if (at < 0) return undefined;
  return q.values[q.sql.slice(0, at + marker.length).split('?').length - 2];
}

function setup() {
  const db = new InMemoryDb(DATAMODEL as never);
  const client = createFakeClient(db, DATAMODEL as never) as unknown as Record<string, unknown>;
  const captured: Captured[] = [];
  const prisma = {
    ...client,
    $queryRaw: (strings: TemplateStringsArray, ...values: unknown[]) =>
      Promise.resolve().then(() => {
        if (!getTenantScope()) throw new TenantContextMissingError();
        const q = Prisma.sql(strings, ...(values as Prisma.Sql[]));
        captured.push({ sql: q.sql, values: q.values, contextTenant: getTenantContext()?.tenantId ?? null });
        const tenant = paramAfter(q, '"tenant_id" = ?');
        const instance = paramAfter(q, '"instance_id" = ?');
        const tool = paramAfter(q, `"decision"->>'tool' = ?`);
        const n = db
          .rows('WfEventLog')
          .filter(
            (r) =>
              (tenant === undefined || r.tenantId === tenant) &&
              r.instanceId === instance &&
              r.eventType === 'agent.tool_called' &&
              (r.decision as { tool?: string } | null)?.tool === tool,
          ).length;
        return [{ n: BigInt(n) }];
      }),
  };
  // Instance 100 (tâche 1000) au tenant 1 ; instance 200 (tâche 2000) au tenant 2.
  db.rows('WfInstance').push({ wfInstanceId: 100n, tenantId: T1 }, { wfInstanceId: 200n, tenantId: T2 });
  db.rows('WfTask').push({ wfTaskId: 1000n, instanceId: 100n, tenantId: T1 }, { wfTaskId: 2000n, instanceId: 200n, tenantId: T2 });
  const sink = new AgentEventSink(prisma as never);
  const warn = jest.spyOn(sink['logger'], 'warn').mockImplementation(() => undefined);
  return { db, sink, captured, warn, logs: () => db.rows('WfEventLog') };
}

const toolCalled = (instanceId: string, tool: string, taskId?: string) => ({
  instanceId,
  taskId,
  eventType: 'agent.tool_called',
  decision: { tool },
});

describe('AgentEventSink.append', () => {
  it('écrit l’événement dans le tenant courant, acteur agent, explication tronquée', async () => {
    const { sink, logs } = setup();
    await runAsTenant(T1, () =>
      sink.append({ ...toolCalled('100', 'lire_document', '1000'), stepKey: 's1', explanation: 'x'.repeat(3000) }),
    );
    expect(logs()).toHaveLength(1);
    expect(logs()[0]).toMatchObject({
      tenantId: T1,
      instanceId: 100n,
      taskId: 1000n,
      stepKey: 's1',
      actorKind: WfActorKind.Agent,
      decision: { tool: 'lire_document' },
    });
    expect(String(logs()[0]!.explanation)).toHaveLength(2000);
  });

  it('instance d’un autre tenant : rien n’est écrit, aucune erreur levée', async () => {
    const { sink, logs, warn } = setup();
    await expect(runAsTenant(T1, () => sink.append(toolCalled('200', 'lire_document')))).resolves.toBeUndefined();
    await expect(runAsTenant(T2, () => sink.append(toolCalled('100', 'lire_document')))).resolves.toBeUndefined();
    expect(logs()).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('tâche d’une autre instance ou d’un autre tenant : rien n’est écrit', async () => {
    const { sink, logs } = setup();
    await runAsTenant(T1, () => sink.append(toolCalled('100', 'lire_document', '2000')));
    await runAsTenant(T2, () => sink.append(toolCalled('200', 'lire_document', '1000')));
    expect(logs()).toHaveLength(0);
  });

  it('hors contexte tenant (ou plateforme) : rien n’est écrit, aucune erreur levée', async () => {
    const { sink, logs, warn } = setup();
    await expect(sink.append(toolCalled('100', 'lire_document'))).resolves.toBeUndefined();
    await expect(runAsPlatform(() => sink.append(toolCalled('100', 'lire_document')))).resolves.toBeUndefined();
    expect(logs()).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe('AgentEventSink.countToolCalls', () => {
  it('compte les appels de l’outil dans l’instance, pour le tenant courant seulement', async () => {
    const { sink, db } = setup();
    await runAsTenant(T1, async () => {
      await sink.append(toolCalled('100', 'lire_document'));
      await sink.append(toolCalled('100', 'lire_document'));
      await sink.append(toolCalled('100', 'rechercher_documents'));
    });
    // Ligne parasite d'un autre tenant portant le même identifiant d'instance (cas fabriqué).
    db.rows('WfEventLog').push({ tenantId: T2, instanceId: 100n, eventType: 'agent.tool_called', decision: { tool: 'lire_document' } });
    expect(await runAsTenant(T1, () => sink.countToolCalls('100', 'lire_document'))).toBe(2);
    expect(await runAsTenant(T2, () => sink.countToolCalls('100', 'lire_document'))).toBe(1);
    expect(await runAsTenant(T2, () => sink.countToolCalls('200', 'lire_document'))).toBe(0);
  });

  it('SQL brut : le tenant courant est lié en paramètre', async () => {
    const { sink, captured } = setup();
    for (const tenantId of [T1, T2]) await runAsTenant(tenantId, () => sink.countToolCalls('100', 'lire_document'));
    expect(captured).toHaveLength(2);
    captured.forEach((c, i) => {
      const tenantId = i === 0 ? T1 : T2;
      expect(c.sql).toContain('"tenant_id" = ?');
      expect(c.contextTenant).toBe(tenantId);
      expect(paramAfter({ sql: c.sql, values: c.values } as Prisma.Sql, '"tenant_id" = ?')).toBe(tenantId);
    });
  });

  it('hors contexte tenant (y compris plateforme) : la requête échoue, rien n’est lu', async () => {
    const { sink, captured } = setup();
    await expect(sink.countToolCalls('100', 'lire_document')).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => sink.countToolCalls('100', 'lire_document'))).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    expect(captured).toHaveLength(0);
  });
});
