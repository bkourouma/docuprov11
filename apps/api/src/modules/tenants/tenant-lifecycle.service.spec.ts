import { Logger, NotFoundException } from '@nestjs/common';
import { getTenantScope } from '@archivage/db';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import * as authCache from '../auth/auth-cache';
import type { OperatorActor } from '../platform/platform-actor';

const actor: OperatorActor = { accountId: 99, label: 'Exploitant' };

function setup(rows: { tenantId: number; status: string; sessionEpoch?: number }[]) {
  const suspensions: { tenantSuspensionId: number; tenantId: number; action: string; reason: string; actorAccountId: number; createdAt: Date }[] = [];
  const audits: Record<string, unknown>[] = [];
  const scopes: (string | undefined)[] = [];
  const statusWrites: Record<string, unknown>[] = [];
  const tx = {
    $queryRaw: jest.fn((query: { sql: string; values: unknown[] }) => {
      scopes.push(getTenantScope()?.kind);
      expect(query.sql).toMatch(/FROM tenant WHERE tenant_id = .* FOR UPDATE/);
      const row = rows.find((r) => r.tenantId === query.values[0]);
      return Promise.resolve(row ? [{ status: row.status }] : []);
    }),
    tenant: {
      update: jest.fn((args: { where: { tenantId: number }; data: Record<string, unknown> }) => {
        statusWrites.push(args.data);
        Object.assign(rows.find((r) => r.tenantId === args.where.tenantId)!, args.data);
        return Promise.resolve({ tenantId: args.where.tenantId });
      }),
    },
    tenantSuspension: {
      findFirst: jest.fn((args: { where: { tenantId: number; action: string } }) => {
        const last = [...suspensions].reverse().find((s) => s.tenantId === args.where.tenantId && s.action === args.where.action);
        return Promise.resolve(last ? { createdAt: last.createdAt } : null);
      }),
      create: jest.fn((args: { data: Omit<(typeof suspensions)[number], 'tenantSuspensionId'> }) => {
        suspensions.push({ tenantSuspensionId: suspensions.length + 1, ...args.data });
        return Promise.resolve({ tenantSuspensionId: suspensions.length });
      }),
    },
  };
  // Aucun modèle tenant n'est lisible : le proxy lève sur tout autre accès.
  const allowed = new Set(['$queryRaw', 'tenant', 'tenantSuspension']);
  const guarded = new Proxy(tx, {
    get(target, prop: string) {
      if (!allowed.has(prop)) throw new Error(`Lecture d'un modèle hors plateforme : ${prop}`);
      return (target as Record<string, unknown>)[prop];
    },
  });
  // Le verrou de ligne (FOR UPDATE) fait attendre la seconde transaction : on le simule en file.
  let queue: Promise<unknown> = Promise.resolve();
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => Promise<unknown>) => {
      const run = queue.then(() => fn(guarded));
      queue = run.catch(() => undefined);
      return run;
    }),
  };
  const audit = {
    record: jest.fn((entry: Record<string, unknown>, db?: unknown) => {
      expect(db).toBe(guarded); // la trace partage la transaction de l'action
      audits.push(entry);
      return Promise.resolve();
    }),
  };
  const service = new TenantLifecycleService(prisma as never, audit as never);
  return { service, suspensions, audits, scopes, statusWrites, rows, tx };
}

describe('TenantLifecycleService', () => {
  let invalidate: jest.SpyInstance;
  beforeEach(() => {
    invalidate = jest.spyOn(authCache, 'invalidateAuthCache').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('suspend : change le statut, ajoute l’historique, trace, invalide le cache et prévient les abonnés', async () => {
    const { service, suspensions, audits, rows, statusWrites, scopes } = setup([{ tenantId: 1, status: 'active', sessionEpoch: 3 }]);
    const onSuspended = jest.fn();
    service.registerListener({ onSuspended });

    const res = await service.suspend(1, 'Impayé', actor);

    expect(res).toMatchObject({ tenantId: 1, status: 'suspended', changed: true });
    expect(rows[0]!.status).toBe('suspended');
    expect(statusWrites).toEqual([{ status: 'suspended' }]); // sessionEpoch jamais touché
    expect(suspensions).toEqual([expect.objectContaining({ action: 'suspend', reason: 'Impayé', actorAccountId: 99 })]);
    expect(audits).toEqual([
      expect.objectContaining({ action: 'tenant.suspend', tenantId: 1, reason: 'Impayé', actorAccountId: 99, details: expect.objectContaining({ changed: true }) }),
    ]);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(onSuspended).toHaveBeenCalledWith({ tenantId: 1, suspendedAt: res.at, at: res.at, actorAccountId: 99 });
    expect(scopes).toEqual(['platform']);
  });

  it('suspend sur un tenant déjà suspendu : rien ne change mais la demande est tracée', async () => {
    const { service, suspensions, audits, statusWrites } = setup([{ tenantId: 1, status: 'suspended' }]);
    const onSuspended = jest.fn();
    service.registerListener({ onSuspended });
    const res = await service.suspend(1, 'Doublon', actor);
    expect(res.changed).toBe(false);
    expect(suspensions).toHaveLength(0);
    expect(statusWrites).toHaveLength(0);
    expect(audits).toEqual([expect.objectContaining({ action: 'tenant.suspend', details: expect.objectContaining({ changed: false }) })]);
    expect(onSuspended).not.toHaveBeenCalled();
  });

  it('reactivate : rend l’accès, rappelle la date de la dernière suspension aux abonnés', async () => {
    const { service, suspensions, audits, rows } = setup([{ tenantId: 1, status: 'active' }]);
    const onReactivated = jest.fn();
    service.registerListener({ onReactivated });
    const suspended = await service.suspend(1, 'Pause', actor);
    const res = await service.reactivate(1, 'Régularisé', actor);

    expect(res).toMatchObject({ status: 'active', changed: true });
    expect(rows[0]!.status).toBe('active');
    expect(suspensions.map((s) => s.action)).toEqual(['suspend', 'reactivate']);
    expect(audits.map((a) => a.action)).toEqual(['tenant.suspend', 'tenant.reactivate']);
    expect(onReactivated).toHaveBeenCalledWith(expect.objectContaining({ tenantId: 1, suspendedAt: suspended.at }));
  });

  it('la date enregistrée est celle de l’obtention du verrou, pas celle de la demande', async () => {
    const { service, suspensions, tx } = setup([{ tenantId: 1, status: 'suspended' }]);
    const requestedAt = new Date('2026-11-21T10:00:00.000Z');
    const lockedAt = new Date('2026-11-21T10:00:04.000Z');
    jest.useFakeTimers({ now: requestedAt });
    try {
      tx.$queryRaw.mockImplementationOnce(() => {
        jest.setSystemTime(lockedAt); // le verrou a été attendu quatre secondes
        return Promise.resolve([{ status: 'suspended' }]);
      });
      const res = await service.reactivate(1, 'Régularisé', actor);
      expect(res.at).toEqual(lockedAt);
      expect(suspensions[0]).toMatchObject({ action: 'reactivate', createdAt: lockedAt });
    } finally {
      jest.useRealTimers();
    }
  });

  it('reactivate sur un tenant actif : aucun changement, trace conservée', async () => {
    const { service, suspensions, audits } = setup([{ tenantId: 1, status: 'active' }]);
    const res = await service.reactivate(1, 'Test', actor);
    expect(res.changed).toBe(false);
    expect(suspensions).toHaveLength(0);
    expect(audits).toHaveLength(1);
  });

  it('deux demandes successives identiques : les deux sont tracées, un seul historique', async () => {
    const { service, suspensions, audits } = setup([{ tenantId: 1, status: 'active' }]);
    const [a, b] = await Promise.all([service.suspend(1, 'Première', actor), service.suspend(1, 'Seconde', actor)]);
    expect([a.changed, b.changed].sort()).toEqual([false, true]);
    expect(suspensions).toHaveLength(1);
    expect(audits).toHaveLength(2);
  });

  it('une erreur d’abonné ne défait pas la transition et n’arrête pas les autres', async () => {
    const { service, rows } = setup([{ tenantId: 1, status: 'active' }]);
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const second = jest.fn();
    service.registerListener({ onSuspended: () => Promise.reject(new Error('panne')) });
    service.registerListener({ onSuspended: second });
    const res = await service.suspend(1, 'Motif', actor);
    expect(res.changed).toBe(true);
    expect(rows[0]!.status).toBe('suspended');
    expect(second).toHaveBeenCalledTimes(1);
    expect(logged).toHaveBeenCalledTimes(1);
  });

  it('tenant inconnu : 404, aucune trace, aucune invalidation', async () => {
    const { service, audits } = setup([{ tenantId: 1, status: 'active' }]);
    await expect(service.suspend(42, 'Motif', actor)).rejects.toBeInstanceOf(NotFoundException);
    expect(audits).toHaveLength(0);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
