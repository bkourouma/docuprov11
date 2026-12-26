/**
 * Erreurs du volet « exploitation » de la console (exploitants, racines, journal, réglages d'IA) :
 * traduction par code applicatif (`ApiError.code`) et détail des refus (`issues`). Complète les
 * tables de la console (`platform-logic`) sans les modifier. Sans React.
 */
import { ApiError, errorMessage } from '../../lib/api';
import type { TFunction } from '../../i18n/types';
import { ISSUE_FIELD_KEYS, PLATFORM_ERROR_KEYS, serverMessageLines } from '../_components/platform-logic';

/** Code d'erreur -> clé française (ajouts de ce volet). */
export const OPS_ERROR_KEYS: Readonly<Record<string, string>> = {
  LAST_OPERATOR: 'Impossible : il ne resterait aucun exploitant actif.',
  OPERATOR_LOGIN_TAKEN: 'Cet identifiant est déjà utilisé.',
  OPERATOR_NOT_REACTIVABLE: 'Ce compte ne peut pas être réactivé comme exploitant.',
  CONNECTOR_ROOT_TAKEN: 'Cette racine est déjà attribuée.',
  CONNECTOR_ROOT_ARCHIVE_VAULT:
    'Ce dossier recouvre le coffre des archives : choisissez un dossier distinct.',
  CONNECTOR_ROOT_OVERLAP: 'Ce dossier recoupe la racine d’une autre organisation.',
};

/** Champs cités par `issues` propres à ce volet (les autres : table de la console). */
export const OPS_ISSUE_FIELD_KEYS: Readonly<Record<string, string>> = {
  value: 'Valeur',
};

const MAX_ISSUE_LINES = 20;

const has = (table: Readonly<Record<string, string>>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(table, key);

/** Clé française d'un code connu (ce volet d'abord, puis la console), ou `null`. */
export function codeKey(code: string | undefined | null): string | null {
  if (!code) return null;
  if (has(OPS_ERROR_KEYS, code)) return OPS_ERROR_KEYS[code]!;
  if (has(PLATFORM_ERROR_KEYS, code)) return PLATFORM_ERROR_KEYS[code]!;
  return null;
}

/** Texte d'écran d'une erreur : traduit par code connu, sinon texte français du client. */
export function opsErrorText(e: unknown, t: TFunction, fallback?: string): string {
  if (e instanceof ApiError) {
    const key = codeKey(e.code);
    if (key !== null) return t(key);
  }
  return errorMessage(e, fallback, t);
}

/** Cause exacte d'un refus, en lignes (champ + cause traduite par code) ; à défaut, messages d'un 400. */
export function opsIssueLines(e: unknown, t: TFunction): string[] {
  if (!(e instanceof ApiError)) return [];
  const lines: string[] = [];
  for (const raw of e.issues ?? []) {
    if (typeof raw !== 'object' || raw === null) continue;
    const { field, code } = raw as { field?: unknown; code?: unknown };
    const fieldName = typeof field === 'string' && field !== '' ? field : null;
    const codeName = typeof code === 'string' && code !== '' ? code : null;
    if (!fieldName && !codeName) continue;
    const key = codeKey(codeName);
    const cause = key !== null ? t(key) : (codeName ?? '');
    if (!fieldName) {
      lines.push(cause);
      continue;
    }
    const labelKey = has(OPS_ISSUE_FIELD_KEYS, fieldName)
      ? OPS_ISSUE_FIELD_KEYS[fieldName]!
      : has(ISSUE_FIELD_KEYS, fieldName)
        ? ISSUE_FIELD_KEYS[fieldName]!
        : null;
    const label = labelKey !== null ? t(labelKey) : fieldName;
    lines.push(cause === '' ? label : t('{champ} : {cause}', { champ: label, cause }));
  }
  if (lines.length === 0 && e.status === 400) lines.push(...serverMessageLines(e));
  return [...new Set(lines)].slice(0, MAX_ISSUE_LINES);
}

/**
 * Lecture 404 d'une fiche : `true` si le serveur dit que l'objet n'existe pas
 * (les autres échecs se réessaient).
 */
export function isMissing(e: unknown): boolean {
  return e instanceof ApiError && e.status === 404;
}
