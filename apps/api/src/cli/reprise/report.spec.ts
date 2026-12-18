import { decideOutcome, EXIT, redactDatabaseUrl, renderJson, renderMarkdown, reportBaseName, type RepriseReport } from './report';

const base = { mode: 'confirm' as const, refused: false, rolledBack: false, anomalies: [], tableMismatches: 0, nothingToDo: false };

describe('code de sortie', () => {
  it('0 pour une reprise réussie ou « rien à faire »', () => {
    expect(decideOutcome(base)).toEqual({ status: 'ok', exitCode: EXIT.OK });
    expect(decideOutcome({ ...base, nothingToDo: true })).toEqual({ status: 'rien-a-faire', exitCode: EXIT.OK });
    expect(decideOutcome({ ...base, mode: 'dry-run' })).toEqual({ status: 'apercu', exitCode: EXIT.OK });
  });
  it('2 en cas de refus, 1 après annulation ou écart de décompte', () => {
    expect(decideOutcome({ ...base, refused: true }).exitCode).toBe(EXIT.REFUSED);
    expect(decideOutcome({ ...base, rolledBack: true })).toEqual({ status: 'echec-annule', exitCode: EXIT.FAILURE });
    expect(decideOutcome({ ...base, tableMismatches: 1 })).toEqual({ status: 'ecart', exitCode: EXIT.FAILURE });
  });
  it('non nul pour un fichier manquant ou en conflit', () => {
    const warning = [{ severity: 'warning' as const, code: 'file-missing', message: 'x' }];
    const error = [{ severity: 'error' as const, code: 'file-conflict', message: 'x' }];
    expect(decideOutcome({ ...base, anomalies: warning }).exitCode).toBe(EXIT.ANOMALIES);
    expect(decideOutcome({ ...base, anomalies: error }).exitCode).toBe(EXIT.FAILURE);
    expect(decideOutcome({ ...base, mode: 'dry-run', anomalies: error }).exitCode).toBe(EXIT.ANOMALIES);
  });
  it('les anomalies d\'information ne changent pas le code', () => {
    expect(decideOutcome({ ...base, anomalies: [{ severity: 'info', code: 'i', message: 'm' }] }).exitCode).toBe(EXIT.OK);
  });
});

describe('formatage', () => {
  it('nomme les rapports reprise-AAAAMMJJ-HHMMSS (UTC)', () => {
    expect(reportBaseName(new Date('2026-12-18T09:05:07Z'))).toBe('reprise-20261218-090507');
  });
  it('masque le mot de passe de la base', () => {
    expect(redactDatabaseUrl('postgresql://u:secret@h:5432/d?x=1')).toBe('postgresql://u:***@h:5432/d');
    expect(redactDatabaseUrl('pas une url')).toBe('(URL illisible)');
  });
  it('rend le Markdown et le JSON', () => {
    const report = {
      schemaVersion: 1, mode: 'dry-run', status: 'apercu', exitCode: 0, nothingToDo: false,
      startedAt: 'a', finishedAt: 'b', durationMs: 1500,
      environment: { database: 'db', archivesRoot: '/a', reportDir: '/r', tenantId: 1, serverVersion: 'PG 18' },
      backup: { status: 'ok', detail: 'ok', at: 'x', ageHours: 1 },
      migration: { name: 'm', appliedBefore: false, appliedAfter: false, executed: false, durationMs: null, locksNote: 'verrous' },
      phases: [{ name: 'p', durationMs: 10 }],
      tables: [{ table: 'document', before: 5, expected: 5, after: null, otherTenants: null, verdict: 'non-comparee', contentIdentical: null }],
      files: { groups: [{ name: 'g', moved: 1, alreadyInPlace: 0, missing: 0, deduplicated: 0, conflicts: 0, bytes: 2048 }], referenced: 1, moved: 1, alreadyInPlace: 0, missing: 0, deduplicated: 0, conflicts: 0, bytes: 2048, hashChecked: 1, hashDifferentFromDatabase: 0, openChecked: 0, openFailed: 0, orphanFlatFiles: 0, orphanFlatBytes: 0, legacyIncomingBatchesMoved: 0, legacyLeftovers: 0 },
      scans: { rows: 0, rewritten: 0, alreadyNew: 0, withoutPath: 0, outsideLegacyDir: 0 },
      seals: { total: 0, signatureChecked: false, signatureValid: 0, contentValidBefore: 0, contentValidAfter: 0, notVerifiable: 0 },
      accounts: { membershipsBefore: 3, accountsAfter: null, accountsCreated: null, identityPreserved: null, identityMismatch: null, emailShapedUsernames: 1, emailShapedUserIds: [2], caseCollisionGroups: 0, caseCollisionUsers: 0, loginCollisions: null, withoutEmail: 0, withoutPassword: 0, operators: null, verifiedEmails: null },
      anomalies: [{ severity: 'warning', code: 'file-missing', message: 'manque' }], notes: [],
    } as unknown as RepriseReport;
    const md = renderMarkdown(report);
    expect(md).toContain('# Rapport de reprise');
    expect(md).toContain('| document | 5 | 5 | - | - | - | non-comparee |');
    expect(md).toContain('2.0 Ko (2048 o)');
    expect(md).toContain('[warning] file-missing : manque');
    expect(JSON.parse(renderJson(report)).status).toBe('apercu');
  });
});
