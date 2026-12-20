// Orchestration de la reprise (FR-045..052). Séquence en mode --confirm :
//   1. refus sans attestation de sauvegarde valide (rien n'est lu ni modifié) ;
//   2. instantané « avant » (décomptes, empreintes de contenu, comptes, références de fichiers) ;
//   3. plan à blanc des déplacements ; conflits (ou manquants sans --tolerate-missing-files) => refus ;
//   4. déplacement des fichiers avec journal ; migration (tout ou rien) ; réécriture des chemins des
//      scans en UNE transaction ; toute erreur AVANT la fin de la réécriture annule les déplacements ;
//   5. instantané « après », comparaison table par table, contrôles (ouverture, SHA-256, scellés,
//      comptes) et rapport.
// Les fichiers sont déplacés AVANT la migration : si la migration échoue (tout ou rien), l'annulation
// des déplacements rend l'installation exactement à son état d'avant. Ordre sans effet sur le résultat.
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { sha256File, tenantRootDir, undoRelocations } from '@archivage/storage';

import type { RepriseArgs } from './args';
import { evaluateBackupAttestation, type BackupAttestation } from './attestation';
import { FIRST_TENANT_ID, MULTI_TENANT_MIGRATION, type RepriseDb, type SealRow } from './catalog-sql';
import { checkOpenable, finalPathOf, InterruptedError, relocateAll, type FileStepResult } from './files';
import { RepriseJournal } from './journal';
import type { MigrationApplier } from './migration';
import {
  decideOutcome,
  redactDatabaseUrl,
  renderJson,
  renderMarkdown,
  reportBaseName,
  type Anomaly,
  type RepriseReport,
  type TableComparison,
} from './report';
import { planScanRewrite, type ScanRewritePlan } from './scan-paths';
import { checkSeals, readInstallationKeyPem, sealedFileIds } from './seals';
import { addedColumnsBetween, compareSnapshots, takeSnapshot, type TableSnapshot } from './snapshot';

export interface RepriseDeps {
  args: RepriseArgs;
  db: RepriseDb;
  applyMigration: MigrationApplier;
  now?: () => Date;
  log?: (message: string) => void;
  /** Vrai quand l'opérateur a demandé l'arrêt (signal) : les déplacements sont alors annulés. */
  shouldStop?: () => boolean;
}

const LOCKS_NOTE =
  'La migration ajoute des clés étrangères et des index non concurrents sur toutes les tables métier : verrous exclusifs ou partagés pendant toute sa durée (tout ou rien). API et worker doivent être arrêtés pendant la reprise.';

function emptyFiles(): RepriseReport['files'] {
  return {
    groups: [],
    referenced: 0,
    moved: 0,
    alreadyInPlace: 0,
    missing: 0,
    deduplicated: 0,
    conflicts: 0,
    bytes: 0,
    hashChecked: 0,
    hashDifferentFromDatabase: 0,
    openChecked: 0,
    openFailed: 0,
    orphanFlatFiles: 0,
    orphanFlatBytes: 0,
    legacyIncomingBatchesMoved: 0,
    legacyLeftovers: 0,
  };
}

function filesSummary(result: FileStepResult, referenced: number): RepriseReport['files'] {
  const dirMoved = result.directories.reduce((n, d) => n + d.report.moved, 0);
  const dirAlready = result.directories.reduce((n, d) => n + d.report.alreadyInPlace, 0);
  const dirDedup = result.directories.reduce((n, d) => n + d.report.deduplicated, 0);
  const dirConflicts = result.directories.reduce((n, d) => n + d.report.conflicts, 0);
  return {
    groups: result.groups,
    referenced,
    moved: result.flat.moved + dirMoved + result.incoming.files,
    alreadyInPlace: result.flat.alreadyInPlace + dirAlready,
    missing: result.flat.missing,
    deduplicated: result.flat.deduplicated + dirDedup,
    conflicts: result.flat.conflicts + dirConflicts,
    bytes: result.groups.reduce((n, g) => n + g.bytes, 0),
    hashChecked: result.hashChecked,
    hashDifferentFromDatabase: result.hashDifferentFromDatabase,
    openChecked: 0,
    openFailed: 0,
    orphanFlatFiles: result.orphanFlat.files,
    orphanFlatBytes: result.orphanFlat.bytes,
    legacyIncomingBatchesMoved: result.incoming.plannedOrMoved.length,
    legacyLeftovers: result.legacyLeftovers,
  };
}

function nothingToMove(result: FileStepResult, scans: ScanRewritePlan): boolean {
  return (
    result.flat.moved === 0 &&
    result.flat.deduplicated === 0 &&
    result.directories.every((d) => d.report.moved === 0 && d.report.deduplicated === 0) &&
    result.incoming.plannedOrMoved.length === 0 &&
    scans.updates.length === 0
  );
}

/** Exécute la reprise (ou son aperçu) et renvoie le rapport ; n'écrit aucun rapport (voir `writeReports`). */
export async function runReprise(deps: RepriseDeps): Promise<RepriseReport> {
  const { args, db } = deps;
  const now = deps.now ?? (() => new Date());
  const log = deps.log ?? (() => undefined);
  const startedAt = now();
  const phases: RepriseReport['phases'] = [];
  const anomalies: Anomaly[] = [];
  const notes: string[] = [];
  const confirm = args.mode === 'confirm';

  async function phase<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const t0 = Date.now();
    try {
      return await fn();
    } finally {
      phases.push({ name, durationMs: Date.now() - t0 });
    }
  }

  const backup: BackupAttestation = await evaluateBackupAttestation({ backupFile: args.backupFile, backupAt: args.backupAt }, startedAt);

  const base = (): Omit<RepriseReport, 'status' | 'exitCode' | 'finishedAt' | 'durationMs'> => ({
    schemaVersion: 1,
    mode: args.mode,
    nothingToDo: false,
    startedAt: startedAt.toISOString(),
    environment: {
      database: redactDatabaseUrl(args.databaseUrl),
      archivesRoot: args.archivesRoot,
      reportDir: args.reportDir,
      tenantId: FIRST_TENANT_ID,
      serverVersion: '',
    },
    backup,
    migration: { name: MULTI_TENANT_MIGRATION, appliedBefore: false, appliedAfter: false, executed: false, durationMs: null, locksNote: LOCKS_NOTE },
    phases,
    tables: [],
    files: emptyFiles(),
    scans: { rows: 0, rewritten: 0, alreadyNew: 0, withoutPath: 0, outsideLegacyDir: 0 },
    seals: { total: 0, signatureChecked: false, signatureValid: 0, contentValidBefore: 0, contentValidAfter: 0, notVerifiable: 0 },
    accounts: {
      membershipsBefore: 0,
      accountsAfter: null,
      accountsCreated: null,
      identityPreserved: null,
      identityMismatch: null,
      emailShapedUsernames: 0,
      emailShapedUserIds: [],
      caseCollisionGroups: 0,
      caseCollisionUsers: 0,
      loginCollisions: null,
      withoutEmail: 0,
      withoutPassword: 0,
      operators: null,
      verifiedEmails: null,
    },
    anomalies,
    notes,
  });

  const finish = (
    report: Omit<RepriseReport, 'status' | 'exitCode' | 'finishedAt' | 'durationMs'>,
    flags: { refused?: boolean; rolledBack?: boolean; mismatches?: number },
  ): RepriseReport => {
    const finishedAt = now();
    const outcome = decideOutcome({
      mode: report.mode,
      refused: flags.refused === true,
      rolledBack: flags.rolledBack === true,
      anomalies: report.anomalies,
      tableMismatches: flags.mismatches ?? 0,
      nothingToDo: report.nothingToDo,
    });
    return { ...report, ...outcome, finishedAt: finishedAt.toISOString(), durationMs: finishedAt.getTime() - startedAt.getTime() };
  };

  // 1) Refus sans attestation valide (avant toute lecture ou écriture).
  if (confirm && backup.status !== 'ok') {
    anomalies.push({ severity: 'error', code: 'backup-attestation', message: `Reprise refusée : ${backup.detail}` });
    return finish(base(), { refused: true });
  }
  if (!confirm) {
    if (backup.status === 'ok') notes.push(`Attestation de sauvegarde : valide (${backup.detail}).`);
    else notes.push(`Attestation de sauvegarde : ${backup.status} — ${backup.detail} (exigée en --confirm).`);
  }
  if (!existsSync(args.archivesRoot) || !statSync(args.archivesRoot).isDirectory()) {
    anomalies.push({ severity: 'error', code: 'archives-root', message: 'La racine des archives indiquée n\'est pas un dossier existant.' });
    return finish(base(), { refused: true });
  }

  const report = base();

  // 2) État avant.
  const ping = await db.ping();
  report.environment.serverVersion = ping.version.split(' ').slice(0, 2).join(' ');
  const migrationBefore = await phase('état avant (décomptes, empreintes)', () => db.migrationState());
  const appliedBefore = migrationBefore.recordedByPrisma === true || migrationBefore.structurePresent;
  report.migration.appliedBefore = appliedBefore;
  const fresh = !appliedBefore;
  if (!fresh) notes.push('La migration est déjà appliquée : contrôle de cohérence et déplacements restants uniquement ; les décomptes « avant » sont ceux du premier tenant à l\'instant de l\'exécution.');

  const before = await phase('instantané avant', () => takeSnapshot(db, { contentChecksum: args.contentChecksum && fresh }));
  const accountsBefore = await db.accountFacts();
  const refs = before.has('document_file') ? await db.listFileRefs() : [];
  const scannedBefore = before.has('mail_scanned_document') ? await db.listScannedDocuments() : [];
  const seals = before.has('document_seal') ? await db.listSeals() : [];
  const sealedIds = sealedFileIds(seals);

  report.accounts = {
    ...report.accounts,
    membershipsBefore: accountsBefore.memberships,
    emailShapedUsernames: accountsBefore.emailShapedUsernames,
    emailShapedUserIds: accountsBefore.emailShapedUserIds,
    caseCollisionGroups: accountsBefore.caseCollisionGroups,
    caseCollisionUsers: accountsBefore.caseCollisionUsers,
    withoutEmail: accountsBefore.withoutEmail,
    withoutPassword: accountsBefore.withoutPassword,
  };
  if (accountsBefore.emailShapedUsernames > 0) {
    anomalies.push({ severity: 'info', code: 'email-shaped-usernames', message: `${accountsBefore.emailShapedUsernames} identifiant(s) ont la forme d'une adresse e-mail (conservés tels quels ; collisions à surveiller).` });
  }
  if (accountsBefore.caseCollisionGroups > 0) {
    anomalies.push({ severity: 'info', code: 'login-case-collisions', message: `${accountsBefore.caseCollisionGroups} groupe(s) d'identifiants ne diffèrent que par la casse (${accountsBefore.caseCollisionUsers} utilisateurs).` });
  }
  if (accountsBefore.withoutEmail > 0) {
    anomalies.push({ severity: 'info', code: 'users-without-email', message: `${accountsBefore.withoutEmail} utilisateur(s) sans adresse e-mail (aucune adresse prouvée n'est créée par la reprise).` });
  }

  const journalFile = confirm ? join(args.reportDir, `${reportBaseName(startedAt)}-journal.jsonl`) : null;
  const journal = new RepriseJournal(journalFile);
  const fileOptions = {
    archivesRoot: args.archivesRoot,
    tenantId: FIRST_TENANT_ID,
    refs,
    journal,
    alwaysVerify: sealedIds,
    verifySample: args.verifySample,
    shouldStop: deps.shouldStop,
  };

  // 3) Plan à blanc.
  const plan = await phase('plan des déplacements (essai à blanc)', () => relocateAll({ ...fileOptions, dryRun: true }));
  const scanPlan = planScanRewrite(scannedBefore, args.archivesRoot, FIRST_TENANT_ID);
  const nothingToDo = appliedBefore && nothingToMove(plan, scanPlan);
  report.nothingToDo = nothingToDo;
  const planAnomalies = plan.anomalies;

  if (!confirm) {
    anomalies.push(...planAnomalies);
    report.files = filesSummary(plan, refs.length);
    report.scans = { rows: scannedBefore.length, rewritten: scanPlan.updates.length, alreadyNew: scanPlan.alreadyNew, withoutPath: scanPlan.withoutPath, outsideLegacyDir: scanPlan.outsideLegacyDir };
    report.seals = await sealsReport(seals, plan, undefined, args.archivesRoot);
    report.tables = [...before.values()].map((t) => beforeOnlyRow(t, fresh));
    notes.push(fresh ? 'Aperçu : la migration serait appliquée, puis les fichiers déplacés (aucune modification faite).' : 'Aperçu : migration déjà appliquée ; aucune modification faite.');
    return finish(report, {});
  }

  // Préconditions de --confirm.
  const blocking = planAnomalies.filter((a) => a.code === 'file-conflict' || a.code === 'incoming-leftover');
  const missingCount = plan.flat.missing;
  if (blocking.length > 0 || (missingCount > 0 && !args.tolerateMissingFiles)) {
    anomalies.push(...planAnomalies);
    if (missingCount > 0 && !args.tolerateMissingFiles) {
      anomalies.push({ severity: 'error', code: 'files-missing-blocking', message: `${missingCount} fichier(s) référencé(s) introuvable(s) : reprise refusée (relancer avec --tolerate-missing-files pour les signaler sans bloquer).` });
    }
    report.files = filesSummary(plan, refs.length);
    return finish(report, { refused: true });
  }

  // 4) Exécution.
  let rollbackInfo: RepriseReport['rollback'];
  let committed = false;
  let applied: FileStepResult | undefined;
  let scanRewritten = 0;
  try {
    journal.start({ startedAt: startedAt.toISOString(), archivesRoot: args.archivesRoot, tenantId: FIRST_TENANT_ID });
    applied = await phase('déplacement des fichiers', () => relocateAll({ ...fileOptions, dryRun: false }));
    log(`fichiers : ${applied.flat.moved} déplacés, ${applied.flat.alreadyInPlace} déjà en place`);

    if (fresh) {
      const t0 = Date.now();
      await phase('migration multi-tenant', () => deps.applyMigration({ databaseUrl: args.databaseUrl }));
      report.migration.executed = true;
      report.migration.durationMs = Date.now() - t0;
      log(`migration appliquée en ${report.migration.durationMs} ms`);
    }
    const after = await db.migrationState();
    report.migration.appliedAfter = after.structurePresent;
    if (!after.structurePresent) throw new Error('La migration ne laisse pas la structure attendue (table tenant, colonnes app_user).');

    if (deps.shouldStop?.()) throw new InterruptedError();
    const scanRows = await db.listScannedDocuments();
    const scanPlanNow = planScanRewrite(scanRows, args.archivesRoot, FIRST_TENANT_ID);
    scanRewritten = await phase('réécriture des chemins des scans (une transaction)', () => db.rewriteScanPaths(scanPlanNow.updates));
    committed = true;
    journal.close('done');
  } catch (error) {
    // Avant la fin de la réécriture : annuler les déplacements. La migration, tout ou rien, n'a laissé aucune demi-mesure.
    const undo = await undoRelocations(journal.entries);
    journal.close('rolled-back');
    rollbackInfo = { performed: true, restored: undo.restored, failed: undo.failed.length };
    anomalies.push({ severity: 'error', code: 'reprise-failed', message: `Échec de la reprise : ${error instanceof Error ? error.message : String(error)}` });
    for (const failure of undo.failed) {
      anomalies.push({ severity: 'error', code: 'rollback-incomplete', message: `Annulation impossible pour ${failure.entry.to} : ${failure.reason}` });
    }
    report.migration.appliedAfter = (await db.migrationState().catch(() => ({ structurePresent: false }))).structurePresent;
    if (report.migration.appliedAfter) {
      notes.push('La base est restée migrée (la migration est tout ou rien et rejouable) ; les fichiers sont revenus à leur emplacement d\'origine. Relancer la reprise ou restaurer la sauvegarde attestée.');
    }
    report.files = applied ? filesSummary(applied, refs.length) : emptyFiles();
    report.rollback = rollbackInfo;
    report.journal = { file: journalFile ?? '', entries: journal.entries.length };
    return finish(report, { rolledBack: true });
  }

  // 5) Vérifications (après validation : un écart est signalé, jamais « corrigé » en silence).
  const tenantRoot = tenantRootDir(args.archivesRoot, FIRST_TENANT_ID);
  try {
    const afterSnapshot = await phase('instantané après', async () => {
      const cols = addedColumnsBetween(before, new Map([...(await db.listTables()).map((t) => [t.name, t] as const)]));
      return takeSnapshot(db, { contentChecksum: args.contentChecksum && fresh, addedColumns: cols });
    });
    const comparison = compareSnapshots(before, afterSnapshot, { fresh, tenantId: FIRST_TENANT_ID });
    report.tables = comparison.tables;
    anomalies.push(...applied.anomalies, ...comparison.anomalies);

    const accountsAfter = await db.accountFacts();
    const accountsBeforeCount = before.get('account')?.total ?? 0;
    report.accounts.accountsAfter = accountsAfter.accounts ?? null;
    report.accounts.accountsCreated = accountsAfter.accounts === undefined ? null : accountsAfter.accounts - accountsBeforeCount;
    report.accounts.identityPreserved = accountsAfter.identityPreserved ?? null;
    report.accounts.identityMismatch = accountsAfter.identityMismatchUserIds?.length ?? null;
    report.accounts.loginCollisions = accountsAfter.duplicateLogins ?? null;
    report.accounts.operators = accountsAfter.operators ?? null;
    report.accounts.verifiedEmails = accountsAfter.accountsWithVerifiedEmail ?? null;
    if ((accountsAfter.identityMismatchUserIds?.length ?? 0) > 0 || (accountsAfter.membershipsWithoutAccount ?? 0) > 0) {
      anomalies.push({ severity: 'error', code: 'identity-not-preserved', message: `Identifiant, mot de passe, noms ou langue non repris à l'identique pour ${accountsAfter.identityMismatchUserIds?.length ?? 0} utilisateur(s) (identifiants : ${(accountsAfter.identityMismatchUserIds ?? []).slice(0, 20).join(', ')}).` });
    }
    if ((accountsAfter.duplicateLogins ?? 0) > 0) {
      anomalies.push({ severity: 'error', code: 'login-collision', message: `${accountsAfter.duplicateLogins} identifiant(s) de connexion en double sur la plateforme.` });
    }
    if ((accountsAfter.accountsWithVerifiedEmail ?? 0) > 0 && fresh) {
      anomalies.push({ severity: 'error', code: 'verified-email-created', message: 'Des adresses prouvées existent après la reprise (aucune ne devait être créée).' });
    }
    if ((accountsAfter.operators ?? 0) === 0) {
      anomalies.push({ severity: 'info', code: 'no-operator-account', message: 'Aucun compte exploitant (FR-051) : le créer avec `pnpm --filter @archivage/api create-operator --confirm --login <identifiant> --password-env <VARIABLE>` (mot de passe lu dans la variable d\'environnement), sans lancer le seed complet.' });
    }

    // Fichiers : ouverture et empreintes (scellés compris).
    const openPaths: string[] = [];
    for (const detail of applied.flat.details) {
      if (detail.outcome !== 'missing' && detail.outcome !== 'conflict') openPaths.push(finalPathOf(args.archivesRoot, FIRST_TENANT_ID, detail));
    }
    for (const { name, report: dir } of applied.directories) {
      for (const detail of dir.details) {
        if (detail.outcome === 'moved' || detail.outcome === 'deduplicated') openPaths.push(join(tenantRoot, name, ...detail.relativePath.split('/')));
      }
    }
    const opened = await phase('contrôles d\'ouverture', () => checkOpenable(openPaths));
    for (const failure of opened.failed) {
      anomalies.push({ severity: 'error', code: 'file-not-openable', message: `Fichier illisible après déplacement : ${failure}` });
    }
    report.files = { ...filesSummary(applied, refs.length), openChecked: opened.checked, openFailed: opened.failed.length };

    const sealResult = await phase('contrôle des scellés', () => sealsReport(seals, applied as FileStepResult, tenantRoot, args.archivesRoot));
    report.seals = sealResult;
    if (sealResult.contentValidAfter < sealResult.contentValidBefore) {
      anomalies.push({ severity: 'error', code: 'seal-regression', message: `${sealResult.contentValidBefore - sealResult.contentValidAfter} scellé(s) conformes avant la reprise ne le sont plus.` });
    }

    // Scans : chemins réécrits et fichiers présents.
    const scanRowsAfter = await db.listScannedDocuments();
    const afterPlan = planScanRewrite(scanRowsAfter, args.archivesRoot, FIRST_TENANT_ID);
    report.scans = { rows: scanRowsAfter.length, rewritten: scanRewritten, alreadyNew: afterPlan.alreadyNew, withoutPath: afterPlan.withoutPath, outsideLegacyDir: afterPlan.outsideLegacyDir };
    if (afterPlan.updates.length > 0) {
      anomalies.push({ severity: 'error', code: 'scan-path-not-rewritten', message: `${afterPlan.updates.length} chemin(s) de document scanné pointent encore vers l'ancien dossier.` });
    }
    for (const row of scanRowsAfter) {
      if (row.filePath && !existsSync(row.filePath) && afterPlan.alreadyNew > 0) {
        anomalies.push({ severity: 'warning', code: 'scan-file-missing', message: `Document scanné ${row.id} : fichier introuvable à ${row.filePath}.` });
      }
    }
    if (applied.flat.missing > 0) {
      notes.push('Des fichiers référencés sont introuvables : anomalies signalées, code de sortie non nul (--tolerate-missing-files).');
    }
    report.migration.appliedAfter = true;
    if (committed) notes.push('La base reste migrée même en cas d\'écart constaté ici : ne pas rejouer à l\'aveugle, examiner le rapport ; retour arrière = restauration de la sauvegarde attestée.');
    report.journal = { file: journalFile ?? '', entries: journal.entries.length };
    return finish(report, { mismatches: comparison.mismatches });
  } catch (error) {
    anomalies.push({ severity: 'error', code: 'verification-failed', message: `Vérification impossible : ${error instanceof Error ? error.message : String(error)}` });
    report.journal = { file: journalFile ?? '', entries: journal.entries.length };
    return finish(report, { mismatches: 1 });
  }
}

function beforeOnlyRow(table: TableSnapshot, fresh: boolean): TableComparison {
  const count = fresh ? table.total : table.tenant1 ?? table.total;
  return { table: table.name, before: count, expected: count, after: null, otherTenants: null, verdict: 'non-comparee', contentIdentical: null };
}

/**
 * Contrôle des scellés d'après les empreintes mesurées pendant le déplacement ; recalcule celles qui
 * manquent (fichier déjà en place, contrôle par échantillon). `tenantRoot` indéfini : essai à blanc
 * (les fichiers sont encore à l'ancien emplacement, l'état « après » est alors celui d'« avant »).
 */
async function sealsReport(
  seals: readonly SealRow[],
  files: FileStepResult,
  tenantRoot: string | undefined,
  archivesRoot: string,
): Promise<RepriseReport['seals']> {
  const before = new Map(files.hashes.before);
  const after = new Map(files.hashes.after);
  const detailsById = new Map(files.flat.details.map((d) => [d.fileId, d] as const));
  for (const id of sealedFileIds(seals)) {
    const detail = detailsById.get(id);
    if (!detail || detail.outcome === 'missing' || detail.outcome === 'conflict') continue;
    if (before.has(id) && (tenantRoot === undefined || after.has(id))) continue;
    const legacy = join(archivesRoot, `${id}${detail.extension.startsWith('.') || detail.extension === '' ? detail.extension : `.${detail.extension}`}`);
    const target = finalPathOf(archivesRoot, FIRST_TENANT_ID, detail);
    const where = tenantRoot !== undefined ? target : existsSync(legacy) ? legacy : target;
    if (!existsSync(where)) continue;
    const hash = await sha256File(where);
    if (!before.has(id)) before.set(id, hash);
    if (!after.has(id)) after.set(id, hash);
  }
  if (tenantRoot === undefined) for (const [id, hash] of before) after.set(id, hash);
  const result = checkSeals(seals, { before, after }, readInstallationKeyPem(archivesRoot));
  return {
    total: result.total,
    signatureChecked: result.signatureChecked,
    signatureValid: result.signatureValid,
    contentValidBefore: result.contentValidBefore,
    contentValidAfter: result.contentValidAfter,
    notVerifiable: result.notVerifiable,
  };
}

/** Écrit `<report-dir>/reprise-AAAAMMJJ-HHMMSS.{json,md}` ; renvoie les chemins. */
export function writeReports(report: RepriseReport, reportDir: string): { json: string; md: string } {
  mkdirSync(reportDir, { recursive: true });
  const base = join(reportDir, reportBaseName(new Date(report.startedAt)));
  writeFileSync(`${base}.json`, renderJson(report), 'utf8');
  writeFileSync(`${base}.md`, renderMarkdown(report), 'utf8');
  return { json: `${base}.json`, md: `${base}.md` };
}
