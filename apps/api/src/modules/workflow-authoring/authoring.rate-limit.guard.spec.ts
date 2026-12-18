import { HttpException, HttpStatus, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import {
  AUTHORING_RATE_LIMIT_PER_MINUTE,
  AUTHORING_RATE_MAX_KEYS,
  AUTHORING_RATE_WINDOW_MS,
  AuthoringRateLimitGuard,
} from './authoring.rate-limit.guard';

function ctx(user: AuthUser | undefined, setHeader = jest.fn()): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }), getResponse: () => ({ setHeader }) }),
  } as unknown as ExecutionContext;
}

const u = (userId: number, tenantId = 1): AuthUser => ({
  userId,
  username: `u${userId}`,
  isAdmin: false,
  userGroupId: userId,
  tenantId,
});

function setup(start = 1_000_000) {
  const guard = new AuthoringRateLimitGuard();
  let now = start;
  guard.clock = () => now;
  return { guard, advance: (ms: number) => (now += ms) };
}

describe('AuthoringRateLimitGuard', () => {
  it('la limite est de 5 générations par minute', () => {
    expect(AUTHORING_RATE_LIMIT_PER_MINUTE).toBe(5);
  });

  it('autorise 5 requêtes puis refuse la 6e en 429 français avec Retry-After', () => {
    const { guard, advance } = setup();
    for (let i = 0; i < 5; i++) {
      expect(guard.canActivate(ctx(u(1)))).toBe(true);
      advance(1000);
    }
    const setHeader = jest.fn();
    let err: unknown;
    try {
      guard.canActivate(ctx(u(1), setHeader));
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    expect((err as HttpException).message).toMatch(/Trop de requêtes/);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '55');
  });

  it('libère après la fenêtre glissante', () => {
    const { guard, advance } = setup();
    for (let i = 0; i < 5; i++) guard.canActivate(ctx(u(1)));
    expect(() => guard.canActivate(ctx(u(1)))).toThrow(HttpException);
    advance(AUTHORING_RATE_WINDOW_MS + 1);
    expect(guard.canActivate(ctx(u(1)))).toBe(true);
  });

  it('utilisateurs indépendants ; non authentifié laissé aux autres gardes', () => {
    const { guard } = setup();
    for (let i = 0; i < 5; i++) guard.canActivate(ctx(u(1)));
    expect(guard.canActivate(ctx(u(2)))).toBe(true);
    expect(guard.canActivate(ctx(undefined))).toBe(true);
  });

  it('mémoire bornée : au plus AUTHORING_RATE_MAX_KEYS utilisateurs suivis', () => {
    const { guard } = setup();
    for (let i = 1; i <= AUTHORING_RATE_MAX_KEYS + 10; i++) guard.canActivate(ctx(u(i)));
    expect(guard.trackedKeys).toBe(AUTHORING_RATE_MAX_KEYS);
  });

  describe('clé (tenant, appartenance)', () => {
    it('deux tenants ne partagent aucun compteur, même avec le même identifiant d’appartenance', () => {
      const { guard } = setup();
      for (let i = 0; i < 5; i++) guard.canActivate(ctx(u(1, 1)));
      expect(() => guard.canActivate(ctx(u(1, 1)))).toThrow(HttpException);
      // Même userId, autre tenant : compteur distinct.
      expect(guard.canActivate(ctx(u(1, 2)))).toBe(true);
      expect(guard.trackedKeys).toBe(2);
    });

    it('le compteur d’un tenant saturé ne ralentit pas les autres appartenances du même tenant', () => {
      const { guard } = setup();
      for (let i = 0; i < 5; i++) guard.canActivate(ctx(u(1, 1)));
      expect(guard.canActivate(ctx(u(2, 1)))).toBe(true);
    });

    it('un même compte dans deux tenants (deux appartenances) a deux compteurs', () => {
      const { guard } = setup();
      const inTenant1 = { ...u(10, 1), accountId: 99 };
      const inTenant2 = { ...u(20, 2), accountId: 99 };
      for (let i = 0; i < 5; i++) guard.canActivate(ctx(inTenant1));
      expect(() => guard.canActivate(ctx(inTenant1))).toThrow(HttpException);
      expect(guard.canActivate(ctx(inTenant2))).toBe(true);
    });

    it('identité sans tenant : refusée (401), jamais comptée', () => {
      const { guard } = setup();
      const noTenant: AuthUser = { userId: 1, username: 'x', isAdmin: false, userGroupId: 1 };
      expect(() => guard.canActivate(ctx(noTenant))).toThrow(UnauthorizedException);
      expect(guard.trackedKeys).toBe(0);
    });
  });
});
