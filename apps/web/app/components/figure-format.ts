import { DEFAULT_LOCALE, type Locale } from '../i18n/config';
import { formatNumber } from '../i18n/format';

/**
 * Affichage d'un chiffre de tuile (`StatTile`, `KpiCard`) : une valeur numérique prend le
 * séparateur de milliers de la langue (« 11 020 » en français ; `locale` omis = français), une
 * chaîne est rendue telle quelle (elle est déjà composée par l'écran), `null` donne « — ».
 *
 * L'espace fine insécable de `Intl` (U+202F) est resserrée à l'extrême par la fonte étroite des
 * chiffres (« 11020 » à l'œil) et `word-spacing` ne s'y applique pas : on la remplace par une
 * espace insécable ordinaire (U+00A0), que `.da-figure` élargit légèrement.
 */
export function figureText(value: number | string | null, locale: Locale = DEFAULT_LOCALE): string {
  if (value === null) return '—';
  if (typeof value !== 'number') return value;
  return formatNumber(locale, Math.round(value), { maximumFractionDigits: 0 }).replace(/\u202f/g, '\u00a0');
}
