import { dashboardFilterSchema, repartitionFilterSchema } from './dashboard.dto';

describe('dashboardFilterSchema — bornes de période', () => {
  it('accepte un jour calendaire valide', () => {
    const r = dashboardFilterSchema.safeParse({ dateFrom: '2026-02-28', dateTo: '2024-02-29' });
    expect(r.success).toBe(true);
  });

  it.each(['2026-13-01', '2026-00-10', '2026-02-31', '2025-02-29', '2026-04-31'])(
    'refuse le jour inexistant %s',
    (jour) => {
      expect(dashboardFilterSchema.safeParse({ dateFrom: jour }).success).toBe(false);
      expect(dashboardFilterSchema.safeParse({ dateTo: jour }).success).toBe(false);
    },
  );

  it('refuse toujours un format autre que AAAA-MM-JJ', () => {
    expect(dashboardFilterSchema.safeParse({ dateFrom: '28/02/2026' }).success).toBe(false);
  });

  it('la répartition hérite du même contrôle', () => {
    expect(
      repartitionFilterSchema.safeParse({ dimension: 'statut', dateFrom: '2026-13-01' }).success,
    ).toBe(false);
  });
});
