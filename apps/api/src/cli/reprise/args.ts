// Lecture et validation des arguments de la ligne de commande de reprise. Aucun défaut ne désigne une
// installation réelle : la base et la racine des archives doivent être indiquées explicitement.
import { resolve } from 'node:path';

export interface RepriseArgs {
  mode: 'dry-run' | 'confirm';
  archivesRoot: string;
  databaseUrl: string;
  reportDir: string;
  backupFile?: string;
  backupAt?: string;
  /** Poursuivre malgré des fichiers référencés introuvables (signalés comme anomalies). */
  tolerateMissingFiles: boolean;
  /** Contrôle SHA-256 par échantillon : environ N fichiers (les fichiers scellés sont toujours contrôlés). Défaut : tous. */
  verifySample?: number;
  contentChecksum: boolean;
  undoJournal?: string;
  help: boolean;
}

export class UsageError extends Error {
  readonly code = 'REPRISE_USAGE';
  constructor(message: string) {
    super(message);
    this.name = 'UsageError';
  }
}

export const USAGE = `Reprise d'une installation existante vers le premier tenant.

Usage : reprise [--dry-run | --confirm] --archives-root <dossier> [--database-url <url> | DATABASE_URL]
               [--backup-file <chemin> | --backup-at <ISO 8601>] [--report-dir <dossier>]
               [--tolerate-missing-files] [--verify-sample <N>] [--no-content-checksum]
       reprise --undo-journal <fichier.jsonl> --archives-root <dossier>

  --dry-run (défaut)     Ne modifie ni la base ni les fichiers ; produit le rapport de ce qui serait fait.
  --confirm              Exécute la reprise. Exige une attestation de sauvegarde de moins de 24 h :
                         --backup-file (fichier existant, non vide, modifié il y a moins de 24 h) ou
                         --backup-at (horodatage ISO 8601 déclaré, ni futur ni de plus de 24 h).
                         L'outil ne lance jamais de sauvegarde.
  --archives-root        Racine du coffre de fichiers (la valeur d'ARCHIVES_PATH). Obligatoire.
  --database-url         Base à reprendre (sinon variable DATABASE_URL). Obligatoire, sans défaut.
  --report-dir           Dossier des rapports et du journal (défaut : ./rapports-reprise).
  --tolerate-missing-files  Poursuivre malgré des fichiers référencés introuvables (signalés, code de sortie 3).
  --verify-sample <N>    Contrôle SHA-256 avant/après sur ~N fichiers seulement (défaut : tous).
  --no-content-checksum  Ne pas comparer l'empreinte du contenu des tables (plus rapide, moins complet).
  --undo-journal         Remet les fichiers déplacés à leur place d'après un journal (ne touche pas la base).

Codes de sortie : 0 réussite ou rien à faire ; 1 échec ou écart constaté ; 2 refus de démarrer ;
3 terminé avec anomalies (fichiers manquants, conflits en essai à blanc).
`;

function takeValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith('--')) throw new UsageError(`Valeur manquante pour ${flag}.`);
  return value;
}

/** Analyse `argv` (sans `node` ni le script). `env` : environnement (DATABASE_URL). */
export function parseArgs(argv: string[], env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): RepriseArgs {
  let dryRun = false;
  let confirm = false;
  let archivesRoot: string | undefined;
  let databaseUrl: string | undefined;
  let reportDir: string | undefined;
  let backupFile: string | undefined;
  let backupAt: string | undefined;
  let tolerateMissingFiles = false;
  let verifySample: number | undefined;
  let contentChecksum = true;
  let undoJournal: string | undefined;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    switch (arg) {
      case '--dry-run':
        dryRun = true;
        break;
      case '--confirm':
        confirm = true;
        break;
      case '--':
        break;
      case '--help':
      case '-h':
        help = true;
        break;
      case '--tolerate-missing-files':
        tolerateMissingFiles = true;
        break;
      case '--no-content-checksum':
        contentChecksum = false;
        break;
      case '--archives-root':
        archivesRoot = takeValue(argv, i, arg);
        i += 1;
        break;
      case '--database-url':
        databaseUrl = takeValue(argv, i, arg);
        i += 1;
        break;
      case '--report-dir':
        reportDir = takeValue(argv, i, arg);
        i += 1;
        break;
      case '--backup-file':
        backupFile = takeValue(argv, i, arg);
        i += 1;
        break;
      case '--backup-at':
        backupAt = takeValue(argv, i, arg);
        i += 1;
        break;
      case '--undo-journal':
        undoJournal = takeValue(argv, i, arg);
        i += 1;
        break;
      case '--verify-sample': {
        const n = Number(takeValue(argv, i, arg));
        if (!Number.isSafeInteger(n) || n <= 0) throw new UsageError('--verify-sample attend un entier strictement positif.');
        verifySample = n;
        i += 1;
        break;
      }
      default:
        throw new UsageError(`Option inconnue : ${arg}`);
    }
  }

  if (help) {
    return { mode: 'dry-run', archivesRoot: '', databaseUrl: '', reportDir: '', tolerateMissingFiles, contentChecksum, help };
  }
  if (dryRun && confirm) throw new UsageError('--dry-run et --confirm sont exclusifs.');
  if (!archivesRoot || archivesRoot.trim() === '') {
    throw new UsageError('--archives-root est obligatoire (aucun défaut : la valeur d\'ARCHIVES_PATH de l\'installation).');
  }
  const url = (databaseUrl ?? env.DATABASE_URL ?? '').trim();
  if (undoJournal === undefined && url === '') {
    throw new UsageError('Aucune base désignée : indiquer --database-url ou définir DATABASE_URL (aucun défaut).');
  }
  if (backupFile !== undefined && backupAt !== undefined) {
    throw new UsageError('Fournir --backup-file OU --backup-at, pas les deux.');
  }
  return {
    mode: confirm ? 'confirm' : 'dry-run',
    archivesRoot: resolve(cwd, archivesRoot),
    databaseUrl: url,
    reportDir: resolve(cwd, reportDir ?? 'rapports-reprise'),
    backupFile,
    backupAt,
    tolerateMissingFiles,
    verifySample,
    contentChecksum,
    undoJournal: undoJournal === undefined ? undefined : resolve(cwd, undoJournal),
    help,
  };
}
