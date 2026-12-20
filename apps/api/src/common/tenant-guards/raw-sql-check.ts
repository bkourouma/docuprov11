// Application de la liste blanche aux infractions du garde « SQL brut ».
import type { SqlAllowEntry } from './raw-sql.allowlist';
import type { SqlUnit } from './sql-scan';

export interface RawSqlVerdict {
  /** Infractions non couvertes par la liste blanche. */
  unlisted: SqlUnit[];
  /** Infractions couvertes (avec l'entrée qui les couvre). */
  allowed: { unit: SqlUnit; entry: SqlAllowEntry }[];
  /** Entrées de la liste blanche qui ne couvrent plus aucune infraction. */
  stale: SqlAllowEntry[];
  /** Entrées sans justification exploitable. */
  unjustified: SqlAllowEntry[];
}

function covers(entry: SqlAllowEntry, unit: SqlUnit): boolean {
  if (entry.file !== unit.file) return false;
  return entry.contains === undefined || unit.sql.includes(entry.contains.toLowerCase());
}

export function applyAllowlist(
  violations: readonly SqlUnit[],
  allowlist: readonly SqlAllowEntry[],
): RawSqlVerdict {
  const unlisted: SqlUnit[] = [];
  const allowed: { unit: SqlUnit; entry: SqlAllowEntry }[] = [];
  const used = new Set<SqlAllowEntry>();
  for (const unit of violations) {
    const entry = allowlist.find((e) => covers(e, unit));
    if (entry) {
      used.add(entry);
      allowed.push({ unit, entry });
    } else {
      unlisted.push(unit);
    }
  }
  return {
    unlisted,
    allowed,
    stale: allowlist.filter((e) => !used.has(e) && e.provisional !== true),
    unjustified: allowlist.filter((e) => e.reason.trim().length < 20),
  };
}

export function describeUnit(unit: SqlUnit): string {
  return `${unit.file}:${unit.line} tables tenant [${unit.tenantTables.join(', ')}] : ${unit.sql.slice(0, 100)}`;
}
