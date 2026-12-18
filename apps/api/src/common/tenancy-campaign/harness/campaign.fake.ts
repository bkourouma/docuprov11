// Squelette d'un fichier de spec de la campagne : porte d'entrée (base jetable), application Nest,
// amorçage des deux tenants, scénarios comptés, rapport chiffré, nettoyage.
//
//   describeCampaign({ module: 'documents', title: 'Documents', modules: [DocumentsModule] }, (c) => {
//     c.scenario('lecture', 'détail', async (s) => {
//       await s.bothWays(async ({ self, other }) => { ... });
//     });
//   });
import { runAsTenant } from '@archivage/db';
import { basename } from 'node:path';
import type { INestApplication, Type } from '@nestjs/common';
import { createCampaignApp, type CampaignApp, type CampaignAppOptions, type CampaignRequest } from './app.fake';
import { expectNoLeak, type ForbiddenSet } from './assertions.fake';
import {
  recorder,
  type CampaignDirection,
  type CampaignLevel,
  type CampaignOperation,
} from './report.fake';
import {
  destroyWorld,
  makeArchivesDir,
  removeArchivesDir,
  seedWorld,
  type CampaignWorld,
  type SeedUser,
  type SeedUserKey,
  type TenantWorld,
} from './world.fake';

/** Un passage « `self` vise les éléments de `other` ». */
export interface Side {
  self: TenantWorld;
  other: TenantWorld;
  dir: Exclude<CampaignDirection, 'unique'>;
}

/** Outils d'un scénario. */
export class Scenario {
  constructor(
    readonly world: CampaignWorld,
    readonly capp: CampaignApp,
  ) {}

  get app(): INestApplication {
    return this.capp.app;
  }

  get http(): CampaignRequest {
    return this.capp.http;
  }

  /** Service ou contrôleur réel de l'application. */
  get<T>(token: Type<T> | string | symbol): T {
    return this.capp.get(token);
  }

  /** Jeton de session de tenant (JWT signé comme à la connexion). */
  token(tenant: TenantWorld, user: SeedUserKey | SeedUser = 'admin'): string {
    return this.capp.tokenFor(tenant, typeof user === 'string' ? tenant.users[user] : user);
  }

  /** Exécute `fn` dans le contexte du tenant, comme le fait `TenantContextMiddleware` pour une requête. */
  asTenant<T>(tenant: TenantWorld, fn: () => Promise<T> | T, user: SeedUserKey | SeedUser = 'admin'): Promise<T> {
    const u = typeof user === 'string' ? tenant.users[user] : user;
    return Promise.resolve(
      runAsTenant({ tenantId: tenant.tenantId, userId: u.userId, accountId: u.accountId, isOperator: false }, fn),
    );
  }

  /** Joue le scénario dans les deux sens : A vise B, puis B vise A (un enregistrement par sens). */
  async bothWays(fn: (side: Side) => Promise<void>): Promise<void> {
    const { A, B } = this.world;
    const passes: Side[] = [
      { self: A, other: B, dir: 'A->B' },
      { self: B, other: A, dir: 'B->A' },
    ];
    for (const side of passes) {
      recorder.switchDirection(side.dir);
      await fn(side);
    }
  }

  /** La valeur ne contient aucun identifiant ni marqueur de `other`. */
  noLeak(result: unknown, other: TenantWorld | ForbiddenSet, where?: string): void {
    expectNoLeak(result, 'forbidden' in other ? other.forbidden : other, where);
  }

  /** Compte `n` vérifications faites avec `expect` directement. */
  check(n = 1): void {
    recorder.check(n);
  }
}

export interface CampaignSuiteOptions extends Omit<CampaignAppOptions, 'databaseUrl' | 'archivesPath'> {
  /** Nom du dossier de `apps/api/src/modules` couvert par ce fichier (ou nom de module logique). */
  module: string;
  title: string;
}

export interface CampaignSuite {
  /** Enregistre un scénario compté (un `it`). `level` : `service` (par défaut) ou `http`. */
  scenario(
    operation: CampaignOperation,
    name: string,
    fn: (s: Scenario) => Promise<void>,
    level?: CampaignLevel,
  ): void;
}

const SCENARIO_TIMEOUT_MS = 120_000;
const SETUP_TIMEOUT_MS = 300_000;

/**
 * Déclare une suite de la campagne. Sans MT_TEST_DATABASE_URL, la suite est ignorée avec un titre
 * explicite ; refuse une base identique à DATABASE_URL.
 */
export function describeCampaign(options: CampaignSuiteOptions, define: (suite: CampaignSuite) => void): void {
  const url = process.env.MT_TEST_DATABASE_URL;
  const suite = url ? describe : describe.skip;
  const title = url
    ? `Campagne d'étanchéité — ${options.title}`
    : `Campagne d'étanchéité — ${options.title} (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)`;

  suite(title, () => {
    let world: CampaignWorld | undefined;
    let capp: CampaignApp | undefined;
    let archivesPath: string | undefined;

    beforeAll(async () => {
      if (!url) return;
      if (url === process.env.DATABASE_URL) {
        throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
      }
      archivesPath = makeArchivesDir();
      const { module: _module, title: _title, ...appOptions } = options;
      void _module;
      void _title;
      capp = await createCampaignApp({ ...appOptions, databaseUrl: url, archivesPath });
      world = await seedWorld(capp.prisma, archivesPath);
    }, SETUP_TIMEOUT_MS);

    afterAll(async () => {
      try {
        if (capp) await destroyWorld(capp.prisma, world);
      } finally {
        if (capp) await capp.close();
        if (archivesPath) removeArchivesDir(archivesPath);
        if (url && recorder.records.length > 0) {
          const file = basename(expect.getState().testPath ?? options.module).replace(/\.ts$/, '');
          const merged = recorder.flush(file);
          const mine = recorder.totals();
          process.stdout.write(
            `\n[campagne d'étanchéité] ${file} : ${mine.scenarios} scénarios, ${mine.checks} vérifications, ${mine.leaks} fuite(s)` +
              ` | total du dossier ${merged.reportDir} : ${merged.totals.scenarios} scénarios, ${merged.totals.checks} vérifications, ${merged.totals.leaks} fuite(s)\n`,
          );
        }
      }
    }, SETUP_TIMEOUT_MS);

    const api: CampaignSuite = {
      scenario(operation, name, fn, level = 'service') {
        it(
          `${options.module} · ${operation} · ${name}`,
          async () => {
            if (!world || !capp) throw new Error('Campagne non initialisée.');
            recorder.begin({ module: options.module, operation, level, direction: 'unique', name });
            try {
              await fn(new Scenario(world, capp));
            } finally {
              recorder.end();
            }
          },
          SCENARIO_TIMEOUT_MS,
        );
      },
    };
    define(api);
  });
}
