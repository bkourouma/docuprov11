/**
 * Affichage d'un chiffre de tuile (`StatTile`, `KpiCard`) : une valeur numérique prend le
 * séparateur de milliers français (« 11 020 »), une chaîne est rendue telle quelle (elle est déjà
 * composée par l'écran), `null` donne « — ».
 *
 * L'espace fine insécable de `Intl` (U+202F) est resserrée à l'extrême par la fonte étroite des
 * chiffres (« 11020 » à l'œil) et `word-spacing` ne s'y applique pas : on la remplace par une
 * espace insécable ordinaire (U+00A0), que `.da-figure` élargit légèrement.
 */
const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export function figureText(value: number | string | null): string {
  if (value === null) return '—';
  if (typeof value !== 'number') return value;
  return nf0.format(Math.round(value)).replace(/\u202f/g, '\u00a0');
}
