import { DEFAULT_LOCALE, intlTag, type Locale } from './config';

/**
 * Formatage selon la langue (dates, nombres, tailles). Module PUR : à utiliser à la place de
 * `toLocaleString('fr-FR')` ou d'un `Intl.*` codé en dur. La langue vient de `useT().format`
 * (client), `(await getT()).format` (serveur) ou `makeFormatters(locale)`.
 *
 * Les instants sont des ISO UTC ; l'affichage est dans le fuseau du navigateur (comme avant).
 */

export type DateInput = Date | string | number | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

const numberCache = new Map<string, Intl.NumberFormat>();
const dateCache = new Map<string, Intl.DateTimeFormat>();

function numberFormat(locale: Locale, options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let nf = numberCache.get(key);
  if (!nf) {
    nf = new Intl.NumberFormat(intlTag(locale), options);
    numberCache.set(key, nf);
  }
  return nf;
}

function dateFormat(locale: Locale, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}|${JSON.stringify(options)}`;
  let df = dateCache.get(key);
  if (!df) {
    df = new Intl.DateTimeFormat(intlTag(locale), options);
    dateCache.set(key, df);
  }
  return df;
}

/** Nombre avec séparateurs de la langue. `null`/`NaN` → chaîne vide. */
export function formatNumber(
  locale: Locale,
  value: number | null | undefined,
  options?: Intl.NumberFormatOptions,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '';
  return numberFormat(locale, options).format(value);
}

/** Pourcentage depuis un ratio (0,25 → « 25 % »). */
export function formatPercent(locale: Locale, ratio: number | null | undefined, fractionDigits = 0): string {
  return formatNumber(locale, ratio, {
    style: 'percent',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

/** Date seule (« 09/12/2026 » en `short`). Valeur absente ou invalide → chaîne vide. */
export function formatDate(
  locale: Locale,
  value: DateInput,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'short' },
): string {
  const d = toDate(value);
  return d ? dateFormat(locale, options).format(d) : '';
}

/** Date et heure courtes par défaut. Valeur absente ou invalide → chaîne vide. */
export function formatDateTime(
  locale: Locale,
  value: DateInput,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'short', timeStyle: 'short' },
): string {
  const d = toDate(value);
  return d ? dateFormat(locale, options).format(d) : '';
}

/** Heure seule. */
export function formatTime(
  locale: Locale,
  value: DateInput,
  options: Intl.DateTimeFormatOptions = { timeStyle: 'short' },
): string {
  const d = toDate(value);
  return d ? dateFormat(locale, options).format(d) : '';
}

const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'] as const;

/** Taille de fichier (base 1024), unités de la langue : « 1,5 Mo » / « 1.5 MB ». */
export function formatFileSize(locale: Locale, bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return '';
  let unit = 0;
  let value = bytes;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return formatNumber(locale, value, {
    style: 'unit',
    unit: BYTE_UNITS[unit],
    unitDisplay: 'short',
    maximumFractionDigits: unit === 0 ? 0 : 1,
  });
}

/** Formateurs liés à une langue. */
export interface Formatters {
  number: (value: number | null | undefined, options?: Intl.NumberFormatOptions) => string;
  percent: (ratio: number | null | undefined, fractionDigits?: number) => string;
  date: (value: DateInput, options?: Intl.DateTimeFormatOptions) => string;
  dateTime: (value: DateInput, options?: Intl.DateTimeFormatOptions) => string;
  time: (value: DateInput, options?: Intl.DateTimeFormatOptions) => string;
  fileSize: (bytes: number | null | undefined) => string;
}

export function makeFormatters(locale: Locale = DEFAULT_LOCALE): Formatters {
  return {
    number: (v, o) => formatNumber(locale, v, o),
    percent: (r, d) => formatPercent(locale, r, d),
    date: (v, o) => formatDate(locale, v, o),
    dateTime: (v, o) => formatDateTime(locale, v, o),
    time: (v, o) => formatTime(locale, v, o),
    fileSize: (b) => formatFileSize(locale, b),
  };
}
