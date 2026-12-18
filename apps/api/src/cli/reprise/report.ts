// Rapport de reprise (FR-046) : structure, code de sortie et rendus JSON / Markdown.
import type { BackupAttestation } from './attestation';

export const EXIT = {
  OK: 0,
  /** Échec, annulation ou écart constaté (ligne perdue, comptage différent, fichier altéré). */
  FAILURE: 1,
  /** Refus de démarrer (arguments, attestation, préconditions) : rien n'a été modifié. */
  REFUSED: 2,
  /** Terminé, mais des anomalies subsistent (fichiers manquants tolérés, conflits relevés en essai à blanc). */
  ANOMALIES: 3,
} as const;

export type ReportStatus = 'ok' | 'rien-a-faire' | 'apercu' | 'anomalies' | 'ecart' | 'echec-annule' | 'refuse';

export type Severity = 'error' | 'warning' | 'info';

export interface Anomaly {
  severity: Severity;
  code: string;
  message: string;
}

export type TableVerdict = 'identique' | 'ecart-attendu' | 'ecart' | 'nouvelle-table' | 'absente-apres' | 'non-comparee';

export interface TableComparison {
  table: string;
  /** Lignes avant la reprise (null : table inexistante avant). */
  before: number | null;
  /** Lignes attendues après, dans le premier tenant (ou au total pour une table sans tenant). */
  expected: number | null;
  /** Lignes constatées après (null : pas encore mesuré, essai à blanc). */
  after: number | null;
  /** Lignes d'autres tenants (doit être 0 juste après la reprise). */
  otherTenants: number | null;
  verdict: TableVerdict;
  /** Empreinte de contenu avant et après identiques (null : non comparée). */
  contentIdentical: boolean | null;
  note?: string;
}

export interface FileGroupReport {
  name: string;
  moved: number;
  alreadyInPlace: number;
  missing: number;
  deduplicated: number;
  conflicts: number;
  bytes: number;
}

export interface RepriseReport {
  schemaVersion: 1;
  mode: 'dry-run' | 'confirm' | 'annulation';
  status: ReportStatus;
  exitCode: number;
  nothingToDo: boolean;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  environment: { database: string; archivesRoot: string; reportDir: string; tenantId: number; serverVersion: string };
  backup: BackupAttestation;
  migration: {
    name: string;
    appliedBefore: boolean;
    appliedAfter: boolean;
    executed: boolean;
    durationMs: number | null;
    locksNote: string;
  };
  phases: Array<{ name: string; durationMs: number }>;
  tables: TableComparison[];
  files: {
    groups: FileGroupReport[];
    referenced: number;
    moved: number;
    alreadyInPlace: number;
    missing: number;
    deduplicated: number;
    conflicts: number;
    bytes: number;
    hashChecked: number;
    hashDifferentFromDatabase: number;
    openChecked: number;
    openFailed: number;
    orphanFlatFiles: number;
    orphanFlatBytes: number;
    legacyIncomingBatchesMoved: number;
    legacyLeftovers: number;
  };
  scans: { rows: number; rewritten: number; alreadyNew: number; withoutPath: number; outsideLegacyDir: number };
  seals: {
    total: number;
    signatureChecked: boolean;
    signatureValid: number;
    contentValidBefore: number;
    contentValidAfter: number;
    notVerifiable: number;
  };
  accounts: {
    membershipsBefore: number;
    accountsAfter: number | null;
    accountsCreated: number | null;
    identityPreserved: number | null;
    identityMismatch: number | null;
    emailShapedUsernames: number;
    emailShapedUserIds: number[];
    caseCollisionGroups: number;
    caseCollisionUsers: number;
    loginCollisions: number | null;
    withoutEmail: number;
    withoutPassword: number;
    operators: number | null;
    verifiedEmails: number | null;
  };
  journal?: { file: string; entries: number };
  rollback?: { performed: boolean; restored: number; failed: number };
  anomalies: Anomaly[];
  notes: string[];
}

/** Statut et code de sortie d'un rapport, d'après ses anomalies et son mode. */
export function decideOutcome(input: {
  mode: RepriseReport['mode'];
  refused: boolean;
  rolledBack: boolean;
  anomalies: readonly Anomaly[];
  tableMismatches: number;
  nothingToDo: boolean;
}): { status: ReportStatus; exitCode: number } {
  if (input.refused) return { status: 'refuse', exitCode: EXIT.REFUSED };
  if (input.rolledBack) return { status: 'echec-annule', exitCode: EXIT.FAILURE };
  const errors = input.anomalies.filter((a) => a.severity === 'error').length;
  if (input.tableMismatches > 0 || errors > 0) {
    return { status: 'ecart', exitCode: input.mode === 'dry-run' ? EXIT.ANOMALIES : EXIT.FAILURE };
  }
  const warnings = input.anomalies.filter((a) => a.severity === 'warning').length;
  if (warnings > 0) return { status: 'anomalies', exitCode: EXIT.ANOMALIES };
  if (input.mode === 'dry-run') return { status: 'apercu', exitCode: EXIT.OK };
  return { status: input.nothingToDo ? 'rien-a-faire' : 'ok', exitCode: EXIT.OK };
}

/** Nom des fichiers de rapport : `reprise-AAAAMMJJ-HHMMSS` (UTC). */
export function reportBaseName(at: Date): string {
  const p = (n: number, w = 2): string => String(n).padStart(w, '0');
  return `reprise-${p(at.getUTCFullYear(), 4)}${p(at.getUTCMonth() + 1)}${p(at.getUTCDate())}-${p(at.getUTCHours())}${p(at.getUTCMinutes())}${p(at.getUTCSeconds())}`;
}

/** Masque le mot de passe d'une URL de connexion (pour le rapport). */
export function redactDatabaseUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.password) u.password = '***';
    u.search = '';
    return u.toString();
  } catch {
    return '(URL illisible)';
  }
}

function fmtBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  const units = ['Ko', 'Mo', 'Go', 'To'];
  let value = bytes;
  let unit = -1;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[unit]} (${bytes} o)`;
}

function fmtMs(ms: number | null): string {
  if (ms === null) return 'n/a';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

function cell(value: number | null | string | boolean): string {
  if (value === null) return '-';
  if (typeof value === 'boolean') return value ? 'oui' : 'non';
  return String(value);
}

const STATUS_LABEL: Record<ReportStatus, string> = {
  ok: 'Reprise réussie',
  'rien-a-faire': 'Rien à faire (déjà reprise)',
  apercu: 'Aperçu (essai à blanc) : rien n\'a été modifié',
  anomalies: 'Terminée avec anomalies',
  ecart: 'ÉCART CONSTATÉ',
  'echec-annule': 'Échec : déplacements annulés',
  refuse: 'Refus de démarrer : rien n\'a été modifié',
};

/** Rendu Markdown du rapport. */
export function renderMarkdown(r: RepriseReport): string {
  const out: string[] = [];
  out.push(`# Rapport de reprise — ${STATUS_LABEL[r.status]}`);
  out.push('');
  out.push(`- Mode : ${r.mode} ; code de sortie : ${r.exitCode}`);
  out.push(`- Début : ${r.startedAt} ; fin : ${r.finishedAt} ; durée : ${fmtMs(r.durationMs)}`);
  out.push(`- Base : ${r.environment.database} (${r.environment.serverVersion})`);
  out.push(`- Racine des archives : ${r.environment.archivesRoot} ; premier tenant : ${r.environment.tenantId}`);
  out.push(`- Sauvegarde attestée : ${r.backup.status}${r.backup.at ? ` (${r.backup.at}, ${r.backup.ageHours} h)` : ''} — ${r.backup.detail}`);
  out.push('');
  out.push('## Migration');
  out.push(`- ${r.migration.name} : appliquée avant = ${cell(r.migration.appliedBefore)} ; exécutée par la reprise = ${cell(r.migration.executed)} ; appliquée après = ${cell(r.migration.appliedAfter)}`);
  out.push(`- Durée de la migration (= durée des verrous, tout ou rien) : ${fmtMs(r.migration.durationMs)}`);
  out.push(`- ${r.migration.locksNote}`);
  out.push('');
  out.push('## Phases');
  for (const phase of r.phases) out.push(`- ${phase.name} : ${fmtMs(phase.durationMs)}`);
  out.push('');
  out.push('## Décomptes par table');
  out.push('');
  out.push('| Table | Avant | Attendu | Après | Autres tenants | Contenu identique | Verdict |');
  out.push('|---|---:|---:|---:|---:|:-:|---|');
  for (const t of r.tables) {
    out.push(`| ${t.table} | ${cell(t.before)} | ${cell(t.expected)} | ${cell(t.after)} | ${cell(t.otherTenants)} | ${cell(t.contentIdentical)} | ${t.verdict}${t.note ? ` — ${t.note}` : ''} |`);
  }
  out.push('');
  out.push('## Fichiers');
  const f = r.files;
  out.push(`- Fichiers référencés en base : ${f.referenced} ; volume : ${fmtBytes(f.bytes)}`);
  out.push(`- Déplacés : ${f.moved} ; déjà en place : ${f.alreadyInPlace} ; dédoublonnés : ${f.deduplicated} ; manquants : ${f.missing} ; conflits : ${f.conflicts}`);
  out.push(`- Contrôles SHA-256 avant/après : ${f.hashChecked} ; différents de l'empreinte enregistrée en base : ${f.hashDifferentFromDatabase}`);
  out.push(`- Contrôles d'ouverture : ${f.openChecked} ; échecs : ${f.openFailed}`);
  out.push(`- Fichiers à plat non référencés (laissés en place) : ${f.orphanFlatFiles} (${fmtBytes(f.orphanFlatBytes)}) ; lots d'acquisition déplacés : ${f.legacyIncomingBatchesMoved} ; restes à l'ancien emplacement : ${f.legacyLeftovers}`);
  out.push('');
  out.push('| Groupe | Déplacés | Déjà en place | Dédoublonnés | Manquants | Conflits | Volume |');
  out.push('|---|---:|---:|---:|---:|---:|---:|');
  for (const g of f.groups) {
    out.push(`| ${g.name} | ${g.moved} | ${g.alreadyInPlace} | ${g.deduplicated} | ${g.missing} | ${g.conflicts} | ${fmtBytes(g.bytes)} |`);
  }
  out.push('');
  out.push('## Documents scannés (courriers)');
  out.push(`- Lignes : ${r.scans.rows} ; chemins réécrits : ${r.scans.rewritten} ; déjà au nouvel emplacement : ${r.scans.alreadyNew} ; sans chemin : ${r.scans.withoutPath} ; hors du dossier d'origine : ${r.scans.outsideLegacyDir}`);
  out.push('');
  out.push('## Scellés');
  out.push(`- Scellés : ${r.seals.total} ; signature contrôlée : ${cell(r.seals.signatureChecked)} (valides : ${r.seals.signatureValid}) ; contenu conforme avant : ${r.seals.contentValidBefore}, après : ${r.seals.contentValidAfter} ; non vérifiables : ${r.seals.notVerifiable}`);
  out.push('');
  out.push('## Comptes');
  const a = r.accounts;
  out.push(`- Appartenances (utilisateurs) avant : ${a.membershipsBefore} ; comptes après : ${cell(a.accountsAfter)} (créés : ${cell(a.accountsCreated)})`);
  out.push(`- Identifiants conservés (identifiant, mot de passe, noms, langue) : ${cell(a.identityPreserved)} ; écarts : ${cell(a.identityMismatch)}`);
  out.push(`- Identifiants ayant la forme d'une adresse e-mail : ${a.emailShapedUsernames} (utilisateurs : ${a.emailShapedUserIds.join(', ') || 'aucun'})`);
  out.push(`- Collisions possibles d'identifiants (casse) : ${a.caseCollisionGroups} groupe(s), ${a.caseCollisionUsers} utilisateur(s) ; collisions d'identifiant sur la plateforme : ${cell(a.loginCollisions)}`);
  out.push(`- Sans adresse e-mail : ${a.withoutEmail} ; sans mot de passe : ${a.withoutPassword} ; adresses prouvées : ${cell(a.verifiedEmails)} ; comptes exploitant : ${cell(a.operators)}`);
  out.push('');
  if (r.rollback) {
    out.push('## Annulation');
    out.push(`- Annulation effectuée : ${cell(r.rollback.performed)} ; éléments remis en place : ${r.rollback.restored} ; échecs : ${r.rollback.failed}`);
    out.push('');
  }
  if (r.journal) out.push(`Journal des déplacements : ${r.journal.file} (${r.journal.entries} entrée(s))`, '');
  out.push('## Anomalies');
  if (r.anomalies.length === 0) out.push('- Aucune.');
  for (const anomaly of r.anomalies) out.push(`- [${anomaly.severity}] ${anomaly.code} : ${anomaly.message}`);
  out.push('');
  if (r.notes.length > 0) {
    out.push('## Notes');
    for (const note of r.notes) out.push(`- ${note}`);
    out.push('');
  }
  return out.join('\n');
}

export function renderJson(r: RepriseReport): string {
  return `${JSON.stringify(r, null, 2)}\n`;
}
