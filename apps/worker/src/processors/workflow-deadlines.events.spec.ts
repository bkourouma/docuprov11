// Docu-Flow W3 - émetteur d'événements : jamais d'exception, jamais de blocage, no-op sans initialisation.
import { runAsPlatform, runAsTenant } from '@archivage/db';
import {
  documentDepositedPayload,
  mailDeadlinePayload,
  emitWorkflowEvent,
  safeEmitDocumentDeposited,
  initWorkflowEventEmitter,
  workflowEventJobId,
  WF_EVENT_JOB_OPTIONS,
  type WfEventPayload,
} from './workflow-deadlines.events';

const EVENT: WfEventPayload = {
  type: 'deadline.reached',
  subjectType: 'mail',
  subjectId: '42',
  occurredAt: '2026-11-21T10:00:00.000Z',
  occurrenceKey: '2026-11-21',
  triggerId: 7,
  fields: { hoursOverdue: 2 },
};

const emitAs = (tenantId: number, event: WfEventPayload) => runAsTenant(tenantId, () => emitWorkflowEvent(event));

const flush = () => new Promise((r) => setImmediate(r));

describe('émetteur d\'événements workflow', () => {
  afterEach(() => initWorkflowEventEmitter(null));

  it('non initialisé : ne fait rien et ne lève pas', () => {
    expect(() => emitWorkflowEvent(EVENT)).not.toThrow();
  });

  it('émet un job avec identifiant sans ":" et options de rétention', () => {
    const add = jest.fn().mockResolvedValue(undefined);
    initWorkflowEventEmitter({ add });
    emitAs(1, EVENT);
    expect(add).toHaveBeenCalledTimes(1);
    const [name, data, opts] = add.mock.calls[0]!;
    expect(name).toBe('wf-event');
    expect(data).toEqual({ ...EVENT, tenantId: 1 });
    expect(opts.jobId).not.toContain(':');
    expect(opts.jobId).toBe('wfe_n1_deadline.reached_mail_42_2026-11-21_t7');
    expect(opts).toMatchObject({
      attempts: 3,
      backoff: { type: 'exponential' },
      removeOnComplete: { age: 3600, count: 1000 },
      removeOnFail: { age: 86400 },
    });
    expect(WF_EVENT_JOB_OPTIONS.attempts).toBe(3);
  });

  it('le tenant du CONTEXTE est porté par le job (entier) ; deux tenants, deux identifiants de job', () => {
    const add = jest.fn().mockResolvedValue(undefined);
    initWorkflowEventEmitter({ add });
    emitAs(1, EVENT);
    emitAs(2, EVENT);
    const [, first, firstOpts] = add.mock.calls[0]!;
    const [, second, secondOpts] = add.mock.calls[1]!;
    expect(first.tenantId).toBe(1);
    expect(second.tenantId).toBe(2);
    expect(Number.isInteger(second.tenantId)).toBe(true);
    expect(firstOpts.jobId).not.toBe(secondOpts.jobId);
  });

  it('un tenantId présent dans l’événement ne l’emporte jamais sur le contexte', () => {
    const add = jest.fn().mockResolvedValue(undefined);
    initWorkflowEventEmitter({ add });
    emitAs(3, { ...EVENT, tenantId: 99 } as WfEventPayload);
    expect(add.mock.calls[0]![1].tenantId).toBe(3);
  });

  it('hors contexte tenant (émetteur initialisé) : échec explicite, rien n’est posé dans la file', () => {
    const add = jest.fn().mockResolvedValue(undefined);
    initWorkflowEventEmitter({ add });
    expect(() => emitWorkflowEvent(EVENT)).toThrow(expect.objectContaining({ code: 'TENANT_CONTEXT_MISSING' }));
    expect(() => runAsPlatform(() => emitWorkflowEvent(EVENT))).toThrow(
      expect.objectContaining({ code: 'TENANT_CONTEXT_MISSING' }),
    );
    expect(add).not.toHaveBeenCalled();
  });

  it('remplace ":" y compris dans l\'occurrence', () => {
    expect(workflowEventJobId({ ...EVENT, occurrenceKey: 'a:b:c' }, 1)).not.toContain(':');
  });

  it('queue.add qui rejette : aucune exception, échec journalisé sans contenu', async () => {
    const add = jest.fn().mockRejectedValue(new Error('redis down'));
    const warn = jest.fn();
    initWorkflowEventEmitter({ add }, { warn });
    expect(() => emitAs(1, EVENT)).not.toThrow();
    await flush();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls[0])).not.toContain('redis down');
  });

  it('queue.add qui lève de façon synchrone : aucune exception', () => {
    const add = jest.fn(() => {
      throw new Error('boom');
    });
    initWorkflowEventEmitter({ add: add as never });
    expect(() => emitAs(1, EVENT)).not.toThrow();
  });

  it('un journal défaillant ne fait pas échouer non plus', async () => {
    const add = jest.fn().mockRejectedValue(new Error('x'));
    initWorkflowEventEmitter({ add }, {
      warn: () => {
        throw new Error('log cassé');
      },
    });
    expect(() => emitAs(1, EVENT)).not.toThrow();
    await flush();
  });

  it('ne bloque pas : retourne avant la résolution de la file', () => {
    let resolve!: () => void;
    const add = jest.fn(() => new Promise<void>((r) => (resolve = r)));
    initWorkflowEventEmitter({ add });
    expect(emitAs(1, EVENT)).toBeUndefined();
    resolve();
  });
});

describe('documentDepositedPayload', () => {
  it('champs du catalogue seulement, absents = null, jamais de texte libre', () => {
    const doc = { documentId: 5, dossierId: 3, label: 'Contrat confidentiel', overview: 'texte' } as never;
    const e = documentDepositedPayload(doc, { source: 'externe', pageCount: null }, new Date('2026-11-21T10:00:00Z'));
    expect(e).toMatchObject({ type: 'document.deposited', subjectType: 'document', subjectId: '5' });
    expect(e.fields).toEqual({
      documentTypeId: null,
      planId: null,
      locationId: null,
      dossierId: 3,
      confidentialiteId: null,
      batchId: null,
      createdBy: null,
      pageCount: null,
      source: 'externe',
    });
    expect(JSON.stringify(e)).not.toContain('Contrat');
  });
});

describe('safeEmitDocumentDeposited', () => {
  afterEach(() => initWorkflowEventEmitter(null));

  it("émet l'événement document.deposited", () => {
    const emit = jest.fn();
    safeEmitDocumentDeposited({ documentId: 5, documentTypeId: 2 }, { source: 'externe', pageCount: 3 }, emit);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit.mock.calls[0][0]).toMatchObject({ type: 'document.deposited', subjectId: '5' });
  });

  it('constructeur qui lève (document invalide) : aucune exception, journalisé', () => {
    const warn = jest.fn();
    initWorkflowEventEmitter(null, { warn });
    const emit = jest.fn();
    expect(() => safeEmitDocumentDeposited(null as never, { source: 'fusion' }, emit)).not.toThrow();
    expect(emit).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('émetteur qui lève : aucune exception, même si le journal lève aussi', () => {
    initWorkflowEventEmitter(null, {
      warn: () => {
        throw new Error('log');
      },
    });
    const emit = () => {
      throw new Error('file en panne');
    };
    expect(() => safeEmitDocumentDeposited({ documentId: 1 }, { source: 'acquisition' }, emit)).not.toThrow();
  });

  it('sans émetteur initialisé : ne fait rien', () => {
    expect(() => safeEmitDocumentDeposited({ documentId: 1 }, { source: 'acquisition' })).not.toThrow();
  });
});

describe('mailDeadlinePayload — échéance arrivée à terme pendant une suspension', () => {
  const row = {
    mailId: 5, mailType: 0, status: 1, mailNatureId: null, confidentialiteId: null, externalEntityId: null,
    destinataireRoleId: null, destinataireUserGroupId: null, dateButoire: new Date('2026-11-20T12:00:00Z'),
  };
  const now = new Date('2026-11-21T10:00:00Z');

  it('porte la clé de premier niveau duringSuspension, sans toucher aux champs du catalogue ni à la clé d’occurrence', () => {
    const flagged = mailDeadlinePayload(row, now, 7, { duringSuspension: true });
    const plain = mailDeadlinePayload(row, now, 7);
    expect(flagged.duringSuspension).toBe(true);
    expect(flagged.fields).toEqual(plain.fields);
    expect(flagged.occurrenceKey).toBe(plain.occurrenceKey);
    expect('duringSuspension' in plain).toBe(false);
  });
});
