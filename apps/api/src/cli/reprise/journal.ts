// Journal des déplacements de fichiers (JSON lignes) : une ligne par opération appliquée, écrite
// juste après l'opération. Sert à ANNULER les déplacements en cas d'erreur (FR-050) et, après une
// interruption brutale, à les annuler avec `--undo-journal`.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import type { RelocateJournalEntry } from '@archivage/storage';

export interface JournalHeader {
  type: 'start';
  startedAt: string;
  archivesRoot: string;
  tenantId: number;
}

export class RepriseJournal {
  readonly entries: RelocateJournalEntry[] = [];

  /** `file` : chemin du journal ; `null` : journal en mémoire seulement (essai à blanc, tests). */
  constructor(readonly file: string | null) {}

  start(header: Omit<JournalHeader, 'type'>): void {
    if (this.file === null) return;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, `${JSON.stringify({ type: 'start', ...header })}\n`, 'utf8');
  }

  append(entry: RelocateJournalEntry): void {
    this.entries.push(entry);
    if (this.file !== null) appendFileSync(this.file, `${JSON.stringify({ type: 'move', ...entry })}\n`, 'utf8');
  }

  /** Marque la fin (annulation faite ou reprise terminée) : informatif. */
  close(status: 'done' | 'rolled-back'): void {
    if (this.file !== null) appendFileSync(this.file, `${JSON.stringify({ type: 'end', status, at: new Date().toISOString() })}\n`, 'utf8');
  }
}

/** Relit un journal : les entrées de déplacement, dans l'ordre. Les lignes illisibles sont ignorées. */
export function readJournal(file: string): RelocateJournalEntry[] {
  const entries: RelocateJournalEntry[] = [];
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (line.trim() === '') continue;
    try {
      const parsed = JSON.parse(line) as { type?: string } & Partial<RelocateJournalEntry>;
      if (parsed.type === 'move' && parsed.from && parsed.to && parsed.kind && parsed.outcome) {
        entries.push({ kind: parsed.kind, outcome: parsed.outcome, from: parsed.from, to: parsed.to, sha256: parsed.sha256 });
      }
    } catch {
      /* ligne tronquée par une interruption : ignorée */
    }
  }
  return entries;
}
