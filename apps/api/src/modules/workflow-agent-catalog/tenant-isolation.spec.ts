import { currentTenantId, runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import { ActionApplierRegistry } from './appliers/action-applier.registry';
import { DelegationApplier } from './appliers/delegation.applier';
import { DraftReplyApplier } from './appliers/draft-reply.applier';
import { EffectDispatcher } from './appliers/effect-dispatcher';
import { ImputableActorsService } from './appliers/imputable-actors.service';
import { ImputationCourrierApplier } from './appliers/imputation.applier';
import { RelanceApplier } from './appliers/relance.applier';
import { lockMailInputationRow, lockMailRow } from './appliers/row-locks';
import { EffectRefusedError, type ApplierContext, type ImputableActorsPort } from './catalog.contracts';
import { countInstanceRelancesToday } from './shared/relance-cap';
import { CatalogDataAdapter } from './tools/catalog-data.adapter';
import { TemplatesService } from './templates/templates.service';

jest.mock('../collab/documents/collab-documents.service', () => ({ CollabDocumentsService: class {} }));
jest.mock('../drafting/drafting.service', () => ({ DraftingService: class DraftingService {} }));
jest.mock('@archivage/storage', () => ({ DiskFileStore: jest.fn().mockImplementation(() => ({ remove: jest.fn() })) }));

// Isolation par tenant du catalogue d'agents : SQL brut borné au tenant courant, lectures relues dans le tenant,
// élément d'un autre tenant indiscernable d'un élément inexistant, aucune écriture.

const NOW = new Date('2026-11-22T09:00:00.000Z');
const LATE = new Date('2026-11-01T00:00:00.000Z');
const validator: AuthUser = { userId: 21, username: 'v', isAdmin: false, userGroupId: 20 };
const launcher: AuthUser = { userId: 11, username: 'l', isAdmin: false, userGroupId: 10 };

/** Données de deux tenants : mêmes identifiants métier absents de l'autre tenant (courrier 3 / imputation 50 / acteur 30 = tenant 2). */
interface Row {
  tenantId: number;
}
const MAILS: Array<Row & { mailId: number; title: string }> = [
  { tenantId: 1, mailId: 1, title: 'Courrier du tenant 1' },
  { tenantId: 2, mailId: 3, title: 'Courrier du tenant 2' },
];
const INPUTATIONS: Array<Row & Record<string, unknown>> = [
  { tenantId: 1, mailInputationId: 10, mailId: 1, userId: 5, dateTreated: null, deadline: LATE, createdBy: 11, mailInputationTypeId: 10, instructions: null },
  { tenantId: 2, mailInputationId: 50, mailId: 3, userId: 30, dateTreated: null, deadline: LATE, createdBy: 11, mailInputationTypeId: 10, instructions: null },
];
const GROUPS: Array<Row & { userGroupId: number; user: { isAdmin: boolean; role: null; isDisabled: boolean; fullName: string; username: string } }> = [
  { tenantId: 1, userGroupId: 5, user: { isAdmin: true, role: null, isDisabled: false, fullName: 'Acteur T1', username: 'a1' } },
  { tenantId: 2, userGroupId: 30, user: { isAdmin: true, role: null, isDisabled: false, fullName: 'Acteur T2', username: 'a2' } },
];
const TYPES: Array<Row & { mailInputationTypeId: number; label: string; suivi: boolean; isActive: boolean }> = [
  { tenantId: 1, mailInputationTypeId: 10, label: 'Pour Suivi', suivi: true, isActive: true },
  { tenantId: 2, mailInputationTypeId: 99, label: 'Type du tenant 2', suivi: false, isActive: true },
];

const mine = <T extends Row>(rows: T[]): T[] => rows.filter((r) => r.tenantId === currentTenantId());

/** Faux client : toute lecture est bornée au tenant courant, comme l'extension Prisma. */
function makeTx() {
  const writes: string[] = [];
  const raw: Array<{ sql: string; values: unknown[] }> = [];
  const tx = {
    $queryRaw: jest.fn(async (q: { sql: string; values: unknown[] }) => {
      raw.push(q);
      return [];
    }),
    mail: {
      findFirst: jest.fn(async ({ where }: { where: { mailId: number } }) => mine(MAILS).find((m) => m.mailId === where.mailId) ?? null),
      findUnique: jest.fn(async ({ where }: { where: { mailId: number } }) => mine(MAILS).find((m) => m.mailId === where.mailId) ?? null),
    },
    mailInputation: {
      findUnique: jest.fn(async ({ where }: { where: { mailInputationId: number } }) => mine(INPUTATIONS).find((i) => i.mailInputationId === where.mailInputationId) ?? null),
      findFirst: jest.fn(async () => null),
      create: jest.fn(async () => {
        writes.push('mailInputation.create');
        return { mailInputationId: 900 };
      }),
      update: jest.fn(async () => {
        writes.push('mailInputation.update');
        return {};
      }),
    },
    mailInputationType: {
      findMany: jest.fn(async ({ where }: { where: { mailInputationTypeId?: { in: number[] } } }) =>
        mine(TYPES).filter((t) => t.isActive && (!where.mailInputationTypeId || where.mailInputationTypeId.in.includes(t.mailInputationTypeId))),
      ),
    },
    appUserGroup: {
      findUnique: jest.fn(async ({ where }: { where: { userGroupId: number } }) => mine(GROUPS).find((g) => g.userGroupId === where.userGroupId) ?? null),
    },
    notification: {
      create: jest.fn(async () => {
        writes.push('notification.create');
        return {};
      }),
      count: jest.fn(async () => 0),
    },
  };
  return { tx, writes, raw };
}

function makeCtx(tx: unknown, stepConfig: Record<string, unknown> = {}): ApplierContext {
  return {
    tx,
    now: NOW,
    instanceId: '100',
    taskId: '7',
    stepKey: 'agent',
    definitionVersionId: 1,
    subject: { type: 'mail', id: '1' },
    input: {},
    stepConfig,
    validatorPrincipal: { userGroupId: 20, userId: 21, groupIds: [], roleId: null },
    rights: {
      validator,
      launcher,
      requireAnyMenu: jest.fn(async () => undefined),
      requireMailReadable: jest.fn(async () => undefined),
    },
    scratch: new Map(),
  } as unknown as ApplierContext;
}

/** Acteurs imputables : s'appuient sur l'annuaire du tenant courant (faux client borné au tenant). */
const actorsOf = (): ImputableActorsPort => ({
  canImpute: jest.fn(async () => true),
  isImputable: jest.fn(async (_u: AuthUser, id: number) => mine(GROUPS).some((g) => g.userGroupId === id)),
  list: jest.fn(async () => []),
});

async function refusalCode(fn: () => Promise<unknown>): Promise<{ code: string; message: string }> {
  try {
    await fn();
  } catch (e) {
    if (e instanceof EffectRefusedError) return { code: e.code, message: e.message };
    throw e;
  }
  throw new Error('refus attendu');
}

describe('SQL brut : verrous de ligne et plafond de relances', () => {
  const db = () => {
    const calls: Array<{ sql: string; values: unknown[] }> = [];
    return { calls, db: { $queryRaw: jest.fn(async (q: { sql: string; values: unknown[] }) => (calls.push(q), [{ n: 2n }])) } as never };
  };

  it('lockMailRow : tenant lié en paramètre, avant l’identifiant', async () => {
    const { calls, db: d } = db();
    await runAsTenant(7, () => lockMailRow(d, 3));
    expect(calls[0]!.sql).toContain('"tenant_id" = ?');
    expect(calls[0]!.values).toEqual([7, 3]);
  });

  it('lockMailInputationRow : tenant lié en paramètre', async () => {
    const { calls, db: d } = db();
    await runAsTenant(7, () => lockMailInputationRow(d, 50));
    expect(calls[0]!.sql).toContain('"tenant_id" = ?');
    expect(calls[0]!.values).toEqual([7, 50]);
  });

  it('countInstanceRelancesToday : tenant lié sur le journal, valeurs propres au tenant courant', async () => {
    const { calls, db: d } = db();
    expect(await runAsTenant(4, () => countInstanceRelancesToday(d, '12', NOW))).toBe(2);
    expect(calls[0]!.sql).toContain('"e"."tenant_id" = ?');
    expect(calls[0]!.values[0]).toBe(4);
    const other = db();
    await runAsTenant(5, () => countInstanceRelancesToday(other.db, '12', NOW));
    expect(other.calls[0]!.values[0]).toBe(5);
  });

  it('identifiant d’instance invalide : 0 sans requête', async () => {
    const { calls, db: d } = db();
    expect(await runAsTenant(4, () => countInstanceRelancesToday(d, 'abc', NOW))).toBe(0);
    expect(calls).toHaveLength(0);
  });

  it('hors contexte tenant (et en contexte plateforme) : échec, aucune requête', async () => {
    const { calls, db: d } = db();
    await expect(lockMailRow(d, 1)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(lockMailInputationRow(d, 1)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(countInstanceRelancesToday(d, '1', NOW)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => lockMailRow(d, 1))).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(calls).toHaveLength(0);
  });
});

describe('applicateurs : élément d’un autre tenant = élément inexistant, aucune écriture', () => {
  it('imputation : courrier du tenant 2 vu du tenant 1 = courrier inexistant', async () => {
    const applier = new ImputationCourrierApplier(actorsOf());
    const run = async (mailId: number) => {
      const { tx, writes } = makeTx();
      const args = applier.parse({ mailId, recipients: [{ userGroupId: 5, mailInputationTypeId: 10 }], rationale: 'x' });
      const res = await refusalCode(() => runAsTenant(1, () => applier.apply(makeCtx(tx), args)));
      expect(writes).toEqual([]);
      return res;
    };
    const foreign = await run(3);
    const missing = await run(98765);
    expect(foreign.code).toBe('mail_not_found');
    expect(foreign).toEqual({ ...missing, message: foreign.message });
  });

  it('imputation : destinataire du tenant 2 non imputable, rien écrit', async () => {
    const applier = new ImputationCourrierApplier(actorsOf());
    const { tx, writes } = makeTx();
    const args = applier.parse({ mailId: 1, recipients: [{ userGroupId: 30, mailInputationTypeId: 10 }], rationale: 'x' });
    const res = await refusalCode(() => runAsTenant(1, () => applier.apply(makeCtx(tx), args)));
    expect(res.code).toBe('recipient_not_imputable');
    expect(writes).toEqual([]);
  });

  it('imputation : type d’imputation du tenant 2 = type inconnu', async () => {
    const applier = new ImputationCourrierApplier(actorsOf());
    const { tx, writes } = makeTx();
    const args = applier.parse({ mailId: 1, recipients: [{ userGroupId: 5, mailInputationTypeId: 99 }], rationale: 'x' });
    expect((await refusalCode(() => runAsTenant(1, () => applier.apply(makeCtx(tx), args)))).code).toBe('inputation_type_invalid');
    expect(writes).toEqual([]);
  });

  it('relance : imputation du tenant 2 = imputation inexistante, rien écrit', async () => {
    const applier = new RelanceApplier();
    const run = async (mailInputationId: number) => {
      const { tx, writes } = makeTx();
      const args = applier.parse({ mailId: 3, mailInputationId, recipientUserGroupId: 30, message: 'Merci' });
      const res = await refusalCode(() => runAsTenant(1, () => applier.apply(makeCtx(tx), args)));
      expect(writes).toEqual([]);
      return res;
    };
    const foreign = await run(50);
    const missing = await run(98765);
    expect(foreign).toEqual(missing);
    expect(foreign.code).toBe('inputation_not_found');
  });

  it('délégation : imputation source du tenant 2 = inexistante, rien écrit', async () => {
    const actors = actorsOf();
    const applier = new DelegationApplier(actors);
    const run = async (mailInputationId: number) => {
      const { tx, writes } = makeTx();
      const args = applier.parse({ mailId: 3, mailInputationId, delegateUserGroupId: 5, rationale: 'x' });
      const res = await refusalCode(() => runAsTenant(1, () => applier.apply(makeCtx(tx, { delegates: [{ userGroupId: 5 }] }), args)));
      expect(writes).toEqual([]);
      return res;
    };
    const foreign = await run(50);
    const missing = await run(98765);
    expect(foreign).toEqual(missing);
    expect(foreign.code).toBe('inputation_not_found');
  });

  it('relance : verrous bornés au tenant du contexte', async () => {
    const applier = new RelanceApplier();
    const { tx, raw } = makeTx();
    const args = applier.parse({ mailId: 3, mailInputationId: 50, recipientUserGroupId: 30, message: 'Merci' });
    await refusalCode(() => runAsTenant(1, () => applier.apply(makeCtx(tx), args)));
    expect(raw).toHaveLength(2);
    for (const q of raw) expect(q.values[0]).toBe(1);
    const second = makeTx();
    await runAsTenant(2, () => applier.apply(makeCtx(second.tx), args)).catch(() => undefined);
    for (const q of second.raw) expect(q.values[0]).toBe(2);
  });

  it('répartiteur : refuse hors contexte tenant (y compris plateforme), sans rien lire', async () => {
    const identity = { resolve: jest.fn() };
    const dispatcher = new EffectDispatcher(new ActionApplierRegistry(), identity as never, { create: jest.fn() } as never);
    const input = { actions: [], tx: {}, now: NOW } as never;
    await expect(dispatcher.apply(input)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => dispatcher.apply(input))).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(identity.resolve).not.toHaveBeenCalled();
  });

  it('brouillon : la compensation rouvre le contexte du tenant d’origine', async () => {
    const seen: number[] = [];
    const prisma = {
      document: {
        findUnique: jest.fn(async () => {
          seen.push(currentTenantId());
          return null;
        }),
        delete: jest.fn(),
      },
    };
    const collab = { createDocumentFromHtml: jest.fn(async () => ({ documentId: 77 })) };
    const applier = new DraftReplyApplier(collab as never, prisma as unknown as PrismaService, { getOrThrow: () => 'x' } as never);
    const tx = {
      appUserGroup: { findMany: jest.fn(async () => [{ userGroupId: 20 }, { userGroupId: 10 }]) },
      appUser: { findUnique: jest.fn(async () => ({ isDisabled: false, roleId: null, role: null })) },
      gedSpace: {
        findUnique: jest.fn(async () => ({ kind: 'shared', isActive: true, ownerUserGroupId: 20, members: [] })),
      },
    };
    const ctx = makeCtx(tx);
    const res = await runAsTenant(6, () =>
      applier.apply(ctx, applier.parse({ templateId: 'attestation', label: 'R', draftHtml: '<p>x</p>', spaceId: 5 })),
    );
    await res.compensate?.(); // appelée hors du contexte d'origine
    expect(seen).toEqual([6]);
  });
});

describe('acteurs imputables et outils de données : lecture dans le tenant courant seulement', () => {
  const prismaOf = () => ({
    appUserGroup: {
      findUnique: jest.fn(async ({ where }: { where: { userGroupId: number } }) => mine(GROUPS).find((g) => g.userGroupId === where.userGroupId) ?? null),
      findMany: jest.fn(),
    },
    appUser: { findUnique: jest.fn(async () => ({ isAdmin: true, isDisabled: false, role: null })) },
    mailInputationType: {
      findFirst: jest.fn(async ({ where }: { where: { mailInputationTypeId: number } }) => mine(TYPES).find((t) => t.mailInputationTypeId === where.mailInputationTypeId) ?? null),
      findMany: jest.fn(async () => mine(TYPES)),
    },
    mailInputation: { count: jest.fn(async () => 0) },
  });
  const user = { ...launcher, userGroupId: 10 } as AuthUser;

  it('ImputableActorsService.isImputable : acteur du tenant 2 = acteur inexistant', async () => {
    const service = new ImputableActorsService(prismaOf() as unknown as PrismaService);
    expect(await runAsTenant(1, () => service.isImputable(user, 5))).toBe(true);
    const foreign = await runAsTenant(1, () => service.isImputable(user, 30));
    const missing = await runAsTenant(1, () => service.isImputable(user, 98765));
    expect(foreign).toBe(false);
    expect(foreign).toBe(missing);
  });

  const adapterOf = (prisma: unknown) =>
    new CatalogDataAdapter(prisma as PrismaService, {} as never, {} as never, {} as never, {} as never, {} as never, actorsOf(), {} as never);

  it('resolveActiveActor et getActiveInputationType : rien du tenant 2 vu du tenant 1', async () => {
    const adapter = adapterOf(prismaOf());
    expect(await runAsTenant(1, () => adapter.resolveActiveActor(5))).toMatchObject({ userGroupId: 5, label: 'Acteur T1' });
    expect(await runAsTenant(1, () => adapter.resolveActiveActor(30))).toBeNull();
    expect(await runAsTenant(2, () => adapter.resolveActiveActor(5))).toBeNull();
    expect(await runAsTenant(1, () => adapter.getActiveInputationType(99))).toBeNull();
    expect(await runAsTenant(2, () => adapter.getActiveInputationType(99))).toMatchObject({ id: 99 });
  });

  it('readImputables : types actifs du tenant courant seulement', async () => {
    const adapter = adapterOf(prismaOf());
    const out = await runAsTenant(1, () => adapter.readImputables(user, { limit: 5 }));
    expect(out.types.map((t) => t.id)).toEqual([10]);
  });

  it('comptage des relances : SQL du journal borné au tenant courant', async () => {
    const prisma = { ...prismaOf(), notification: { count: jest.fn(async () => 1) }, $queryRaw: jest.fn(async () => [{ n: 3n }]) };
    const adapter = adapterOf(prisma);
    const counts = await runAsTenant(9, () => adapter.countRelances(3, 30, '12', NOW));
    expect(counts).toEqual({ target: 1, instance: 3 });
    const q = prisma.$queryRaw.mock.calls[0] as unknown as [{ sql: string; values: unknown[] }];
    expect(q[0].sql).toContain('"tenant_id" = ?');
    expect(q[0].values[0]).toBe(9);
    await expect(adapter.countRelances(3, 30, '12', NOW)).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});

describe('modèles de workflow : instanciation = écriture dans le tenant courant', () => {
  const build = () => {
    const definitions = {
      create: jest.fn(async () => ({ definition: { wfDefinitionId: 42 }, version: {} })),
      upsertAgentConfig: jest.fn(async () => ({})),
      archive: jest.fn(async () => ({})),
    };
    const evals = { createSet: jest.fn(async () => ({ wfEvalSetId: 1 })), addCase: jest.fn(async () => ({})) };
    const audit = { dataChange: jest.fn(async () => undefined) };
    return { service: new TemplatesService(definitions as never, evals as never, audit as never), definitions, evals, audit };
  };

  it('la liste (données livrées, communes) ne demande aucun contexte', () => {
    expect(build().service.list().length).toBeGreaterThan(0);
  });

  it('instanciation hors contexte tenant : refusée, rien créé', async () => {
    const { service, definitions, evals, audit } = build();
    await expect(service.instantiate('circuit-visa-document', undefined, launcher)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => service.instantiate('circuit-visa-document', undefined, launcher))).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    expect(definitions.create).not.toHaveBeenCalled();
    expect(evals.createSet).not.toHaveBeenCalled();
    expect(audit.dataChange).not.toHaveBeenCalled();
  });

  it('instanciation dans le contexte du tenant : création par les services du module workflows', async () => {
    const { service, definitions } = build();
    const out = await runAsTenant(3, () => service.instantiate('circuit-visa-document', undefined, launcher));
    expect(out).toEqual({ definitionId: 42 });
    expect(definitions.create).toHaveBeenCalledTimes(1);
  });
});
