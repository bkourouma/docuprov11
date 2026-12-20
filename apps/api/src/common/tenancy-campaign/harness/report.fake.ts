// Compteur de la campagne d'étanchéité : chaque scénario s'enregistre (module, opération, niveau,
// sens) et le nombre de vérifications effectuées ; une fuite détectée est comptée avant que
// l'assertion ne lève. Chaque fichier de spec écrit sa PART du rapport (écriture atomique), puis le
// rapport fusionné `tenancy-campaign-report.json` est recalculé à partir de toutes les parts du
// dossier : le total de la campagne est donc celui du dossier, quel que soit l'ordre d'exécution.
//
// Dossier : variable d'environnement TENANCY_CAMPAIGN_REPORT_DIR, sinon <tmpdir>/tenancy-campaign.
// Pour repartir d'un total vierge, supprimer ce dossier avant de lancer la campagne.
import { mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export type CampaignOperation =
  | 'lecture'
  | 'liste'
  | 'recherche'
  | 'ecriture'
  | 'suppression'
  | 'telechargement'
  | 'export'
  | 'job';

export const CAMPAIGN_OPERATIONS: readonly CampaignOperation[] = [
  'lecture',
  'liste',
  'recherche',
  'ecriture',
  'suppression',
  'telechargement',
  'export',
  'job',
];

export type CampaignLevel = 'service' | 'http';
/** Sens du passage : le tenant A vise B, B vise A, ou un contrôle sans sens (`unique`). */
export type CampaignDirection = 'A->B' | 'B->A' | 'unique';

export interface ScenarioRecord {
  module: string;
  operation: CampaignOperation;
  level: CampaignLevel;
  direction: CampaignDirection;
  name: string;
  checks: number;
  leaks: number;
}

export interface ReportTotals {
  scenarios: number;
  checks: number;
  leaks: number;
}

interface ReportPart {
  file: string;
  generatedAt: string;
  records: ScenarioRecord[];
}

export interface MergedReport {
  generatedAt: string;
  reportDir: string;
  totals: ReportTotals;
  byModule: Record<string, ReportTotals>;
  byOperation: Record<string, ReportTotals>;
  byLevel: Record<string, ReportTotals>;
  byDirection: Record<string, ReportTotals>;
  parts: Array<{ file: string; generatedAt: string; scenarios: number }>;
}

export const REPORT_FILE_NAME = 'tenancy-campaign-report.json';

export function reportDir(): string {
  return process.env.TENANCY_CAMPAIGN_REPORT_DIR || join(tmpdir(), 'tenancy-campaign');
}

const emptyTotals = (): ReportTotals => ({ scenarios: 0, checks: 0, leaks: 0 });

function add(into: Record<string, ReportTotals>, key: string, r: ScenarioRecord): void {
  const t = (into[key] ??= emptyTotals());
  t.scenarios += 1;
  t.checks += r.checks;
  t.leaks += r.leaks;
}

/** Fusionne des parts (fonction pure, testée par le spec de couverture). */
export function mergeParts(parts: ReportPart[], dir: string): MergedReport {
  const merged: MergedReport = {
    generatedAt: new Date().toISOString(),
    reportDir: dir,
    totals: emptyTotals(),
    byModule: {},
    byOperation: {},
    byLevel: {},
    byDirection: {},
    parts: [],
  };
  for (const part of parts) {
    merged.parts.push({ file: part.file, generatedAt: part.generatedAt, scenarios: part.records.length });
    for (const r of part.records) {
      merged.totals.scenarios += 1;
      merged.totals.checks += r.checks;
      merged.totals.leaks += r.leaks;
      add(merged.byModule, r.module, r);
      add(merged.byOperation, r.operation, r);
      add(merged.byLevel, r.level, r);
      add(merged.byDirection, r.direction, r);
    }
  }
  return merged;
}

export function writeAtomic(path: string, content: string): void {
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, content, 'utf8');
  renameSync(tmp, path);
}

export function readParts(dir: string): ReportPart[] {
  const partsDir = join(dir, 'parts');
  let names: string[] = [];
  try {
    names = readdirSync(partsDir).filter((n) => n.endsWith('.json'));
  } catch {
    return [];
  }
  const parts: ReportPart[] = [];
  for (const name of names.sort()) {
    try {
      parts.push(JSON.parse(readFileSync(join(partsDir, name), 'utf8')) as ReportPart);
    } catch {
      // Part en cours d'écriture par un autre processus : ignorée, relue au prochain passage.
    }
  }
  return parts;
}

interface ScenarioMeta {
  module: string;
  operation: CampaignOperation;
  level: CampaignLevel;
  direction: CampaignDirection;
  name: string;
}

/** Enregistreur d'UN fichier de spec (une instance par registre de modules Jest). */
export class CampaignRecorder {
  readonly records: ScenarioRecord[] = [];
  private current: ScenarioRecord | undefined;

  begin(meta: ScenarioMeta): void {
    this.current = { ...meta, checks: 0, leaks: 0 };
  }

  /** Change le sens du scénario en cours (clôt l'enregistrement du sens précédent s'il a servi). */
  switchDirection(direction: CampaignDirection): void {
    const cur = this.current;
    if (!cur) return;
    if (cur.checks > 0 || cur.leaks > 0) {
      this.records.push(cur);
      this.current = { ...cur, direction, checks: 0, leaks: 0 };
    } else {
      cur.direction = direction;
    }
  }

  /** Compte `n` vérifications dans le scénario en cours. */
  check(n = 1): void {
    if (this.current) this.current.checks += n;
  }

  /** Compte une fuite (avant que l'assertion ne lève). */
  leak(): void {
    if (this.current) this.current.leaks += 1;
  }

  end(): void {
    if (this.current && (this.current.checks > 0 || this.current.leaks > 0)) {
      this.records.push(this.current);
    }
    this.current = undefined;
  }

  get active(): boolean {
    return this.current !== undefined;
  }

  totals(): ReportTotals {
    return this.records.reduce(
      (t, r) => ({ scenarios: t.scenarios + 1, checks: t.checks + r.checks, leaks: t.leaks + r.leaks }),
      emptyTotals(),
    );
  }

  /** Écrit la part de ce fichier puis le rapport fusionné ; renvoie le rapport fusionné. */
  flush(fileLabel: string): MergedReport {
    const dir = reportDir();
    mkdirSync(join(dir, 'parts'), { recursive: true });
    const part: ReportPart = { file: fileLabel, generatedAt: new Date().toISOString(), records: this.records };
    writeAtomic(join(dir, 'parts', `${fileLabel.replace(/[^a-z0-9._-]/gi, '_')}.json`), JSON.stringify(part, null, 2));
    const merged = mergeParts(readParts(dir), dir);
    writeAtomic(join(dir, REPORT_FILE_NAME), JSON.stringify(merged, null, 2));
    return merged;
  }
}

/** Enregistreur partagé par les assertions du fichier de spec courant. */
export const recorder = new CampaignRecorder();
