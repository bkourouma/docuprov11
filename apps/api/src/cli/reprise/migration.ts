// Application de la migration multi-tenant. La fonction est INJECTABLE : par défaut `prisma migrate
// deploy` en processus fils (toutes les migrations en attente, dans l'ordre) ; les tests injectent
// l'exécution du SQL de la migration sur une base jetable.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';

export interface MigrationApplyContext {
  databaseUrl: string;
}

/** Applique la (les) migration(s) en attente ; lève en cas d'échec (la migration est tout ou rien). */
export type MigrationApplier = (context: MigrationApplyContext) => Promise<void>;

/** Défaut : `prisma migrate deploy` (CLI du paquet @archivage/db), avec la base désignée explicitement. */
export function prismaMigrateDeploy(): MigrationApplier {
  return (context) =>
    new Promise<void>((resolvePromise, reject) => {
      let dbDir: string;
      let prismaBin: string;
      try {
        dbDir = dirname(require.resolve('@archivage/db/package.json'));
        prismaBin = require.resolve('prisma/build/index.js', { paths: [dbDir] });
      } catch (error) {
        reject(new Error(`CLI Prisma introuvable (installer les dépendances du dépôt) : ${(error as Error).message}`));
        return;
      }
      const child = spawn(process.execPath, [prismaBin, 'migrate', 'deploy', '--schema', join(dbDir, 'prisma')], {
        cwd: dbDir,
        env: { ...process.env, DATABASE_URL: context.databaseUrl },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const tail: string[] = [];
      const keep = (chunk: Buffer): void => {
        tail.push(...chunk.toString('utf8').split(/\r?\n/).filter((line) => line.trim() !== ''));
        if (tail.length > 40) tail.splice(0, tail.length - 40);
      };
      child.stdout.on('data', keep);
      child.stderr.on('data', keep);
      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) resolvePromise();
        else reject(new Error(`prisma migrate deploy a échoué (code ${code}) :\n${tail.join('\n')}`));
      });
    });
}
