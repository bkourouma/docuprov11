import { ConflictException, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { getTenantScope } from '@archivage/db';
import { OperatorsService, OPERATORS_LOCK_KEY } from './operators.service';
import { createOperatorSchema } from './operators.dto';
import type { OperatorActor } from './platform-actor';
import * as authCache from '../auth/auth-cache';

const actor: OperatorActor = { accountId: 1, label: 'Exploitant' };
const PASSWORD = 'mot-de-passe-solide-1';

interface AccountRow {
  accountId: number;
  login: string;
  firstName: string;
  lastName: string;
  passwordHash: string | null;
  isOperator: boolean;
  isDisabled: boolean;
  mustChangePwd: boolean;
  sessionEpoch: number;
  createdAt: Date;
}

const account = (accountId: number, extra: Partial<AccountRow> = {}): AccountRow => ({
  accountId,
  login: `op${accountId}`,
  firstName: 'Prénom',
  lastName: `Nom${accountId}`,
  passwordHash: 'HASH-SECRET',
  isOperator: true,
  isDisabled: false,
  mustChangePwd: false,
  sessionEpoch: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  ...extra,
});

function setup(accounts: AccountRow[], opts: { failCreateWithP2002?: boolean } = {}) {
  const events: string[] = [];
  const audits: Record<string, unknown>[] = [];
  const scopes: (string | undefined)[] = [];
  const deactivated: string[] = [];
  /** Journal de la console, du plus ancien au plus récent. */
  const trail: { action: string; objectId: string }[] = [];
  const ensurePlatform = () => scopes.push(getTenantScope()?.kind);
  const pick = (row: AccountRow, select?: Record<string, boolean>) => {
    if (!select) return { ...row };
    return Object.fromEntries(Object.entries(select).filter(([, v]) => v).map(([k]) => [k, row[k as keyof AccountRow]]));
  };

  const db = {
    account: {
      findMany: jest.fn((args: { where: { OR: Record<string, unknown>[] }; select: Record<string, boolean> }) => {
        ensurePlatform();
        const ids = args.where.OR.flatMap((c) => ((c.accountId as { in?: number[] } | undefined)?.in ?? []));
        return Promise.resolve(
          accounts.filter((a) => a.isOperator || ids.includes(a.accountId)).map((a) => pick(a, args.select)),
        );
      }),
      findUnique: jest.fn((args: { where: { accountId: number }; select: Record<string, boolean> }) => {
        ensurePlatform();
        const row = accounts.find((a) => a.accountId === args.where.accountId);
        return Promise.resolve(row ? pick(row, args.select) : null);
      }),
      findFirst: jest.fn((args: { where: { login: { equals: string } } }) => {
        ensurePlatform();
        const row = accounts.find((a) => a.login.toLowerCase() === args.where.login.equals.toLowerCase());
        return Promise.resolve(row ? { accountId: row.accountId } : null);
      }),
      count: jest.fn(() => {
        ensurePlatform();
        events.push('count');
        return Promise.resolve(accounts.filter((a) => a.isOperator && !a.isDisabled).length);
      }),
      create: jest.fn((args: { data: Partial<AccountRow>; select: Record<string, boolean> }) => {
        ensurePlatform();
        if (opts.failCreateWithP2002) return Promise.reject(Object.assign(new Error('unique'), { code: 'P2002' }));
        const row = { ...account(accounts.length + 10), ...args.data } as AccountRow;
        accounts.push(row);
        return Promise.resolve(pick(row, args.select));
      }),
      update: jest.fn(
        (args: { where: { accountId: number }; data: Record<string, unknown>; select: Record<string, boolean> }) => {
          ensurePlatform();
          const row = accounts.find((a) => a.accountId === args.where.accountId)!;
          for (const [k, v] of Object.entries(args.data)) {
            if (v && typeof v === 'object' && 'increment' in v) (row as unknown as Record<string, number>)[k]! += (v as { increment: number }).increment;
            else (row as unknown as Record<string, unknown>)[k] = v;
          }
          return Promise.resolve(pick(row, args.select));
        },
      ),
    },
    platformAudit: {
      findMany: jest.fn(() => {
        ensurePlatform();
        return Promise.resolve(deactivated.map((objectId) => ({ objectId })));
      }),
      findFirst: jest.fn((args: { where: { objectType: string; objectId: string; action: { startsWith: string } } }) => {
        ensurePlatform();
        const last = [...trail]
          .reverse()
          .find((e) => e.objectId === args.where.objectId && e.action.startsWith(args.where.action.startsWith));
        return Promise.resolve(last ? { action: last.action } : null);
      }),
    },
    $executeRaw: jest.fn((query: { sql: string; values: unknown[] }) => {
      events.push(`lock:${query.values[0]}`);
      return Promise.resolve([]);
    }),
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(guarded)),
  };
  // Aucun modèle de tenant ne peut être touché : tout accès hors modèles plateforme échoue.
  const allowed = new Set(['account', 'platformAudit', '$executeRaw', '$transaction']);
  const guarded: unknown = new Proxy(db, {
    get(target, prop: string) {
      if (!allowed.has(prop)) throw new Error(`modèle interdit : ${String(prop)}`);
      return target[prop as keyof typeof target];
    },
  });
  const auditService = {
    record: jest.fn((entry: Record<string, unknown>) => {
      events.push(`audit:${String(entry.action)}`);
      audits.push(entry);
      return Promise.resolve();
    }),
  };
  const service = new OperatorsService(guarded as never, auditService as never);
  return { service, db, accounts, events, audits, scopes, deactivated, trail, auditService };
}

describe('OperatorsService', () => {
  let invalidate: jest.SpyInstance;
  beforeEach(() => {
    invalidate = jest.spyOn(authCache, 'invalidateAuthCache').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  describe('list', () => {
    it('renvoie les exploitants sans empreinte de mot de passe, en contexte plateforme', async () => {
      const { service, scopes } = setup([account(1), account(2, { isDisabled: true }), account(3, { isOperator: false })]);
      const items = await service.list();
      expect(items.map((i) => i.accountId)).toEqual([1, 2]);
      expect(items[0]).toEqual({
        accountId: 1,
        login: 'op1',
        name: 'Prénom Nom1',
        isOperator: true,
        isDisabled: false,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      });
      expect(JSON.stringify(items)).not.toMatch(/HASH-SECRET|passwordHash/);
      expect(scopes.every((s) => s === 'platform')).toBe(true);
    });

    it('garde visibles les comptes dont la qualité a été retirée, pour pouvoir la rendre', async () => {
      const { service, deactivated } = setup([account(1), account(2, { isOperator: false })]);
      deactivated.push('2');
      expect((await service.list()).map((i) => [i.accountId, i.isOperator])).toEqual([
        [1, true],
        [2, false],
      ]);
    });
  });

  describe('create', () => {
    it('crée un exploitant (mustChangePwd, hash bcrypt coût 12), trace sans secret, ne renvoie pas le mot de passe', async () => {
      const { service, accounts, audits } = setup([account(1)]);
      const created = await service.create(
        { login: 'nouveau.op', firstName: 'Awa', lastName: 'Diallo', password: PASSWORD },
        actor,
      );
      const row = accounts.at(-1)!;
      expect(row).toMatchObject({ login: 'nouveau.op', isOperator: true, mustChangePwd: true });
      expect(row.passwordHash).toMatch(/^\$2[aby]\$12\$/);
      expect(await bcrypt.compare(PASSWORD, row.passwordHash!)).toBe(true);
      expect(created).toMatchObject({ login: 'nouveau.op', name: 'Awa Diallo', isOperator: true });
      expect(JSON.stringify(created)).not.toContain(PASSWORD);
      expect(JSON.stringify(created)).not.toMatch(/passwordHash|\$2[aby]\$/);
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({ actorAccountId: 1, action: 'operator.create', objectType: 'account' });
      expect(JSON.stringify(audits)).not.toMatch(new RegExp(`${PASSWORD}|\\$2[aby]\\$`));
    });

    it('refuse un identifiant déjà pris (casse ignorée) avec le code exact, sans créer', async () => {
      const { service, accounts } = setup([account(1, { login: 'Chef' })]);
      const error = await service
        .create({ login: 'chef', firstName: 'A', lastName: 'B', password: PASSWORD }, actor)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({ code: 'OPERATOR_LOGIN_TAKEN' });
      expect(accounts).toHaveLength(1);
    });

    it("traduit la violation d'unicité Prisma en OPERATOR_LOGIN_TAKEN", async () => {
      const { service } = setup([account(1)], { failCreateWithP2002: true });
      await expect(
        service.create({ login: 'libre', firstName: 'A', lastName: 'B', password: PASSWORD }, actor),
      ).rejects.toMatchObject({ response: { code: 'OPERATOR_LOGIN_TAKEN' } });
    });

    it("ne crée aucune appartenance : aucun modèle de tenant n'est touché", async () => {
      const { service } = setup([account(1)]);
      await expect(
        service.create({ login: 'sans.droit', firstName: 'A', lastName: 'B', password: PASSWORD }, actor),
      ).resolves.toBeDefined();
    });
  });

  describe('deactivate', () => {
    it("retire la qualité d'exploitant, ferme les sessions, garde isDisabled, trace et invalide le cache", async () => {
      const { service, accounts, audits } = setup([account(1), account(2, { sessionEpoch: 4 })]);
      const out = await service.deactivate(2, actor);
      expect(out).toMatchObject({ accountId: 2, isOperator: false, isDisabled: false });
      expect(accounts[1]).toMatchObject({ isOperator: false, isDisabled: false, sessionEpoch: 5 });
      expect(audits[0]).toMatchObject({ action: 'operator.deactivate', objectType: 'account', objectId: 2 });
      expect(invalidate).toHaveBeenCalledTimes(1);
    });

    it('prend le verrou consultatif AVANT de compter les exploitants actifs', async () => {
      const { service, events } = setup([account(1), account(2)]);
      await service.deactivate(2, actor);
      expect(events.indexOf(`lock:${OPERATORS_LOCK_KEY}`)).toBe(0);
      expect(events.indexOf('count')).toBeGreaterThan(events.indexOf(`lock:${OPERATORS_LOCK_KEY}`));
      expect(events.indexOf('audit:operator.deactivate')).toBeGreaterThan(events.indexOf('count'));
    });

    it('refuse de retirer le dernier exploitant actif (LAST_OPERATOR), y compris pour soi-même', async () => {
      const { service, accounts, audits } = setup([account(1), account(2, { isDisabled: true })]);
      const error = await service.deactivate(1, actor).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({ code: 'LAST_OPERATOR' });
      expect(accounts[0]).toMatchObject({ isOperator: true, sessionEpoch: 0 });
      expect(audits).toHaveLength(0);
      expect(invalidate).not.toHaveBeenCalled();
    });

    it("permet à un exploitant de se désactiver lui-même s'il en reste un autre", async () => {
      const { service, accounts } = setup([account(1), account(2)]);
      await service.deactivate(1, actor);
      expect(accounts[0]!.isOperator).toBe(false);
    });

    it("n'empêche pas de retirer un exploitant déjà désactivé en tant que compte (il ne comptait pas)", async () => {
      const { service, accounts } = setup([account(1), account(2, { isDisabled: true })]);
      await service.deactivate(2, actor);
      expect(accounts[1]!.isOperator).toBe(false);
    });

    it('est sans effet ni trace sur un compte qui n\'est pas exploitant', async () => {
      const { service, audits } = setup([account(1), account(3, { isOperator: false })]);
      const out = await service.deactivate(3, actor);
      expect(out.isOperator).toBe(false);
      expect(audits).toHaveLength(0);
      expect(invalidate).not.toHaveBeenCalled();
    });

    it('répond 404 pour un compte inconnu', async () => {
      const { service } = setup([account(1)]);
      await expect(service.deactivate(99, actor)).rejects.toBeInstanceOf(NotFoundException);
    });

    it("n'écrit que dans la plateforme (aucun modèle de tenant)", async () => {
      const { service, scopes } = setup([account(1), account(2)]);
      await service.deactivate(2, actor);
      expect(scopes.length).toBeGreaterThan(0);
      expect(scopes.every((s) => s === 'platform')).toBe(true);
    });
  });

  describe('reactivate', () => {
    it("rend la qualité à un compte désactivé par la console, trace et invalide le cache", async () => {
      const { service, accounts, audits, trail } = setup([account(1), account(2, { isOperator: false })]);
      trail.push({ action: 'operator.deactivate', objectId: '2' });
      const out = await service.reactivate(2, actor);
      expect(out.isOperator).toBe(true);
      expect(accounts[1]!.isOperator).toBe(true);
      expect(audits[0]).toMatchObject({ action: 'operator.reactivate', objectType: 'account', objectId: 2 });
      expect(invalidate).toHaveBeenCalledTimes(1);
    });

    it('est sans effet ni trace sur un exploitant déjà actif', async () => {
      const { service, audits } = setup([account(1)]);
      const out = await service.reactivate(1, actor);
      expect(out.isOperator).toBe(true);
      expect(audits).toHaveLength(0);
      expect(invalidate).not.toHaveBeenCalled();
    });

    it('répond 404 pour un compte inconnu', async () => {
      const { service } = setup([account(1)]);
      await expect(service.reactivate(99, actor)).rejects.toBeInstanceOf(NotFoundException);
    });

    const expectRefused = async (
      accounts: AccountRow[],
      trailEntries: { action: string; objectId: string }[],
      target: number,
    ) => {
      const ctx = setup(accounts);
      ctx.trail.push(...trailEntries);
      const error = await ctx.service.reactivate(target, actor).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({ code: 'OPERATOR_NOT_REACTIVABLE' });
      expect(ctx.accounts.find((a) => a.accountId === target)!.isOperator).toBe(false);
      expect(ctx.db.account.update).not.toHaveBeenCalled();
      expect(ctx.audits).toHaveLength(0);
      expect(invalidate).not.toHaveBeenCalled();
    };

    it("refuse un compte qui n'a jamais été exploitant, sans écriture", async () => {
      await expectRefused([account(1), account(3, { isOperator: false })], [], 3);
    });

    it("refuse un compte désactivé, même si la console lui avait retiré la qualité, sans écriture", async () => {
      await expectRefused(
        [account(1), account(2, { isOperator: false, isDisabled: true })],
        [{ action: 'operator.deactivate', objectId: '2' }],
        2,
      );
    });

    it("refuse si l'événement console le plus récent n'est pas une désactivation", async () => {
      await expectRefused(
        [account(1), account(2, { isOperator: false })],
        [
          { action: 'operator.deactivate', objectId: '2' },
          { action: 'operator.reactivate', objectId: '2' },
        ],
        2,
      );
    });

    it("ignore la trace d'un autre compte", async () => {
      await expectRefused(
        [account(1), account(2, { isOperator: false }), account(3, { isOperator: false })],
        [{ action: 'operator.deactivate', objectId: '3' }],
        2,
      );
    });
  });
});

describe('createOperatorSchema', () => {
  const valid = { login: 'chef.op', firstName: 'A', lastName: 'B', password: PASSWORD };
  it('accepte une saisie valide', () => {
    expect(createOperatorSchema.safeParse(valid).success).toBe(true);
  });
  it.each([
    ['adresse e-mail', { login: 'a@b.com' }],
    ['espace', { login: 'chef op' }],
    ['mot de passe trop court', { password: 'court-12345' }],
    ['champ inconnu', { isOperator: false }],
    ['prénom absent', { firstName: '' }],
  ])('refuse : %s', (_label, patch) => {
    expect(createOperatorSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});
