// Test d'intégration de l'authentification multi-tenant sur une base PostgreSQL JETABLE et MIGRÉE :
// connexion, choix et changement de tenant, identité du compte recopiée sur ses appartenances,
// recherche d'identifiant sans joker, middleware de contexte + garde d'accès, clés d'agent.
//
// Utilise le VRAI `PrismaService` (client étendu de cloisonnement) : les lectures d'appartenances
// passent par les helpers d'authentification du socle, comme en production. Les tests unitaires
// (mocks) ne peuvent pas voir qu'une lecture est refusée par l'extension ; celui-ci le peut.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont supprimées
// en fin de suite. À lancer en série (`--runInBand`). Secrets, mots de passe et clés : générés ici.
import 'reflect-metadata';
import { requireTenantContext, runAsPlatform, runAsTenant, TenantViolationError } from '@archivage/db';
import type { ConfigService } from '@nestjs/config';
import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthAccessService } from './auth-access.service';
import { invalidateAuthCache } from './auth-cache';
import { AuthService } from './auth.service';
import { ALLOW_SCAN_AGENT_KEY } from './scan-agent-key.decorator';
import { generateScanAgentKey } from './scan-agent-key';
import type { RequestWithTenantAccess } from './tenant-access';
import { TenantAccessGuard } from './tenant-access.guard';
import { TenantContextMiddleware } from './tenant-context.middleware';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Authentification multi-tenant — intégration PostgreSQL'
  : 'Authentification multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `au-it-${Date.now().toString(36)}`;
const PASSWORD = randomBytes(12).toString('hex');
const HASH = bcrypt.hashSync(PASSWORD, 4);
const unscoped = { unscoped: true, reason: 'test d’intégration de l’authentification' } as const;

suite(title, () => {
  let prisma: PrismaService;
  let jwt: JwtService;
  let auth: AuthService;
  let access: AuthAccessService;
  let middleware: TenantContextMiddleware;

  const tenantIds: number[] = [];
  const accountIds: number[] = [];
  let seq = 0;
  let envKey: string | undefined;

  const mkTenant = async (label: string, status = 'active') => {
    const n = ++seq;
    const t = await runAsPlatform(
      () => prisma.tenant.create({ data: { name: `${TAG} ${label} ${n}`, slug: `${TAG}-${n}`, status } }),
      unscoped,
    );
    tenantIds.push(t.tenantId);
    return t.tenantId;
  };
  const mkAccount = async (login: string, extra: Record<string, unknown> = {}) => {
    const a = await runAsPlatform(
      () =>
        prisma.account.create({
          data: {
            login,
            firstName: 'Test',
            lastName: TAG,
            passwordHash: HASH,
            // Seul un compte à adresse PROUVÉE peut avoir plusieurs appartenances (contrainte de la base).
            ...(login.includes('@') ? { email: login.toLowerCase(), emailVerifiedAt: new Date() } : {}),
            ...extra,
          },
        }),
      unscoped,
    );
    accountIds.push(a.accountId);
    return a.accountId;
  };
  const mkMember = (tenantId: number, accountId: number, login: string, extra: Record<string, unknown> = {}) =>
    runAsTenant(tenantId, () =>
      prisma.appUser.create({
        data: { accountId, username: login, firstName: 'Test', lastName: TAG, passwordHash: HASH, ...extra },
        select: { userId: true },
      }),
    ).then((u) => u.userId);
  /** Compte + une appartenance dans chaque tenant donné. */
  const mkPerson = async (login: string, tenants: number[], accountExtra: Record<string, unknown> = {}) => {
    const accountId = await mkAccount(login, accountExtra);
    const userIds: number[] = [];
    for (const t of tenants) userIds.push(await mkMember(t, accountId, login));
    return { accountId, userIds };
  };

  /** Requête complète : middleware (contexte) -> garde d'accès -> handler lisant la base dans le contexte. */
  async function pipeline<T>(headers: RequestWithTenantAccess['headers'], handler: () => Promise<T>, meta: string[] = []) {
    const req: RequestWithTenantAccess = { headers };
    const reflector = { getAllAndOverride: (key: string) => meta.includes(key) || undefined } as unknown as Reflector;
    const ctx = {
      getHandler: () => () => undefined,
      getClass: () => class {},
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return new Promise<{ result?: T; error?: { status: number; body: Record<string, unknown> } }>((resolve) => {
      void middleware.use(req, {}, (err?: unknown) => {
        void (async () => {
          try {
            if (err) throw err;
            new TenantAccessGuard(reflector).canActivate(ctx);
            resolve({ result: await handler() });
          } catch (e) {
            const ex = e as { getStatus?: () => number; getResponse?: () => Record<string, unknown> };
            if (!ex.getStatus) throw e;
            resolve({ error: { status: ex.getStatus(), body: ex.getResponse!() } });
          }
        })();
      });
    });
  }
  const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
  const tokenOf = async (login: string) => ((await auth.login(login, PASSWORD)) as { accessToken: string }).accessToken;
  const inTenantHandler = () => prisma.appUser.count().then((count) => ({ count, tenantId: requireTenantContext().tenantId }));
  const rejectionOf = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      const ex = e as { getStatus(): number; getResponse(): unknown };
      return { status: ex.getStatus(), body: ex.getResponse() };
    }
    throw new Error('aucune erreur levée');
  };

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = new PrismaService({ datasourceUrl: url });
    await prisma.$connect();
    jwt = new JwtService({ secret: randomBytes(32).toString('hex'), signOptions: { expiresIn: '1h' } });
    auth = new AuthService(prisma, jwt);
    const config = { get: (key: string) => (key === 'SCAN_AGENT_API_KEY' ? envKey : undefined) } as unknown as ConfigService;
    access = new AuthAccessService(prisma, jwt, config);
    middleware = new TenantContextMiddleware(access);
  });

  beforeEach(() => invalidateAuthCache());

  afterAll(async () => {
    if (!prisma) return;
    await runAsPlatform(async () => {
      await prisma.scanAgentKey.deleteMany({ where: { tenantId: { in: tenantIds } } });
      await prisma.appUser.deleteMany({ where: { tenantId: { in: tenantIds } } });
      await prisma.account.deleteMany({ where: { accountId: { in: accountIds } } });
      await prisma.tenant.deleteMany({ where: { tenantId: { in: tenantIds } } });
    }, unscoped);
    await prisma.$disconnect();
  });

  it('garde-fou : lire les appartenances sous runAsPlatform (ancien code) est refusé par l’extension', async () => {
    const accountId = await mkAccount(`${TAG}-old`);
    // Ce que faisait l'ancien code : `account.memberships` imbriqué, ou `appUser` en contexte plateforme.
    await expect(
      runAsPlatform(() =>
        prisma.account.findUnique({ where: { accountId }, select: { memberships: { select: { userId: true } } } }),
      ),
    ).rejects.toBeInstanceOf(TenantViolationError);
    await expect(runAsPlatform(() => prisma.appUser.findMany({ where: { accountId } }))).rejects.toBeInstanceOf(
      TenantViolationError,
    );
  });

  describe('connexion', () => {
    it('un seul tenant : jeton de tenant, dernière connexion enregistrée', async () => {
      const A = await mkTenant('solo');
      const login = `${TAG}-solo`;
      const { userIds } = await mkPerson(login, [A]);
      const out = (await auth.login(login, PASSWORD)) as { accessToken: string; tenant: { tenantId: number } };
      expect(out.tenant.tenantId).toBe(A);
      expect(jwt.decode(out.accessToken)).toMatchObject({ typ: 'tenant', tenantId: A, userId: userIds[0] });
      const row = await runAsTenant(A, () => prisma.appUser.findUnique({ where: { userId: userIds[0]! } }));
      expect(row?.lastLoginAt).toBeInstanceOf(Date);
      const t = await runAsPlatform(() => prisma.tenant.findUnique({ where: { tenantId: A } }));
      expect(t?.lastActivityAt).toBeInstanceOf(Date);
    });

    it('deux tenants dont un suspendu : entre dans l’actif et signale le suspendu', async () => {
      const A = await mkTenant('actif');
      const S = await mkTenant('suspendu', 'suspended');
      const login = `${TAG}-mixte@x.test`;
      await mkPerson(login, [A, S]);
      const out = (await auth.login(login, PASSWORD)) as { tenant: { tenantId: number }; suspendedTenants: { tenantId: number }[] };
      expect(out.tenant.tenantId).toBe(A);
      expect(out.suspendedTenants.map((t) => t.tenantId)).toEqual([S]);
    });

    it('tous les tenants suspendus : 403 TENANT_SUSPENDED', async () => {
      const S = await mkTenant('suspendu', 'suspended');
      const login = `${TAG}-tout-suspendu`;
      await mkPerson(login, [S]);
      const e = await rejectionOf(auth.login(login, PASSWORD));
      expect(e.status).toBe(403);
      expect(e.body).toMatchObject({ code: 'TENANT_SUSPENDED' });
    });

    it('au moins deux tenants actifs : choix, triés par dernière connexion décroissante', async () => {
      const [A, B, C] = [await mkTenant('a'), await mkTenant('b'), await mkTenant('c')];
      const login = `${TAG}-multi@x.test`;
      const { accountId } = await mkPerson(login, [A, B, C]);
      const set = (tenantId: number, at: string) =>
        runAsTenant(tenantId, () =>
          prisma.appUser.updateMany({ where: { accountId }, data: { lastLoginAt: new Date(at) } }),
        );
      await set(A, '2026-12-01T00:00:00Z');
      await set(B, '2026-12-10T00:00:00Z');
      const out = (await auth.login(login, PASSWORD)) as unknown as { selectionRequired: boolean; tenants: { tenantId: number }[] };
      expect(out.selectionRequired).toBe(true);
      expect(out.tenants.map((t) => t.tenantId)).toEqual([B, A, C]);
    });

    it('exploitant sans appartenance : jeton de plateforme', async () => {
      const login = `${TAG}-operateur`;
      await mkAccount(login, { isOperator: true });
      const out = (await auth.login(login, PASSWORD)) as { accessToken: string; platform: boolean };
      expect(out.platform).toBe(true);
      expect(jwt.decode(out.accessToken)).toMatchObject({ typ: 'platform', tenantId: null });
    });

    it('compte désactivé, mot de passe faux, compte inconnu : même refus', async () => {
      const A = await mkTenant('x');
      const login = `${TAG}-desactive`;
      await mkPerson(login, [A], { isDisabled: true });
      const ok = `${TAG}-actif`;
      await mkPerson(ok, [A]);
      const refusals = [
        await rejectionOf(auth.login(login, PASSWORD)),
        await rejectionOf(auth.login(ok, `${PASSWORD}x`)),
        await rejectionOf(auth.login(`${TAG}-inconnu`, PASSWORD)),
      ];
      expect(new Set(refusals.map((r) => JSON.stringify(r))).size).toBe(1);
      expect(refusals[0]!.status).toBe(401);
    });
  });

  describe('identifiant sans joker', () => {
    it('deux comptes « ab@ » et « a_@ » : la saisie « a_@ » ne renvoie que le second (casse ignorée pour une adresse)', async () => {
      const D = await mkTenant('jokers');
      const ab = `${TAG}-ab@x.test`;
      const aUnderscore = `${TAG}-a_@x.test`;
      await mkPerson(ab, [D]);
      await mkPerson(aUnderscore, [D]);
      const out = (await auth.login(aUnderscore, PASSWORD)) as { accessToken: string };
      expect(jwt.decode(out.accessToken)).toMatchObject({ username: aUnderscore });
      const upper = (await auth.login(aUnderscore.toUpperCase(), PASSWORD)) as { accessToken: string };
      expect(jwt.decode(upper.accessToken)).toMatchObject({ username: aUnderscore });
      const first = (await auth.login(ab, PASSWORD)) as { accessToken: string };
      expect(jwt.decode(first.accessToken)).toMatchObject({ username: ab });
    });

    it('jokers % et _ : jamais interprétés (adresse comme identifiant libre)', async () => {
      const D = await mkTenant('jokers2');
      await mkPerson(`${TAG}abc`, [D]);
      await mkPerson(`${TAG}-zz@x.test`, [D]);
      for (const typed of [`${TAG}a_c`, `${TAG}a%`, '%', '_', '%@%', `${TAG}-z_@x.test`, `${TAG}-%@x.test`, `%${TAG}%`]) {
        const e = await rejectionOf(auth.login(typed, PASSWORD));
        expect(e.status).toBe(401);
      }
    });

    it('un identifiant libre est comparé EXACTEMENT (la casse compte)', async () => {
      const D = await mkTenant('casse');
      await mkPerson(`${TAG}-Libre`, [D]);
      expect(((await auth.login(`${TAG}-Libre`, PASSWORD)) as { accessToken: string }).accessToken).toBeDefined();
      expect((await rejectionOf(auth.login(`${TAG}-libre`, PASSWORD))).status).toBe(401);
    });
  });

  describe('changement de tenant et liste', () => {
    it('membre : jeton de tenant sans mot de passe ; non membre : 404 indiscernable ; suspendu : 403', async () => {
      const [A, B, OTHER] = [await mkTenant('a'), await mkTenant('b'), await mkTenant('autre')];
      const S = await mkTenant('s', 'suspended');
      const { accountId } = await mkPerson(`${TAG}-switch@x.test`, [A, B, S]);
      const user = { userId: 0, username: '', isAdmin: false, userGroupId: null, accountId, tokenType: 'select' as const };

      const ok = await auth.switchTenant(user, B);
      expect(jwt.decode(ok.accessToken)).toMatchObject({ typ: 'tenant', tenantId: B });
      expect(ok.suspendedTenants?.map((t) => t.tenantId)).toEqual([S]);

      const stranger = await rejectionOf(auth.switchTenant(user, OTHER));
      const unknown = await rejectionOf(auth.switchTenant(user, 2_000_000_000));
      expect(stranger).toEqual(unknown);
      expect(stranger.status).toBe(404);

      const suspended = await rejectionOf(auth.switchTenant(user, S));
      expect(suspended.status).toBe(403);
    });

    it('GET /auth/tenants : seulement les tenants du compte ; multiTenant à partir de deux', async () => {
      const [A, B, OTHER] = [await mkTenant('a'), await mkTenant('b'), await mkTenant('autre')];
      const { accountId } = await mkPerson(`${TAG}-liste@x.test`, [A, B]);
      const one = await mkPerson(`${TAG}-liste-un`, [OTHER]);
      const mk = (id: number, tenantId: number) => ({ userId: 1, username: 'x', isAdmin: false, userGroupId: null, accountId: id, tenantId });
      const out = await auth.listTenants(mk(accountId, A));
      expect(out.tenants.map((t) => t.tenantId).sort()).toEqual([A, B].sort());
      expect(out.tenants.find((t) => t.current)?.tenantId).toBe(A);
      expect(out.multiTenant).toBe(true);
      expect((await auth.listTenants(mk(one.accountId, OTHER))).multiTenant).toBe(false);
    });
  });

  describe('identité du compte', () => {
    it('changePassword : compte + copies de TOUTES les appartenances (plusieurs tenants), mustChangePwd levé', async () => {
      const [A, B] = [await mkTenant('a'), await mkTenant('b')];
      const login = `${TAG}-mdp@x.test`;
      const { accountId } = await mkPerson(login, [A, B], { mustChangePwd: true });
      const next = randomBytes(12).toString('hex');
      await auth.changePassword({ accountId }, PASSWORD, next);

      const account = await runAsPlatform(() => prisma.account.findUnique({ where: { accountId } }));
      expect(await bcrypt.compare(next, account!.passwordHash!)).toBe(true);
      expect(account!.mustChangePwd).toBe(false);
      for (const t of [A, B]) {
        const rows = await runAsTenant(t, () => prisma.appUser.findMany({ where: { accountId } }));
        expect(rows).toHaveLength(1);
        expect(rows[0]!.passwordHash).toBe(account!.passwordHash);
        expect(rows[0]!.mustChangePwd).toBe(false);
      }
      // L'ancien mot de passe ne marche plus, le nouveau oui.
      expect((await rejectionOf(auth.login(login, PASSWORD))).status).toBe(401);
      await expect(auth.login(login, next)).resolves.toBeDefined();
    });

    it('échec de la recopie : rien n’est écrit (transaction annulée)', async () => {
      const [A, B] = [await mkTenant('a'), await mkTenant('b')];
      const { accountId } = await mkPerson(`${TAG}-rollback@x.test`, [A, B]);
      // Langue hors liste : acceptée par la colonne du compte, refusée par le CHECK d'app_user.
      await expect(
        (auth as unknown as { writeAccountIdentity(id: number, d: { locale: string }): Promise<void> }).writeAccountIdentity(accountId, { locale: 'zz' }),
      ).rejects.toBeDefined();
      const account = await runAsPlatform(() => prisma.account.findUnique({ where: { accountId } }));
      expect(account!.locale).toBe('fr');
      for (const t of [A, B]) {
        const rows = await runAsTenant(t, () => prisma.appUser.findMany({ where: { accountId } }));
        expect(rows[0]!.locale).toBe('fr');
      }
    });

    it('updateLocale : compte et copies de tous les tenants', async () => {
      const [A, B] = [await mkTenant('a'), await mkTenant('b')];
      const { accountId, userIds } = await mkPerson(`${TAG}-langue@x.test`, [A, B]);
      await runAsTenant(A, () => auth.updateLocale(userIds[0]!, 'es'));
      expect((await runAsPlatform(() => prisma.account.findUnique({ where: { accountId } })))!.locale).toBe('es');
      for (const t of [A, B]) {
        const rows = await runAsTenant(t, () => prisma.appUser.findMany({ where: { accountId } }));
        expect(rows[0]!.locale).toBe('es');
      }
    });
  });

  describe('middleware + garde d’accès', () => {
    it('jeton de tenant valide : le contexte s’ouvre, la requête métier réussit dans le bon tenant', async () => {
      const A = await mkTenant('a');
      const login = `${TAG}-pipe`;
      await mkPerson(login, [A]);
      const out = await pipeline(bearer(await tokenOf(login)), inTenantHandler);
      expect(out.result).toEqual({ count: 1, tenantId: A });
    });

    it('tenant suspendu -> TENANT_SUSPENDED (après expiration ou invalidation du cache)', async () => {
      const A = await mkTenant('a');
      const login = `${TAG}-pipe-susp`;
      await mkPerson(login, [A]);
      const headers = bearer(await tokenOf(login));
      expect((await pipeline(headers, inTenantHandler)).result).toBeDefined();
      await runAsPlatform(() => prisma.tenant.update({ where: { tenantId: A }, data: { status: 'suspended' } }));
      invalidateAuthCache();
      const out = await pipeline(headers, inTenantHandler);
      expect(out.error).toMatchObject({ status: 403, body: { code: 'TENANT_SUSPENDED' } });
    });

    it('appartenance désactivée -> MEMBERSHIP_DISABLED', async () => {
      const A = await mkTenant('a');
      const login = `${TAG}-pipe-desact`;
      const { accountId } = await mkPerson(login, [A]);
      const headers = bearer(await tokenOf(login));
      await runAsTenant(A, () => prisma.appUser.updateMany({ where: { accountId }, data: { isDisabled: true } }));
      const out = await pipeline(headers, inTenantHandler);
      expect(out.error).toMatchObject({ status: 403, body: { code: 'MEMBERSHIP_DISABLED' } });
    });

    it('compte désactivé -> 401', async () => {
      const A = await mkTenant('a');
      const login = `${TAG}-pipe-compte`;
      const { accountId } = await mkPerson(login, [A]);
      const headers = bearer(await tokenOf(login));
      await runAsPlatform(() => prisma.account.update({ where: { accountId }, data: { isDisabled: true } }));
      expect((await pipeline(headers, inTenantHandler)).error).toMatchObject({ status: 401 });
    });

    it('époque de session périmée (appartenance, tenant, compte) -> SESSION_REVOKED', async () => {
      const A = await mkTenant('a');
      const login = `${TAG}-pipe-epoque`;
      const { accountId } = await mkPerson(login, [A]);

      let headers = bearer(await tokenOf(login));
      await runAsTenant(A, () => prisma.appUser.updateMany({ where: { accountId }, data: { sessionEpoch: { increment: 1 } } }));
      expect((await pipeline(headers, inTenantHandler)).error).toMatchObject({ status: 401, body: { code: 'SESSION_REVOKED' } });

      headers = bearer(await tokenOf(login));
      invalidateAuthCache();
      expect((await pipeline(headers, inTenantHandler)).result).toBeDefined();
      await runAsPlatform(() => prisma.tenant.update({ where: { tenantId: A }, data: { sessionEpoch: { increment: 1 } } }));
      invalidateAuthCache();
      expect((await pipeline(headers, inTenantHandler)).error).toMatchObject({ body: { code: 'SESSION_REVOKED' } });

      headers = bearer(await tokenOf(login));
      await runAsPlatform(() => prisma.account.update({ where: { accountId }, data: { sessionEpoch: { increment: 1 } } }));
      invalidateAuthCache();
      expect((await pipeline(headers, inTenantHandler)).error).toMatchObject({ body: { code: 'SESSION_REVOKED' } });
    });

    it('un identifiant d’appartenance d’un autre compte dans le jeton est refusé', async () => {
      const A = await mkTenant('a');
      const mine = await mkPerson(`${TAG}-pipe-moi`, [A]);
      const other = await mkPerson(`${TAG}-pipe-autre`, [A]);
      const forged = jwt.sign({
        typ: 'tenant', sub: other.userIds[0], userId: other.userIds[0], accountId: mine.accountId, tenantId: A,
        username: 'x', isAdmin: true, userGroupId: null, isOperator: false, ep: 0, tep: 0, aep: 0,
      });
      expect((await pipeline(bearer(forged), inTenantHandler)).error).toMatchObject({ status: 401 });
    });
  });

  describe('clé d’agent de numérisation', () => {
    it('clé propre (empreinte en base) : contexte du tenant ; révoquée : refusée ; tenant suspendu : TENANT_SUSPENDED', async () => {
      const A = await mkTenant('agent');
      const { plain, keyHash, keyPrefix } = generateScanAgentKey();
      const key = await runAsPlatform(() =>
        prisma.scanAgentKey.create({ data: { tenantId: A, name: 'poste test', keyPrefix, keyHash } }),
      );

      const agentTenant = () => Promise.resolve(requireTenantContext().tenantId);
      const first = await pipeline({ 'x-api-key': plain }, agentTenant, [ALLOW_SCAN_AGENT_KEY]);
      expect(first.result).toBe(A);
      // Sur une route qui n'autorise pas la clé : refusée.
      expect((await pipeline({ 'x-api-key': plain }, agentTenant)).error).toMatchObject({ status: 401 });
      const row = await runAsPlatform(() => prisma.scanAgentKey.findUnique({ where: { scanAgentKeyId: key.scanAgentKeyId } }));
      expect(row!.keyHash).toBe(keyHash);
      expect(row!.lastUsedAt).toBeInstanceOf(Date);

      await runAsPlatform(() => prisma.tenant.update({ where: { tenantId: A }, data: { status: 'suspended' } }));
      invalidateAuthCache();
      expect((await pipeline({ 'x-api-key': plain }, agentTenant, [ALLOW_SCAN_AGENT_KEY])).error).toMatchObject({
        status: 403,
        body: { code: 'TENANT_SUSPENDED' },
      });

      await runAsPlatform(() => prisma.tenant.update({ where: { tenantId: A }, data: { status: 'active' } }));
      await runAsPlatform(() => prisma.scanAgentKey.update({ where: { scanAgentKeyId: key.scanAgentKeyId }, data: { revokedAt: new Date() } }));
      invalidateAuthCache();
      expect(await access.resolve({ 'x-api-key': plain })).toEqual({ state: 'none', source: 'none' });
    });

    it('clé historique : rattachée à son tenant tant qu’aucune clé propre n’existe, puis remplacée', async () => {
      const A = await mkTenant('historique');
      envKey = randomBytes(24).toString('hex');
      const cfg = (access as unknown as { config: { get: (k: string) => unknown } }).config;
      const original = cfg.get;
      cfg.get = (k: string) => (k === 'SCAN_AGENT_TENANT_ID' ? A : original(k));
      try {
        expect(await access.resolve({ 'x-api-key': envKey })).toMatchObject({ state: 'ok', tenantId: A });
        const own = generateScanAgentKey();
        await runAsPlatform(() => prisma.scanAgentKey.create({ data: { tenantId: A, name: 'propre', keyPrefix: own.keyPrefix, keyHash: own.keyHash } }));
        invalidateAuthCache();
        expect((await access.resolve({ 'x-api-key': envKey })).state).toBe('none');
        expect((await access.resolve({ 'x-api-key': own.plain })).state).toBe('ok');
      } finally {
        cfg.get = original;
        envKey = undefined;
      }
    });
  });
});
