import { Prisma } from '@prisma/client';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import { DashboardService } from './dashboard.service';
import type { AuthUser } from '../auth/auth.types';
import type { MailScope } from './domain';
import { dashboardFilterSchema, REPARTITION_DIMENSIONS } from './dashboard.dto';
import { fakeSystemTypes } from './system-inputation-types.fake';

// Isolation des tenants du tableau de bord : chaque requête SQL brute doit filtrer CHAQUE table
// tenant qu'elle lit (FROM, JOIN, sous-requêtes) sur le tenant courant.

const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };
const TENANT_A = 1;
const TENANT_B = 2;

/** Tables tenant lues par le tableau de bord. */
const TABLES_TENANT = [
  'mail',
  'mail_inputation',
  'mail_inputation_type',
  'mail_document',
  'mail_scanned_document',
  'mail_objet',
  'mail_nature',
  'mail_confidentialite',
  'mail_depart_type',
  'organigramme',
  'external_entity',
  'external_entity_type',
  'app_user_group',
  'app_user',
  'app_group',
  'notification',
];

interface TableRef {
  table: string;
  alias: string;
}

/** Extrait les couples (table tenant, alias) d'un SQL : `FROM|JOIN <table> <alias>`. */
function tablesDe(sql: string): TableRef[] {
  const refs: TableRef[] = [];
  const re = /\b(?:FROM|JOIN)\s+([a-z_]+)\s+([a-z_][a-z0-9_]*)/g;
  for (const m of sql.matchAll(re)) {
    if (TABLES_TENANT.includes(m[1] as string)) {
      refs.push({ table: m[1] as string, alias: m[2] as string });
    }
  }
  return refs;
}

/** Vrai si `"alias"."tenant_id" = $n` figure dans le SQL avec `tenantId` pour valeur liée. */
function filtreTenantPresent(q: Prisma.Sql, alias: string, tenantId: number): boolean {
  const re = new RegExp(`"${alias}"\\."tenant_id" = \\$(\\d+)`, 'g');
  for (const m of q.text.matchAll(re)) {
    if (q.values[Number(m[1]) - 1] === tenantId) return true;
  }
  return false;
}

describe('DashboardService : isolation des tenants', () => {
  let prisma: { $queryRaw: jest.Mock };
  let mails: { mailScope: jest.Mock };
  let service: DashboardService;

  const requetes = (): Prisma.Sql[] => prisma.$queryRaw.mock.calls.map((c) => c[0] as Prisma.Sql);

  /** Toutes les méthodes publiques, avec des filtres qui activent les sous-requêtes optionnelles. */
  const toutAppeler = async (): Promise<void> => {
    const base = dashboardFilterSchema.parse({});
    const filtre = { ...base, organigrammeId: 5, externalEntityId: 7 };
    await service.alertes(user, filtre);
    await service.files(user, filtre);
    await service.synthese(user, filtre);
    await service.flux(user, filtre);
    for (const dimension of REPARTITION_DIMENSIONS) {
      await service.repartition(user, { ...filtre, dimension });
    }
    await service.retards(user, filtre);
    await service.delais(user, filtre);
    // La charge nominative n'est servie qu'en périmètre global.
    if ((await mails.mailScope(user)) === 'all') await service.charge(user, filtre);
    await service.hygiene(user, filtre);
  };

  const avecScope = (scope: MailScope): void => {
    mails.mailScope.mockResolvedValue(scope);
  };

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([]) };
    mails = { mailScope: jest.fn() };
    service = new DashboardService(
      prisma as unknown as ConstructorParameters<typeof DashboardService>[0],
      mails as unknown as ConstructorParameters<typeof DashboardService>[1],
      fakeSystemTypes(),
    );
  });

  describe.each<MailScope>(['all', 'imputed'])('périmètre « %s »', (scope) => {
    it('filtre chaque table tenant de chaque requête brute sur le tenant courant', async () => {
      avecScope(scope);
      await runAsTenant(TENANT_A, toutAppeler);

      const emises = requetes();
      expect(emises.length).toBeGreaterThanOrEqual(27);
      for (const q of emises) {
        const refs = tablesDe(q.text);
        expect(refs.length).toBeGreaterThan(0);
        for (const { table, alias } of refs) {
          const ok = filtreTenantPresent(q, alias, TENANT_A);
          if (!ok) {
            throw new Error(`Filtre tenant absent sur ${table} ${alias} dans : ${q.text}`);
          }
        }
      }
    });
  });

  it('le périmètre « imputed » filtre aussi la sous-requête d’imputation du périmètre', async () => {
    avecScope('imputed');
    await runAsTenant(TENANT_A, () =>
      service.files(user, dashboardFilterSchema.parse({})),
    );
    const sql = requetes()
      .map((q) => q.text)
      .join('\n');
    expect(sql).toContain('"mi_s"."tenant_id" = $');
  });

  it('le filtre par service cloisonne les deux niveaux du chemin de l’organigramme', async () => {
    avecScope('all');
    await runAsTenant(TENANT_A, () =>
      service.alertes(user, { ...dashboardFilterSchema.parse({}), organigrammeId: 5 }),
    );
    const q = requetes()[0] as Prisma.Sql;
    expect(filtreTenantPresent(q, 'racine', TENANT_A)).toBe(true);
    expect(filtreTenantPresent(q, 'enfant', TENANT_A)).toBe(true);
  });

  it('les jointures de dimension portent le filtre dans la clause ON (LEFT JOIN conservé)', async () => {
    avecScope('all');
    await runAsTenant(TENANT_A, () =>
      service.repartition(user, {
        ...dashboardFilterSchema.parse({}),
        dimension: 'type_entite',
      }),
    );
    const q = requetes()[0] as Prisma.Sql;
    const sql = q.text.replace(/\s+/g, ' ');
    expect(sql).toMatch(/LEFT JOIN external_entity ee ON [^W]*"ee"\."tenant_id" = \$\d+/);
    expect(sql).toMatch(/LEFT JOIN external_entity_type eet ON [^W]*"eet"\."tenant_id" = \$\d+/);
  });

  describe('deux tenants', () => {
    const valeursTenant = (q: Prisma.Sql): unknown[] => {
      const out: unknown[] = [];
      for (const m of q.text.matchAll(/"[a-z_0-9]+"\."tenant_id" = \$(\d+)/g)) {
        out.push(q.values[Number(m[1]) - 1]);
      }
      return out;
    };

    it('A puis B : chaque exécution ne lie que son propre tenant', async () => {
      avecScope('all');

      await runAsTenant(TENANT_A, toutAppeler);
      const pourA = requetes();
      prisma.$queryRaw.mockClear();
      await runAsTenant(TENANT_B, toutAppeler);
      const pourB = requetes();

      expect(pourA.length).toBe(pourB.length);
      expect(pourA.length).toBeGreaterThan(0);
      for (const q of pourA) {
        const v = valeursTenant(q);
        expect(v.length).toBeGreaterThan(0);
        expect(v.every((x) => x === TENANT_A)).toBe(true);
      }
      for (const q of pourB) {
        const v = valeursTenant(q);
        expect(v.length).toBeGreaterThan(0);
        expect(v.every((x) => x === TENANT_B)).toBe(true);
      }
    });

    it('exécutions concurrentes : aucun mélange de contexte', async () => {
      avecScope('all');
      const filtre = dashboardFilterSchema.parse({});
      const seen: Array<{ tenant: number; q: Prisma.Sql }> = [];
      let courant = 0;
      prisma.$queryRaw.mockImplementation(async (q: Prisma.Sql) => {
        await Promise.resolve();
        seen.push({ tenant: courant, q });
        return [];
      });
      await Promise.all([
        runAsTenant(TENANT_A, async () => {
          courant = TENANT_A;
          await service.hygiene(user, filtre);
        }),
        runAsTenant(TENANT_B, async () => {
          await service.hygiene(user, filtre);
        }),
      ]);
      const valeurs = seen.flatMap(({ q }) => valeursTenant(q));
      expect(new Set(valeurs)).toEqual(new Set([TENANT_A, TENANT_B]));
    });
  });

  describe('sans contexte tenant', () => {
    it.each([
      ['alertes', (): Promise<unknown> => service.alertes(user, dashboardFilterSchema.parse({}))],
      ['files', (): Promise<unknown> => service.files(user, dashboardFilterSchema.parse({}))],
      ['synthese', (): Promise<unknown> => service.synthese(user, dashboardFilterSchema.parse({}))],
      ['flux', (): Promise<unknown> => service.flux(user, dashboardFilterSchema.parse({}))],
      [
        'repartition',
        (): Promise<unknown> =>
          service.repartition(user, { ...dashboardFilterSchema.parse({}), dimension: 'statut' }),
      ],
      ['retards', (): Promise<unknown> => service.retards(user, dashboardFilterSchema.parse({}))],
      ['delais', (): Promise<unknown> => service.delais(user, dashboardFilterSchema.parse({}))],
      ['charge', (): Promise<unknown> => service.charge(user, dashboardFilterSchema.parse({}))],
      ['hygiene', (): Promise<unknown> => service.hygiene(user, dashboardFilterSchema.parse({}))],
    ])('%s lève TenantContextMissingError et n’émet aucune requête', async (_nom, appel) => {
      avecScope('all');
      await expect(appel()).rejects.toBeInstanceOf(TenantContextMissingError);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });
});
