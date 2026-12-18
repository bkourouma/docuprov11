import { FailureLimiter } from './failure-limiter';

describe('FailureLimiter', () => {
  it('bloque au seuil, par clé, puis libère à la fin de la fenêtre', () => {
    let now = 1_000;
    const limiter = new FailureLimiter(2, 1_000, () => now);
    limiter.recordFailure('a');
    expect(limiter.isBlocked('a')).toBe(false);
    limiter.recordFailure('a');
    expect(limiter.isBlocked('a')).toBe(true);
    expect(limiter.isBlocked('b')).toBe(false);
    now += 1_001;
    expect(limiter.isBlocked('a')).toBe(false);
  });

  it('un succès efface le compteur', () => {
    const limiter = new FailureLimiter(1, 1_000);
    limiter.recordFailure('a');
    limiter.reset('a');
    expect(limiter.isBlocked('a')).toBe(false);
  });
});
