import type { ExecutionContext } from '@nestjs/common';
import { FixedWindowCounter, PUBLIC_RATE_LIMIT, PublicRateLimitGuard } from './public-rate-limit.guard';

describe('FixedWindowCounter', () => {
  it('admet jusqu’au seuil puis renvoie un délai, par clé', () => {
    let now = 1_000;
    const counter = new FixedWindowCounter(2, 10_000, () => now);
    expect(counter.hit('a')).toBe(0);
    expect(counter.hit('a')).toBe(0);
    expect(counter.hit('a')).toBeGreaterThan(0);
    expect(counter.hit('b')).toBe(0);
    now += 10_000;
    expect(counter.hit('a')).toBe(0);
  });
});

describe('PublicRateLimitGuard', () => {
  class RouteGroup {}
  const context = (ip: string, headers: Record<string, string>): ExecutionContext =>
    ({
      getClass: () => RouteGroup,
      switchToHttp: () => ({
        getRequest: () => ({ ip }),
        getResponse: () => ({ setHeader: (k: string, v: string) => (headers[k] = v) }),
      }),
    }) as unknown as ExecutionContext;

  it('répond 429 avec Retry-After au-delà du seuil, par adresse IP', () => {
    const guard = new PublicRateLimitGuard();
    const headers: Record<string, string> = {};
    for (let i = 0; i < PUBLIC_RATE_LIMIT; i += 1) expect(guard.canActivate(context('10.0.0.1', headers))).toBe(true);
    expect(() => guard.canActivate(context('10.0.0.1', headers))).toThrow(
      expect.objectContaining({ status: 429 }),
    );
    expect(Number(headers['Retry-After'])).toBeGreaterThan(0);
    expect(guard.canActivate(context('10.0.0.2', {}))).toBe(true);
  });
});
