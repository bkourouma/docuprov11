/**
 * Logique pure de l'écran des racines de connecteurs : validation d'une racine côté client, alignée
 * sur la normalisation du serveur (chemin absolu POSIX, Windows ou UNC ; hôte), formulaire de
 * création, filtre par tenant. Le serveur reste seul juge (recoupement entre tenants, coffre des
 * archives) : ses refus sont traduits par code (`ops-errors`). Les textes sont des clés françaises.
 */
import type { ConnectorRootKind, CreateConnectorRootBody } from '../../lib/platform-ops-api';

export const ROOT_VALUE_MAX = 1000;
export const ROOT_HOST_MAX = 253;
export const ROOT_LABEL_MAX = 200;

export type RootCheck = { ok: true; value: string } | { ok: false; error: string };

const fail = (error: string): RootCheck => ({ ok: false, error });

export const ROOT_ERRORS = {
  required: 'Le chemin est obligatoire.',
  forbiddenChar: 'Le chemin contient un caractère interdit.',
  tooLong: 'Le chemin est trop long (1000 caractères au plus).',
  devicePrefix: 'Les préfixes de chemin Windows « \\\\?\\ » et « \\\\.\\ » ne sont pas admis.',
  notAbsolute: 'Le chemin doit être absolu (/dossier, C:\\dossier ou \\\\hote\\partage).',
  parent: 'Le chemin ne doit pas contenir « .. ».',
  colon: 'Le caractère « : » n’est admis que pour la lettre du volume.',
  windowsChars: 'Le chemin contient un caractère interdit sous Windows (< > " | ? *).',
  trailingDot: 'Un nom de dossier ne doit pas se terminer par un point ou un espace.',
  shortName: 'Les noms courts (ex. PROGRA~1) ne sont pas admis : indiquez le nom complet.',
  adminShare: 'Les partages administratifs (C$, ADMIN$) ne sont pas admis.',
  reserved: 'Le chemin contient un nom réservé par Windows (CON, NUL, COM1…).',
  uncShare: 'Un chemin réseau doit désigner un partage (\\\\hote\\partage).',
  volumeRoot: 'La racine d’un volume n’est pas admise : choisissez un sous-dossier.',
  hostRequired: 'L’hôte est obligatoire.',
  hostTooLong: 'L’hôte est trop long (253 caractères au plus).',
  hostForm: 'Indiquez seulement le nom ou l’adresse de l’hôte, sans schéma, port ni chemin.',
  hostInvalid: 'Le nom d’hôte n’est pas valide.',
} as const;

/** Aide du champ « chemin du dossier » (clé française ; contient des barres obliques inverses). */
export const ROOT_FOLDER_HELP = 'Chemin absolu : /dossier, C:\\dossier ou \\\\hote\\partage. Sans « .. ».';

const HOST_LABEL =/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const WINDOWS_FORBIDDEN_CHARS = /[<>"|?*]/;
const SHORT_NAME = /~\d/;
const ADMIN_SHARE = /^(?:[a-z]|admin|ipc|print)\$$/i;
const RESERVED_DEVICE = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])$/i;

const hasControlChar = (value: string): boolean => [...value].some((char) => char.charCodeAt(0) < 32);

type Flavor = 'posix' | 'windows' | 'unc';

/** Refuse les segments Windows/UNC qui désignent autre chose que le dossier saisi. Renvoie la clé d'erreur, ou `null`. */
function windowsSegmentError(segments: string[], flavor: Flavor): string | null {
  for (const [index, segment] of segments.entries()) {
    if (hasControlChar(segment)) return ROOT_ERRORS.forbiddenChar;
    if (segment.includes(':')) return ROOT_ERRORS.colon;
    if (WINDOWS_FORBIDDEN_CHARS.test(segment)) return ROOT_ERRORS.windowsChars;
    if (segment.endsWith('.') || segment.endsWith(' ')) return ROOT_ERRORS.trailingDot;
    if (SHORT_NAME.test(segment)) return ROOT_ERRORS.shortName;
    const isUncShare = flavor === 'unc' && index === 1;
    if (ADMIN_SHARE.test(segment) || (isUncShare && segment.endsWith('$'))) return ROOT_ERRORS.adminShare;
    const isUncHost = flavor === 'unc' && index === 0;
    const base = (segment.split('.')[0] ?? '').replace(/ +$/, '');
    if (!isUncHost && RESERVED_DEVICE.test(base)) return ROOT_ERRORS.reserved;
  }
  return null;
}

/**
 * Normalise une racine de dossier comme le serveur : chemin absolu POSIX (`/…`), Windows (`X:\…`,
 * `X:/…`) ou UNC (`\\hote\partage\…`) ; séparateurs unifiés en `/`, doublons et `.` retirés, pas de
 * séparateur final. Refuse `..`, NUL, chemin relatif, racine seule, valeur trop longue et formes
 * Windows ambiguës.
 */
export function checkFolderRoot(raw: string): RootCheck {
  if (typeof raw !== 'string') return fail(ROOT_ERRORS.required);
  if (raw.includes('\0')) return fail(ROOT_ERRORS.forbiddenChar);
  const value = raw.trim();
  if (value.length === 0) return fail(ROOT_ERRORS.required);
  if (value.length > ROOT_VALUE_MAX) return fail(ROOT_ERRORS.tooLong);

  const unified = value.replace(/\\/g, '/');
  if (/^\/\/[?.](?:\/|$)/.test(unified)) return fail(ROOT_ERRORS.devicePrefix);
  let flavor: Flavor;
  let rest: string;
  if (unified.startsWith('//')) {
    flavor = 'unc';
    rest = unified.slice(2);
  } else if (unified.startsWith('/')) {
    flavor = 'posix';
    rest = unified.slice(1);
  } else if (/^[A-Za-z]:\//.test(unified)) {
    flavor = 'windows';
    rest = unified.slice(3);
  } else {
    return fail(ROOT_ERRORS.notAbsolute);
  }

  const segments: string[] = [];
  for (const segment of rest.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') return fail(ROOT_ERRORS.parent);
    segments.push(segment);
  }
  if (flavor !== 'posix') {
    const segmentError = windowsSegmentError(segments, flavor);
    if (segmentError) return fail(segmentError);
  }
  if (flavor === 'unc' && segments.length < 2) return fail(ROOT_ERRORS.uncShare);
  if (segments.length === 0) return fail(ROOT_ERRORS.volumeRoot);

  const body = segments.join('/');
  let result: string;
  if (flavor === 'unc') result = `//${body}`;
  else if (flavor === 'windows') result = `${unified.slice(0, 1).toUpperCase()}:/${body}`;
  else result = `/${body}`;
  if (result.length > ROOT_VALUE_MAX) return fail(ROOT_ERRORS.tooLong);
  return { ok: true, value: result };
}

function isIpv4(value: string): boolean {
  const parts = value.split('.');
  return parts.length === 4 && parts.every((p) => /^(?:0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255);
}

function isIpv6(value: string): boolean {
  if (!value.includes(':') || value.includes('%') || !/^[0-9a-f:.]+$/i.test(value)) return false;
  try {
    new URL(`http://[${value}]/`);
    return true;
  } catch {
    return false;
  }
}

/** Normalise un hôte interne : nom DNS ou adresse IP, en minuscules, sans port, schéma ni chemin. */
export function checkHostRoot(raw: string): RootCheck {
  if (typeof raw !== 'string') return fail(ROOT_ERRORS.hostRequired);
  const value = raw.trim().toLowerCase();
  if (value.length === 0) return fail(ROOT_ERRORS.hostRequired);
  if (value.length > ROOT_HOST_MAX) return fail(ROOT_ERRORS.hostTooLong);
  if (isIpv4(value) || isIpv6(value)) return { ok: true, value };

  if (/[/\\@?#\s[\]]/.test(value) || value.includes(':')) return fail(ROOT_ERRORS.hostForm);
  const name = value.endsWith('.') ? value.slice(0, -1) : value;
  if (name.length === 0 || !name.split('.').every((label) => HOST_LABEL.test(label))) {
    return fail(ROOT_ERRORS.hostInvalid);
  }
  return { ok: true, value: name };
}

export const checkRoot = (kind: ConnectorRootKind, raw: string): RootCheck =>
  kind === 'folder' ? checkFolderRoot(raw) : checkHostRoot(raw);

// ---------------------------------------------------------------------------
// Formulaire de création
// ---------------------------------------------------------------------------

export interface RootForm {
  tenantId: string;
  kind: ConnectorRootKind;
  value: string;
  label: string;
}

export type RootField = 'tenantId' | 'value' | 'label';

export const emptyRootForm = (): RootForm => ({ tenantId: '', kind: 'folder', value: '', label: '' });

/** Numéro de tenant saisi : entier strictement positif, ou `null`. */
export function parseTenantNumber(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d{1,15}$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Erreurs de saisie par champ (clés françaises) ; objet vide = formulaire valide. */
export function validateRootForm(form: RootForm): Partial<Record<RootField, string>> {
  const errors: Partial<Record<RootField, string>> = {};
  if (parseTenantNumber(form.tenantId) === null) {
    errors.tenantId = 'Saisissez le numéro du tenant (entier positif).';
  }
  const check = checkRoot(form.kind, form.value);
  if (!check.ok) errors.value = check.error;
  if (form.label.trim().length > ROOT_LABEL_MAX) errors.label = 'Le libellé ne peut pas dépasser 200 caractères.';
  return errors;
}

/**
 * Corps de `POST /platform/connector-roots`. La valeur saisie (rognée) est envoyée telle quelle :
 * le serveur la normalise de la même façon et reste l'autorité. `null` si le formulaire est invalide.
 */
export function buildRootBody(form: RootForm): CreateConnectorRootBody | null {
  const tenantId = parseTenantNumber(form.tenantId);
  if (tenantId === null || Object.keys(validateRootForm(form)).length > 0) return null;
  const body: CreateConnectorRootBody = { tenantId, kind: form.kind, value: form.value.trim() };
  const label = form.label.trim();
  if (label !== '') body.label = label;
  return body;
}

/** Libellé (clé française) d'un type de racine ; un type inconnu est affiché tel quel par l'appelant. */
export function rootKindLabel(kind: string): string | null {
  if (kind === 'folder') return 'Dossier partagé';
  if (kind === 'host') return 'Hôte autorisé';
  return null;
}

/** Erreur (clé française) d'un filtre saisi qui ne désigne aucun tenant ; vide = aucun filtre. */
export function rootFilterError(raw: string): string | null {
  if (raw.trim() === '' || parseTenantNumber(raw) !== null) return null;
  return 'Saisissez le numéro du tenant (entier positif).';
}

/** Filtre de liste par tenant : numéro valide, ou `undefined` (tous les tenants). */
export function rootFilterTenant(raw: string): number | undefined {
  return parseTenantNumber(raw) ?? undefined;
}
