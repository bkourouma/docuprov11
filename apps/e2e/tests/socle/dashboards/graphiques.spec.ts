/**
 * Graphiques des tableaux de bord avec des données, en arabe et en français (SOC-99).
 *
 * La date de dépôt d'un document est posée par le serveur : on ne peut pas créer par l'API une série
 * sur plusieurs jours. L'agrégat `POST /analytics/overview` est donc simulé, avec de petites valeurs
 * (0 et 1), là où les graduations et les dates des axes se dégradaient. Données fictives. Le rendu
 * des axes (canvas) se relit sur les captures `socle-dashboards-<langue>-graphiques.png`.
 */
import { test, expect, inspecterEcran, type Langue } from '../../../fixtures';

const JOURS = 30;

function agregat(du: string, au: string, noms: [string, string]) {
  const fin = Date.parse(`${au}T00:00:00Z`);
  let cumul = 0;
  const timeline = Array.from({ length: JOURS }, (_, i) => {
    const bucket = new Date(fin - (JOURS - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    const count = i === 10 || i === 25 ? 1 : 0;
    cumul += count;
    return { bucket, count, cumulative: cumul };
  });
  const parts = [
    { name: noms[0], value: 1 },
    { name: noms[1], value: 1 },
  ];
  return {
    period: { from: du, to: au, previousFrom: du, previousTo: au },
    basis: 'created_at',
    granularity: 'day',
    kpis: {
      totalDocuments: 2,
      documentsArchived: 2,
      documentsPending: 0,
      documentsFrozen: 0,
      documentTypes: 2,
      dossiers: 2,
      totalPages: 2,
      totalBytes: 2048,
      periodDocuments: 2,
      previousPeriodDocuments: 0,
      indexationRate: 1,
      anomalies: { sansType: 0, sansDossier: 0, sansDate: 0, sansCote: 0 },
    },
    timeline,
    objective: {
      hasTarget: false,
      metric: 'documents',
      target: 0,
      realized: 0,
      pct: 0,
      dayOfMonth: 1,
      daysInMonth: 30,
      projectedEndOfMonth: 0,
      requiredDailyRate: 0,
    },
    byType: parts,
    byDossier: parts,
    byPlan: parts,
    pipeline: { total: 0, termines: 0, echecs: 0, ouverts: 0, failureRate: 0 },
  };
}

const CAS: Array<{ langue: Langue; noms: [string, string] }> = [
  { langue: 'ar', noms: ['عقد', 'فاتورة'] },
  { langue: 'fr', noms: ['Contrat', 'Facture'] },
];

for (const { langue, noms } of CAS) {
  test(`SOC-99 graphiques des tableaux de bord avec des données (${langue})`, async ({
    openPage,
    newTenant,
  }) => {
    const tenant = await newTenant();
    const page = await openPage({ as: tenant, langue, viewport: { width: 1280, height: 900 } });
    await page.route(
      (url) => url.pathname === '/api/analytics/overview',
      async (route) => {
        const filtre = route.request().postDataJSON() as { dateFrom: string; dateTo: string };
        await route.fulfill({ status: 200, json: agregat(filtre.dateFrom, filtre.dateTo, noms) });
      },
    );
    await page.goto('/dashboards');
    await expect(page.locator('html')).toHaveAttribute('dir', langue === 'ar' ? 'rtl' : 'ltr');
    for (const id of ['type', 'dossier', 'plan', 'evolution']) {
      const zone = page.locator(`[data-widget="${id}"]`);
      await expect(zone.getByRole('img').first()).toBeVisible();
      await expect(zone.locator('canvas').first()).toBeVisible();
    }
    // La grille relaie sa largeur aux graphiques 260 ms après la mesure : on attend des canevas
    // qui ne changent plus de taille avant la capture.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const mesurer = () =>
              [...document.querySelectorAll('[data-widget] canvas')]
                .map((c) => `${c.clientWidth}x${c.clientHeight}:${(c as HTMLCanvasElement).toDataURL().length}`)
                .join('|');
            const avant = mesurer();
            await new Promise((r) => setTimeout(r, 600));
            return avant === mesurer();
          }),
        { timeout: 20_000 },
      )
      .toBe(true);
    await inspecterEcran(page, `socle-dashboards-${langue}-graphiques`);
  });
}
