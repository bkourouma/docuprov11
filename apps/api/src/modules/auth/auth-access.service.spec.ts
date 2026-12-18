import 'reflect-metadata';
import { getTenantScope } from '@archivage/db';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthAccessService } from './auth-access.service';
import { invalidateAuthCache } from './auth-cache';
import { generateScanAgentKey, hashScanAgentKey } from './scan-agent-key';

// Secret et clés générés à l'exécution : aucune valeur en dur.
const SECRET = randomBytes(32).toString('hex');
const jwt = new JwtService({ secret: SECRET, signOptions: { expiresIn: '1h' } });

interface Fixture {
  account: { accountId: number; isDisabled: boolean; isOperator: boolean; sessionEpoch: number } | null;
  memberships: {
    userId: number;
    tenantId: number;
    isDisabled: boolean;
    sessionEpoch: number;
    tenant: { status: string; sessionEpoch: number };
  }[];
}

const baseFixture = (): Fixture => ({
  account: { accountId: 5, isDisabled: false, isOperator: false, sessionEpoch: 2 },
  memberships: [
    { userId: 9, tenantId: 3, isDisabled: false, sessionEpoch: 1, tenant: { status: 'active', sessionEpoch: 4 } },
  ],
});

const tenantClaims = { typ: 'tenant', userId: 9, accountId: 5, tenantId: 3, ep: 1, tep: 4, aep: 2 };

interface Setup {
  service: AuthAccessService;
  prisma: {
    account: { findUnique: jest.Mock };
    appUser: { findFirst: jest.Mock };
    scanAgentKey: { findUnique: jest.Mock; count: jest.Mock; update: jest.Mock };
    tenant: { findUnique: jest.Mock };
  };
  scopes: (string | undefined)[];
  fixture: Fixture;
  keyRow: { current: Record<string, unknown> | null };
  env: Record<string, unknown>;
}

function setup(): Setup {
  const fixture = baseFixture();
  const keyRow: Setup['keyRow'] = { current: null };
  const env: Record<string, unknown> = {};
  const scopes: (string | undefined)[] = [];
  const record = () => scopes.push(getTenantScope()?.kind);
  const prisma = {
    account: {
      findUnique: jest.fn(async () => {
        record();
        if (!fixture.account) return null;
        // Copie : une lecture de base ne partage pas ses objets avec la suite.
        return structuredClone(fixture.account);
      }),
    },
    // Helper d'authentification du socle : `findFirst({ where: { accountId, userId } })`.
    appUser: {
      findFirst: jest.fn(async (args: { where: { userId: number } }) => {
        record();
        const row = fixture.memberships.find((m) => m.userId === args.where.userId);
        return row ? structuredClone(row) : null;
      }),
    },
    scanAgentKey: {
      findUnique: jest.fn(async () => {
        record();
        return keyRow.current;
      }),
      count: jest.fn(async () => {
        record();
        return 0;
      }),
      update: jest.fn(async () => {
        record();
        return {};
      }),
    },
    tenant: {
      findUnique: jest.fn(async () => {
        record();
        return { status: 'active' };
      }),
    },
  };
  const config = { get: (key: string) => env[key] } as unknown as ConfigService;
  const service = new AuthAccessService(prisma as unknown as PrismaService, jwt, config);
  return { service, prisma, scopes, fixture, keyRow, env };
}

const bearer = (claims: Record<string, unknown>, opts?: Parameters<JwtService['sign']>[1]) => ({
  authorization: `Bearer ${jwt.sign(claims, opts)}`,
});

beforeEach(() => invalidateAuthCache());

describe('AuthAccessService — jeton Bearer', () => {
  it('jeton de tenant valide : ok, avec le tenant et l’appartenance', async () => {
    const { service, scopes } = setup();
    const access = await service.resolve(bearer(tenantClaims));
    expect(access).toMatchObject({
      state: 'ok',
      source: 'jwt',
      tokenType: 'tenant',
      tenantId: 3,
      userId: 9,
      accountId: 5,
      isOperator: false,
    });
    // Compte, appartenance et tenant se lisent en contexte plateforme (avant tout tenant).
    expect(scopes).toEqual(['platform']);
  });

  it('transmet isOperator sans rien accorder de plus', async () => {
    const { service, fixture } = setup();
    fixture.account!.isOperator = true;
    expect(await service.resolve(bearer(tenantClaims))).toMatchObject({ state: 'ok', isOperator: true });
  });

  it('tenant suspendu', async () => {
    const { service, fixture } = setup();
    fixture.memberships[0]!.tenant.status = 'suspended';
    expect(await service.resolve(bearer(tenantClaims))).toMatchObject({
      state: 'tenant_suspended',
      tenantId: 3,
    });
  });

  it('appartenance désactivée', async () => {
    const { service, fixture } = setup();
    fixture.memberships[0]!.isDisabled = true;
    expect((await service.resolve(bearer(tenantClaims))).state).toBe('membership_disabled');
  });

  it('compte désactivé', async () => {
    const { service, fixture } = setup();
    fixture.account!.isDisabled = true;
    expect((await service.resolve(bearer(tenantClaims))).state).toBe('account_disabled');
  });

  it.each([
    ['appartenance', { ep: 0 }],
    ['tenant', { tep: 3 }],
    ['compte', { aep: 1 }],
  ])('époque de session périmée (%s) : session révoquée', async (_name, override) => {
    const { service } = setup();
    expect((await service.resolve(bearer({ ...tenantClaims, ...override }))).state).toBe('session_revoked');
  });

  it('appartenance absente du compte, ou d’un autre tenant que celui du jeton : session révoquée', async () => {
    const a = setup();
    a.fixture.memberships = [];
    expect((await a.service.resolve(bearer(tenantClaims))).state).toBe('session_revoked');

    invalidateAuthCache();
    const b = setup();
    expect((await b.service.resolve(bearer({ ...tenantClaims, tenantId: 77 }))).state).toBe('session_revoked');

    invalidateAuthCache();
    const c = setup();
    c.fixture.account = null;
    expect((await c.service.resolve(bearer(tenantClaims))).state).toBe('session_revoked');
  });

  it('ancien jeton (sans typ ni tenant) : session révoquée, à réauthentifier', async () => {
    const { service, prisma } = setup();
    const access = await service.resolve(bearer({ sub: 9, username: 'jdoe', isAdmin: false, userGroupId: null }));
    expect(access).toMatchObject({ state: 'session_revoked', source: 'jwt' });
    expect(prisma.account.findUnique).not.toHaveBeenCalled();
  });

  it('jeton de tenant incomplet : session révoquée', async () => {
    const { service } = setup();
    expect((await service.resolve(bearer({ typ: 'tenant', userId: 9 }))).state).toBe('session_revoked');
  });

  it('jeton absent, mal formé, signé par un autre secret ou expiré : aucun accès, sans lever', async () => {
    const { service, prisma } = setup();
    const foreign = new JwtService({ secret: randomBytes(32).toString('hex') }).sign(tenantClaims);
    const expired = jwt.sign(tenantClaims, { expiresIn: -10 });
    for (const headers of [
      {},
      { authorization: 'Bearer' },
      { authorization: 'Basic abc' },
      { authorization: 'Bearer pas-un-jeton' },
      { authorization: `Bearer ${foreign}` },
      { authorization: `Bearer ${expired}` },
      { authorization: `Bearer ${'x'.repeat(10_000)}` },
    ]) {
      await expect(service.resolve(headers)).resolves.toEqual({ state: 'none', source: 'none' });
    }
    expect(prisma.account.findUnique).not.toHaveBeenCalled();
  });

  it('jeton de sélection valide : ok, sans tenant ; compte désactivé ou époque périmée refusés', async () => {
    const { service, fixture } = setup();
    const claims = { typ: 'select', sub: 0, accountId: 5, aep: 2 };
    expect(await service.resolve(bearer(claims))).toMatchObject({
      state: 'ok',
      tokenType: 'select',
      accountId: 5,
    });

    invalidateAuthCache();
    fixture.account!.sessionEpoch = 3;
    expect((await service.resolve(bearer(claims))).state).toBe('session_revoked');

    invalidateAuthCache();
    fixture.account!.sessionEpoch = 2;
    fixture.account!.isDisabled = true;
    expect((await service.resolve(bearer(claims))).state).toBe('account_disabled');
  });

  it('jeton d’exploitant : valable seulement pour un compte exploitant', async () => {
    const { service, fixture } = setup();
    const claims = { typ: 'platform', sub: 0, userId: null, tenantId: null, accountId: 5, aep: 2 };
    expect((await service.resolve(bearer(claims))).state).toBe('session_revoked');

    invalidateAuthCache();
    fixture.account!.isOperator = true;
    expect(await service.resolve(bearer(claims))).toMatchObject({
      state: 'ok',
      tokenType: 'platform',
      isOperator: true,
    });
  });
});

describe('AuthAccessService — cache de 10 s', () => {
  it('une seule lecture pour des requêtes rapprochées, y compris simultanées', async () => {
    const { service, prisma } = setup();
    await Promise.all([service.resolve(bearer(tenantClaims)), service.resolve(bearer(tenantClaims))]);
    await service.resolve(bearer(tenantClaims));
    expect(prisma.account.findUnique).toHaveBeenCalledTimes(1);
  });

  it('invalidateAuthCache() applique tout de suite un changement d’état', async () => {
    const { service, fixture, prisma } = setup();
    expect((await service.resolve(bearer(tenantClaims))).state).toBe('ok');
    fixture.memberships[0]!.tenant.status = 'suspended';
    expect((await service.resolve(bearer(tenantClaims))).state).toBe('ok'); // encore en cache
    invalidateAuthCache();
    expect((await service.resolve(bearer(tenantClaims))).state).toBe('tenant_suspended');
    expect(prisma.account.findUnique).toHaveBeenCalledTimes(2);
  });

  it('le cache expire en 10 s au plus : la suspension prend effet en moins d’une minute', async () => {
    const { service, fixture } = setup();
    const realNow = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(realNow);
    try {
      expect((await service.resolve(bearer(tenantClaims))).state).toBe('ok');
      fixture.memberships[0]!.tenant.status = 'suspended';

      clock.mockReturnValue(realNow + 9_000);
      expect((await service.resolve(bearer(tenantClaims))).state).toBe('ok');

      clock.mockReturnValue(realNow + 10_001);
      expect((await service.resolve(bearer(tenantClaims))).state).toBe('tenant_suspended');
    } finally {
      clock.mockRestore();
    }
  });

  it('un échec de lecture n’est pas conservé : la requête suivante réessaie', async () => {
    const { service, prisma } = setup();
    prisma.account.findUnique.mockRejectedValueOnce(new Error('base indisponible'));
    await expect(service.resolve(bearer(tenantClaims))).rejects.toThrow('base indisponible');
    expect((await service.resolve(bearer(tenantClaims))).state).toBe('ok');
  });
});

describe('AuthAccessService — clé d’agent de numérisation', () => {
  it('clé propre : recherche par empreinte SHA-256 en contexte plateforme, jamais en clair', async () => {
    const { service, prisma, keyRow, scopes } = setup();
    const { plain, keyHash } = generateScanAgentKey();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: null, lastUsedAt: null };

    const access = await service.resolve({ 'x-api-key': plain });

    expect(access).toMatchObject({ state: 'ok', source: 'api_key', tokenType: 'tenant', tenantId: 6 });
    expect(prisma.scanAgentKey.findUnique).toHaveBeenCalledTimes(1);
    const args = prisma.scanAgentKey.findUnique.mock.calls[0]![0] as { where: { keyHash: string } };
    expect(args.where).toEqual({ keyHash });
    expect(args.where.keyHash).toBe(hashScanAgentKey(plain));
    expect(JSON.stringify(prisma.scanAgentKey.findUnique.mock.calls)).not.toContain(plain);
    expect(new Set(scopes)).toEqual(new Set(['platform']));
  });

  it('clé révoquée : refusée', async () => {
    const { service, keyRow } = setup();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: new Date(), lastUsedAt: null };
    await expect(service.resolve({ 'x-api-key': generateScanAgentKey().plain })).resolves.toEqual({
      state: 'none',
      source: 'none',
    });
  });

  it('tenant suspendu : refus (état tenant_suspended rattaché à la clé, aucun contexte ouvert)', async () => {
    const { service, keyRow, prisma } = setup();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: null, lastUsedAt: null };
    prisma.tenant.findUnique.mockResolvedValue({ status: 'suspended' });
    expect(await service.resolve({ 'x-api-key': generateScanAgentKey().plain })).toMatchObject({
      state: 'tenant_suspended',
      source: 'api_key',
      tenantId: 6,
    });
    expect(prisma.scanAgentKey.update).not.toHaveBeenCalled();
  });

  it('tenant inexistant : refus, jamais de tenant par défaut', async () => {
    const { service, keyRow, prisma } = setup();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: null, lastUsedAt: null };
    prisma.tenant.findUnique.mockResolvedValue(null);
    expect((await service.resolve({ 'x-api-key': generateScanAgentKey().plain })).state).toBe('none');
  });

  it('lastUsedAt : au plus une écriture par minute', async () => {
    const { service, keyRow, prisma } = setup();
    const { plain } = generateScanAgentKey();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: null, lastUsedAt: null };
    await service.resolve({ 'x-api-key': plain });
    await service.resolve({ 'x-api-key': plain });
    expect(prisma.scanAgentKey.update).toHaveBeenCalledTimes(1);

    // Déjà utilisée il y a moins d'une minute (valeur lue en base) : pas d'écriture.
    const other = setup();
    other.keyRow.current = {
      scanAgentKeyId: 12,
      tenantId: 6,
      revokedAt: null,
      lastUsedAt: new Date(Date.now() - 5_000),
    };
    await other.service.resolve({ 'x-api-key': generateScanAgentKey().plain });
    expect(other.prisma.scanAgentKey.update).not.toHaveBeenCalled();
  });

  it('un échec d’écriture de lastUsedAt ne refuse pas le dépôt', async () => {
    const { service, keyRow, prisma } = setup();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: null, lastUsedAt: null };
    prisma.scanAgentKey.update.mockRejectedValue(new Error('lecture seule'));
    expect((await service.resolve({ 'x-api-key': generateScanAgentKey().plain })).state).toBe('ok');
  });

  describe('clé historique de l’environnement', () => {
    const legacy = randomBytes(24).toString('hex');

    it('rattachée au tenant 1 par défaut', async () => {
      const { service, env, prisma } = setup();
      env.SCAN_AGENT_API_KEY = legacy;
      expect(await service.resolve({ 'x-api-key': legacy })).toMatchObject({
        state: 'ok',
        source: 'api_key',
        tenantId: 1,
      });
      expect(prisma.tenant.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenantId: 1 } }),
      );
    });

    it('rattachée au tenant SCAN_AGENT_TENANT_ID (nombre ou texte)', async () => {
      for (const configured of [7, '7']) {
        invalidateAuthCache();
        const { service, env } = setup();
        env.SCAN_AGENT_API_KEY = legacy;
        env.SCAN_AGENT_TENANT_ID = configured;
        expect(await service.resolve({ 'x-api-key': legacy })).toMatchObject({ state: 'ok', tenantId: 7 });
      }
    });

    it('valeur de tenant illisible : refus plutôt qu’un tenant au hasard', async () => {
      const { service, env } = setup();
      env.SCAN_AGENT_API_KEY = legacy;
      env.SCAN_AGENT_TENANT_ID = 'abc';
      expect((await service.resolve({ 'x-api-key': legacy })).state).toBe('none');
    });

    it('cesse de valoir dès que son tenant possède une clé propre non révoquée (FR-059)', async () => {
      const { service, env, prisma } = setup();
      env.SCAN_AGENT_API_KEY = legacy;
      expect((await service.resolve({ 'x-api-key': legacy })).state).toBe('ok');

      invalidateAuthCache();
      prisma.scanAgentKey.count.mockResolvedValue(1);
      expect((await service.resolve({ 'x-api-key': legacy })).state).toBe('none');
      expect(prisma.scanAgentKey.count).toHaveBeenLastCalledWith({
        where: { tenantId: 1, revokedAt: null },
      });
    });

    it('clé fausse, de longueur différente ou clé historique non configurée : refus', async () => {
      const { service, env } = setup();
      env.SCAN_AGENT_API_KEY = legacy;
      for (const presented of [randomBytes(24).toString('hex'), 'court', '']) {
        const out = await service.resolve({ 'x-api-key': presented });
        expect(out.state).toBe('none');
      }
      invalidateAuthCache();
      delete env.SCAN_AGENT_API_KEY;
      expect((await service.resolve({ 'x-api-key': legacy })).state).toBe('none');
    });
  });

  it('une clé inconnue retombe sur le jeton Bearer ; une clé reconnue l’emporte', async () => {
    const { service, keyRow } = setup();
    const unknown = { 'x-api-key': generateScanAgentKey().plain, ...bearer(tenantClaims) };
    expect(await service.resolve(unknown)).toMatchObject({ source: 'jwt', state: 'ok' });

    invalidateAuthCache();
    keyRow.current = { scanAgentKeyId: 11, tenantId: 6, revokedAt: null, lastUsedAt: null };
    expect(await service.resolve(unknown)).toMatchObject({ source: 'api_key', tenantId: 6 });
  });
});
