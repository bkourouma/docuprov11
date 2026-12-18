'use client';

import { useMemo } from 'react';
import { useThemeMode } from '../components/Providers';
import { DEFAULT_LOCALE, type Locale } from '../i18n/config';
import { formatDate, formatFileSize, formatNumber } from '../i18n/format';
import { useT } from '../i18n/LocaleProvider';

// --- Formatage (français par défaut ; `locale` en dernier paramètre, facultatif) ---

/** Entier avec séparateurs de milliers de la langue (espaces fines en français). */
export function fmtInt(n: number | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  return formatNumber(locale, Math.round(n ?? 0), { maximumFractionDigits: 0 });
}

/** Pourcentage à partir d'un ratio 0..1. */
export function fmtPct(
  ratio: number | null | undefined,
  digits = 0,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return formatNumber(locale, ratio ?? 0, { style: 'percent', maximumFractionDigits: digits });
}

/** Octets → o / Ko / Mo / Go / To (français), B / KB / MB… (autres langues), base 1024. */
export function fmtBytes(bytes: number | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  const b = bytes ?? 0;
  if (locale !== DEFAULT_LOCALE) return formatFileSize(locale, Math.max(b, 0));
  if (b <= 0) return '0 o';
  const units = ['o', 'Ko', 'Mo', 'Go', 'To'];
  const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), units.length - 1);
  const v = b / Math.pow(1024, i);
  return `${formatNumber(locale, v, { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`;
}

/**
 * 'YYYY-MM-DD' → date courte de la langue (« 09/12/2026 » en français). Renvoie l'entrée telle
 * quelle si non datée. Le jour calendaire est lu en UTC : aucun décalage de fuseau.
 */
export function fmtDateFr(iso: string | null | undefined, locale: Locale = DEFAULT_LOCALE): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso ?? '';
  if (locale === DEFAULT_LOCALE) {
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return formatDate(locale, `${iso.slice(0, 10)}T00:00:00Z`, { dateStyle: 'short', timeZone: 'UTC' });
}

/** Alias de `fmtDateFr` pour les appelants qui passent la langue courante. */
export const fmtDate = fmtDateFr;

/**
 * Formateurs de graphique liés à la langue courante : `const f = useChartFormat();` puis
 * `f.int(n)`, `f.pct(r)`, `f.bytes(o)`, `f.date('2026-12-09')`.
 */
export function useChartFormat() {
  const { locale } = useT();
  return useMemo(
    () => ({
      int: (n: number | null | undefined) => fmtInt(n, locale),
      pct: (r: number | null | undefined, digits = 0) => fmtPct(r, digits, locale),
      bytes: (b: number | null | undefined) => fmtBytes(b, locale),
      date: (iso: string | null | undefined) => fmtDateFr(iso, locale),
    }),
    [locale],
  );
}

// --- Thème des graphiques, dérivé du design system « Registre » ---

/**
 * Palette catégorielle, dans un ORDRE FIXE (la couleur suit l'entité, jamais son rang).
 * Validée par calcul, en clair sur le papier blanc et en sombre sur la carte sombre :
 * séparation daltonisme entre voisines, plancher de chroma, contraste >= 3:1 sur la surface.
 * Le rouge n'y figure pas : il est réservé au retard et à l'erreur (rouge de marge).
 */
const CATEGORICAL_LIGHT = [
  '#17855E', // vert (série principale)
  '#2a78d6', // bleu
  '#e0752d', // orange
  '#6250d6', // violet
  '#a8672f', // brun
  '#1aa3a3', // sarcelle
  '#b98500', // ambre
  '#d0609a', // magenta
];
const CATEGORICAL_DARK = [
  '#199e70', // vert
  '#3987e5', // bleu
  '#d95926', // orange
  '#9085e9', // violet
  '#b0703c', // brun
  '#1aa3a3', // sarcelle
  '#c98500', // ambre
  '#d55181', // magenta
];

export interface ChartTheme {
  isDark: boolean;
  palette: string[];
  /** Couleur des séries principales (vert de série). */
  primary: string;
  /** Couleur de texte des axes/légendes. */
  label: string;
  /** Couleur des lignes de grille. */
  grid: string;
  /** Famille de police résolue (Archivo) : le canevas des graphiques ne lit pas `var(--font-sans)`. */
  fontFamily: string;
  /** false si l'utilisateur a demandé une réduction du mouvement. */
  animate: boolean;
}

/** Thème de graphique réactif au mode clair/sombre et à prefers-reduced-motion. */
export function useChartTheme(): ChartTheme {
  const { mode } = useThemeMode();
  return useMemo(() => {
    const isDark = mode === 'dark';
    const reduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {
      isDark,
      palette: isDark ? CATEGORICAL_DARK : CATEGORICAL_LIGHT,
      primary: isDark ? '#199e70' : '#17855E',
      // Texte des axes/légendes en quasi-noir en mode clair (pas de gris, cf. demande dashboards).
      label: isDark ? '#E3EAE6' : '#12201B',
      grid: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(18,32,27,0.08)',
      fontFamily:
        typeof document !== 'undefined'
          ? getComputedStyle(document.body).fontFamily
          : 'system-ui, sans-serif',
      animate: !reduced,
    };
  }, [mode]);
}
