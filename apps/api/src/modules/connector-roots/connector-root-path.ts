import { isIP } from 'node:net';

/** Valeur de racine refusée : `message` est la raison, en français, montrée à l'exploitant. */
export class RootValueError extends Error {}

const MAX_LENGTH = 1000;
const MAX_HOST_LENGTH = 253;
const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

type Flavor = 'posix' | 'windows' | 'unc';

const WINDOWS_FORBIDDEN_CHARS = /[<>"|?*]/;
const hasControlChar = (value: string): boolean => [...value].some((char) => char.charCodeAt(0) < 32);
const SHORT_NAME = /~\d/;
const ADMIN_SHARE = /^(?:[a-z]|admin|ipc|print)\$$/i;
const RESERVED_DEVICE = /^(?:con|prn|aux|nul|conin\$|conout\$|(?:com|lpt)[0-9¹²³])$/i;

/** Refuse les segments Windows/UNC qui désignent autre chose que le dossier saisi (formes équivalentes). */
function checkWindowsSegments(segments: string[], flavor: Flavor): void {
  segments.forEach((segment, index) => {
    if (hasControlChar(segment)) throw new RootValueError('Le chemin contient un caractère interdit.');
    if (segment.includes(':')) {
      throw new RootValueError('Le caractère « : » n’est admis que pour la lettre du volume.');
    }
    if (WINDOWS_FORBIDDEN_CHARS.test(segment)) {
      throw new RootValueError('Le chemin contient un caractère interdit sous Windows (< > " | ? *).');
    }
    if (segment.endsWith('.') || segment.endsWith(' ')) {
      throw new RootValueError('Un nom de dossier ne doit pas se terminer par un point ou un espace.');
    }
    if (SHORT_NAME.test(segment)) {
      throw new RootValueError('Les noms courts (ex. PROGRA~1) ne sont pas admis : indiquez le nom complet.');
    }
    const isUncShare = flavor === 'unc' && index === 1;
    if (ADMIN_SHARE.test(segment) || (isUncShare && segment.endsWith('$'))) {
      throw new RootValueError('Les partages administratifs (C$, ADMIN$) ne sont pas admis.');
    }
    const isUncHost = flavor === 'unc' && index === 0;
    const base = (segment.split('.')[0] ?? '').replace(/ +$/, '');
    if (!isUncHost && RESERVED_DEVICE.test(base)) {
      throw new RootValueError('Le chemin contient un nom réservé par Windows (CON, NUL, COM1…).');
    }
  });
}

/**
 * Normalise une racine de dossier : chemin absolu POSIX (`/…`), Windows (`X:\…` ou `X:/…`) ou UNC
 * (`\\hote\partage\…`). Séparateurs unifiés en `/`, doublons et `.` retirés, pas de séparateur final.
 * Refuse `..`, le caractère NUL, un chemin relatif, une racine seule et une valeur trop longue ; pour
 * Windows/UNC, refuse aussi les formes équivalentes ambiguës (préfixes `\\?\` et `\\.\`, noms courts, flux, partages
 * administratifs, noms réservés, point ou espace final).
 */
export function normalizeFolderRoot(raw: string): string {
  if (typeof raw !== 'string') throw new RootValueError('Le chemin est obligatoire.');
  if (raw.includes('\0')) throw new RootValueError('Le chemin contient un caractère interdit.');
  const value = raw.trim();
  if (value.length === 0) throw new RootValueError('Le chemin est obligatoire.');
  if (value.length > MAX_LENGTH) throw new RootValueError('Le chemin est trop long (1000 caractères au plus).');

  const unified = value.replace(/\\/g, '/');
  if (/^\/\/[?.](?:\/|$)/.test(unified)) {
    throw new RootValueError('Les préfixes de chemin Windows « \\\\?\\ » et « \\\\.\\ » ne sont pas admis.');
  }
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
    throw new RootValueError('Le chemin doit être absolu (/dossier, C:\\dossier ou \\\\hote\\partage).');
  }

  const segments: string[] = [];
  for (const segment of rest.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') throw new RootValueError('Le chemin ne doit pas contenir « .. ».');
    segments.push(segment);
  }
  if (flavor !== 'posix') checkWindowsSegments(segments, flavor);

  if (flavor === 'unc' && segments.length < 2) {
    throw new RootValueError('Un chemin réseau doit désigner un partage (\\\\hote\\partage).');
  }
  if (segments.length === 0) {
    throw new RootValueError('La racine d’un volume n’est pas admise : choisissez un sous-dossier.');
  }

  const body = segments.join('/');
  let result: string;
  if (flavor === 'unc') result = `//${body}`;
  else if (flavor === 'windows') result = `${unified.slice(0, 1).toUpperCase()}:/${body}`;
  else result = `/${body}`;
  if (result.length > MAX_LENGTH) throw new RootValueError('Le chemin est trop long (1000 caractères au plus).');
  return result;
}

/** Forme de comparaison : minuscules. Plus de refus vaut mieux qu'un croisement entre tenants. */
export function comparablePath(normalized: string): string {
  return normalized.toLowerCase();
}

/** Deux chemins se recoupent s'ils sont égaux ou si l'un est ancêtre de l'autre (par segments). */
export function pathsOverlap(a: string, b: string): boolean {
  const x = comparablePath(a);
  const y = comparablePath(b);
  return x === y || y.startsWith(`${x}/`) || x.startsWith(`${y}/`);
}

/** `true` si `path` est égal à `root` ou placé sous `root` (par segments). */
export function isPathWithin(path: string, root: string): boolean {
  const p = comparablePath(path);
  const r = comparablePath(root);
  return p === r || p.startsWith(`${r}/`);
}

/** Normalise un hôte interne : nom DNS ou adresse IP, en minuscules, sans port, schéma ni chemin. */
export function normalizeHostRoot(raw: string): string {
  if (typeof raw !== 'string') throw new RootValueError('L’hôte est obligatoire.');
  const value = raw.trim().toLowerCase();
  if (value.length === 0) throw new RootValueError('L’hôte est obligatoire.');
  if (value.length > MAX_HOST_LENGTH) throw new RootValueError('L’hôte est trop long (253 caractères au plus).');
  if (isIP(value) !== 0 && !value.includes('%')) return value;

  if (/[/\\@?#\s[\]]/.test(value) || value.includes(':')) {
    throw new RootValueError('Indiquez seulement le nom ou l’adresse de l’hôte, sans schéma, port ni chemin.');
  }
  const name = value.endsWith('.') ? value.slice(0, -1) : value;
  if (name.length === 0 || !name.split('.').every((label) => HOST_LABEL.test(label))) {
    throw new RootValueError('Le nom d’hôte n’est pas valide.');
  }
  return name;
}
