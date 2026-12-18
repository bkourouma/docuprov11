// Point d'entrée de l'outil de reprise : `pnpm --filter @archivage/api reprise -- <options>`.
// Ne démarre ni l'API ni le worker. Voir specs/003-socle-multi-tenant/runbook-reprise.md.
import { createPrismaRepriseDb } from './catalog-sql';
import { parseArgs, UsageError, USAGE } from './args';
import { readJournal } from './journal';
import { prismaMigrateDeploy } from './migration';
import { EXIT } from './report';
import { runReprise, writeReports } from './run';
import { undoRelocations } from '@archivage/storage';

async function main(): Promise<number> {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`${error.message}\n\n${USAGE}`);
      return EXIT.REFUSED;
    }
    throw error;
  }
  if (args.help) {
    process.stdout.write(USAGE);
    return EXIT.OK;
  }

  if (args.undoJournal) {
    const undo = await undoRelocations(readJournal(args.undoJournal));
    process.stdout.write(`Annulation : ${undo.restored} élément(s) remis en place, ${undo.failed.length} échec(s).\n`);
    for (const failure of undo.failed) process.stderr.write(`  ${failure.entry.to} : ${failure.reason}\n`);
    return undo.failed.length === 0 ? EXIT.OK : EXIT.FAILURE;
  }

  let stopRequested = false;
  const onSignal = (): void => {
    stopRequested = true;
    process.stderr.write('Arrêt demandé : les déplacements en cours seront annulés.\n');
  };
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  const db = createPrismaRepriseDb({ databaseUrl: args.databaseUrl });
  try {
    const report = await runReprise({
      args,
      db,
      applyMigration: prismaMigrateDeploy(),
      log: (message) => process.stdout.write(`${message}\n`),
      shouldStop: () => stopRequested,
    });
    const files = writeReports(report, args.reportDir);
    process.stdout.write(`Reprise (${report.mode}) : ${report.status} — code de sortie ${report.exitCode}\n`);
    for (const anomaly of report.anomalies.filter((a) => a.severity !== 'info')) {
      process.stdout.write(`  [${anomaly.severity}] ${anomaly.message.slice(0, 600)}\n`);
    }
    process.stdout.write(`Rapport : ${files.md}\n          ${files.json}\n`);
    return report.exitCode;
  } finally {
    await db.close();
  }
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    process.stderr.write(`Erreur inattendue : ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(EXIT.FAILURE);
  },
);
