import { ConflictException, NotFoundException } from '@nestjs/common';
import { hashScanAgentKey } from '../auth/scan-agent-key';
import * as authCache from '../auth/auth-cache';
import type { AuthUser } from '../auth/auth.types';
import { MAX_ACTIVE_SCAN_AGENT_KEYS, ScanAgentKeysService } from './scan-agent-keys.service';

interface Row {
  scanAgentKeyId: number;
  tenantId: number;
  name: string;
  keyPrefix: string;
  keyHash: string;
  createdByUserId: number | null;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}
type Where = { scanAgentKeyId?: number; tenantId?: number; revokedAt?: null };

/** Faux Prisma à état : applique les filtres reçus, comme le ferait la base. */
function build(env: Record<string, string | undefined> = {}) {
  const rows: Row[] = [];
  const calls: unknown[] = [];
  let seq = 0;
  const match = (r: Row, w: Where = {}) =>
    (w.scanAgentKeyId === undefined || r.scanAgentKeyId === w.scanAgentKeyId) &&
    (w.tenantId === undefined || r.tenantId === w.tenantId) &&
    (w.revokedAt === undefined || r.revokedAt === null);
  const delegate = {
    findMany: jest.fn(async (a: { where: Where }) => rows.filter((r) => match(r, a.where))),
    findFirst: jest.fn(async (a: { where: Where }) => rows.find((r) => match(r, a.where)) ?? null),
    count: jest.fn(async (a: { where: Where }) => rows.filter((r) => match(r, a.where)).length),
    create: jest.fn(async (a: { data: Partial<Row> }) => {
      calls.push(a);
      const row = {
        scanAgentKeyId: ++seq,
        createdAt: new Date(),
        lastUsedAt: null,
        revokedAt: null,
        createdByUserId: null,
        ...a.data,
      } as Row;
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(async (a: { where: Where; data: Partial<Row> }) => {
      const hit = rows.filter((r) => match(r, a.where));
      hit.forEach((r) => Object.assign(r, a.data));
      return { count: hit.length };
    }),
  };
  const prisma: { scanAgentKey: typeof delegate; $transaction: jest.Mock } = {
    scanAgentKey: delegate,
    // Transaction : annule les écritures si le callback échoue.
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => {
      const snapshot = rows.map((r) => ({ ...r }));
      try {
        return await fn(prisma);
      } catch (e) {
        rows.splice(0, rows.length, ...snapshot);
        throw e;
      }
    }),
  };
  const config = { get: (k: string) => env[k] };
  const audit = { dataChange: jest.fn().mockResolvedValue(undefined) };
  const service = new ScanAgentKeysService(prisma as never, config as never, audit as never);
  return { service, prisma, rows, calls, audit };
}

const admin = (tenantId: number): AuthUser => ({
  userId: 10 + tenantId,
  username: `admin${tenantId}`,
  fullName: `Admin ${tenantId}`,
  isAdmin: true,
  userGroupId: 3,
  tenantId,
});

describe('ScanAgentKeysService', () => {
  let invalidate: jest.SpyInstance;
  beforeEach(() => {
    invalidate = jest.spyOn(authCache, 'invalidateAuthCache').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it("émet une clé : le clair n'est que dans la réponse, Prisma ne reçoit que l'empreinte", async () => {
    const { service, calls, audit } = build();
    const res = await service.create(admin(1), 'Poste accueil');

    expect(res.key).toMatch(/^sak_[0-9a-f]{8}\./);
    expect(res.keyPrefix).toBe(res.key.split('.')[0]);
    const data = (calls[0] as { data: Record<string, unknown> }).data;
    expect(data.keyHash).toBe(hashScanAgentKey(res.key));
    expect(data.createdByUserId).toBe(11);
    expect(JSON.stringify(calls)).not.toContain(res.key);
    expect(JSON.stringify(audit.dataChange.mock.calls)).not.toContain(res.key);
    expect(audit.dataChange).toHaveBeenCalledWith({
      userGroupId: 3,
      actorFullName: 'Admin 1',
      objectRef: `scan_agent_key:${res.id}`,
      newValue: 'émise',
    });
    expect(invalidate).toHaveBeenCalled();
  });

  it('la liste ne contient ni empreinte ni clé', async () => {
    const { service } = build();
    const issued = await service.create(admin(1), 'A');
    const list = await service.list(admin(1));
    const json = JSON.stringify(list);
    expect(json).not.toContain(issued.key);
    expect(json).not.toContain(hashScanAgentKey(issued.key));
    expect(Object.keys(list.items[0]).sort()).toEqual(
      ['createdAt', 'id', 'keyPrefix', 'lastUsedAt', 'name', 'revokedAt'],
    );
  });

  it('renouvelle en une transaction : ancienne révoquée, nouvelle de même nom', async () => {
    const { service, prisma, rows, audit } = build();
    const first = await service.create(admin(1), 'Scan RH');
    const renewed = await service.renew(admin(1), first.id);

    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(renewed.name).toBe('Scan RH');
    expect(renewed.key).not.toBe(first.key);
    expect(rows.find((r) => r.scanAgentKeyId === first.id)?.revokedAt).toBeInstanceOf(Date);
    expect(rows.find((r) => r.scanAgentKeyId === renewed.id)?.revokedAt).toBeNull();
    expect(audit.dataChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ newValue: 'renouvelée', objectRef: `scan_agent_key:${renewed.id}` }),
    );
  });

  it("renouvellement : si l'émission échoue, l'ancienne clé reste active", async () => {
    const { service, prisma, rows } = build();
    const first = await service.create(admin(1), 'A');
    prisma.scanAgentKey.create.mockRejectedValueOnce(new Error('panne'));
    await expect(service.renew(admin(1), first.id)).rejects.toThrow('panne');
    expect(rows.find((r) => r.scanAgentKeyId === first.id)?.revokedAt).toBeNull();
  });

  it('renouveler une clé déjà révoquée est refusé (409)', async () => {
    const { service } = build();
    const first = await service.create(admin(1), 'A');
    await service.revoke(admin(1), first.id);
    await expect(service.renew(admin(1), first.id)).rejects.toBeInstanceOf(ConflictException);
  });

  it("révoque, vide le cache d'authentification, et reste idempotente", async () => {
    const { service, rows, audit } = build();
    const k = await service.create(admin(1), 'A');
    invalidate.mockClear();

    await service.revoke(admin(1), k.id);
    const revokedAt = rows[0].revokedAt;
    expect(revokedAt).toBeInstanceOf(Date);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(audit.dataChange).toHaveBeenLastCalledWith(expect.objectContaining({ newValue: 'révoquée' }));

    audit.dataChange.mockClear();
    await expect(service.revoke(admin(1), k.id)).resolves.toBeUndefined();
    expect(rows[0].revokedAt).toBe(revokedAt);
    expect(audit.dataChange).not.toHaveBeenCalled();
  });

  it(`plafonne à ${MAX_ACTIVE_SCAN_AGENT_KEYS} clés actives (409 SCAN_AGENT_KEY_LIMIT)`, async () => {
    const { service, rows } = build();
    for (let i = 0; i < MAX_ACTIVE_SCAN_AGENT_KEYS; i++) await service.create(admin(1), `k${i}`);
    const err = await service.create(admin(1), 'de trop').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({ code: 'SCAN_AGENT_KEY_LIMIT' });
    expect(rows).toHaveLength(MAX_ACTIVE_SCAN_AGENT_KEYS);

    // Une clé révoquée libère une place ; un autre tenant n'est pas concerné.
    await service.revoke(admin(1), 1);
    await expect(service.create(admin(1), 'ok')).resolves.toBeDefined();
    await expect(service.create(admin(2), 'autre tenant')).resolves.toBeDefined();
  });

  it("isolation : la clé d'un autre tenant est « introuvable », comme une clé inexistante", async () => {
    const { service, rows } = build();
    const keyOfB = await service.create(admin(2), 'B');

    const errors: Array<{ status: number; body: unknown }> = [];
    for (const op of [
      () => service.revoke(admin(1), keyOfB.id),
      () => service.renew(admin(1), keyOfB.id),
      () => service.revoke(admin(1), 9999),
      () => service.renew(admin(1), 9999),
    ]) {
      const e = await op().catch((x: unknown) => x);
      expect(e).toBeInstanceOf(NotFoundException);
      errors.push({ status: (e as NotFoundException).getStatus(), body: (e as NotFoundException).getResponse() });
    }
    expect(new Set(errors.map((e) => JSON.stringify(e))).size).toBe(1);
    expect(rows[0].revokedAt).toBeNull();
    expect((await service.list(admin(1))).items).toEqual([]);
  });

  describe('clé historique', () => {
    const env = { SCAN_AGENT_API_KEY: 'valeur-de-test-historique' };

    it('active : variable définie, tenant 1 par défaut, aucune clé propre', async () => {
      const { service } = build(env);
      expect((await service.list(admin(1))).legacyKey).toEqual({ active: true });
      expect((await service.list(admin(2))).legacyKey).toEqual({ active: false });
    });

    it('inactive sans variable, ou avec un autre tenant configuré', async () => {
      expect((await build().service.list(admin(1))).legacyKey.active).toBe(false);
      const other = build({ ...env, SCAN_AGENT_TENANT_ID: '2' });
      expect((await other.service.list(admin(1))).legacyKey.active).toBe(false);
      expect((await other.service.list(admin(2))).legacyKey.active).toBe(true);
    });

    it('la première clé propre la remplace (replacesLegacyKey + note), pas la suivante', async () => {
      const { service } = build(env);
      const first = await service.create(admin(1), 'A');
      expect(first.replacesLegacyKey).toBe(true);
      expect(first.notice).toBeDefined();
      expect((await service.list(admin(1))).legacyKey.active).toBe(false);
      const second = await service.create(admin(1), 'B');
      expect(second.replacesLegacyKey).toBe(false);
      expect(second.notice).toBeUndefined();
      const otherTenant = await service.create(admin(2), 'C');
      expect(otherTenant.replacesLegacyKey).toBe(false);
    });
  });
});
