import { analyticsFilterSchema, analyticsTargetsSchema } from './analytics.dto';

describe('analytics.dto : dates', () => {
  it('refuse une date inexistante au lieu de la laisser provoquer une erreur 500', () => {
    expect(analyticsFilterSchema.safeParse({ dateFrom: '2026-13-45' }).success).toBe(false);
    expect(analyticsFilterSchema.safeParse({ dateTo: '2026-02-30' }).success).toBe(false);
    expect(analyticsTargetsSchema.safeParse({ periodStart: '2026-00-10' }).success).toBe(false);
    expect(analyticsFilterSchema.safeParse({ dateFrom: '2028-02-29' }).success).toBe(true);
  });
});
