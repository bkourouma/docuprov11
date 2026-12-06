const DATE_SEULE = /^(\d{4})-(\d{2})-(\d{2})$/;

const deuxChiffres = (n: number): string => String(n).padStart(2, '0');

/**
 * Date de calendrier « JJ/MM/AAAA » à partir de l'API. Les bornes de période sont des dates sans
 * heure (« 2026-11-01 ») : elles sont réécrites telles quelles, sans passer par `Date`, pour
 * qu'aucun fuseau ne décale le jour. Un horodatage complet (« …T…Z », en UTC) est lu en heure
 * locale. Rend `null` si la valeur n'est pas une date.
 *
 * @example formatDateFr('2026-11-01') // '01/11/2026'
 */
export function formatDateFr(valeur: string | null | undefined): string | null {
  if (!valeur) return null;
  const m = DATE_SEULE.exec(valeur);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return null;
  return `${deuxChiffres(d.getDate())}/${deuxChiffres(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Heure locale « HH:MM » d'un instant. */
export function formatHeureFr(instant: Date): string {
  return `${deuxChiffres(instant.getHours())}:${deuxChiffres(instant.getMinutes())}`;
}

/**
 * Ligne qui dit la période affichée en toutes lettres et la fraîcheur des chiffres.
 * Rend `null` tant que les bornes ne sont pas connues.
 *
 * @example libellePeriode('2026-11-01', '2026-12-06', new Date(…14:32)) // 'Du 01/11/2026 au 06/12/2026 · actualisé à 14:32'
 */
export function libellePeriode(
  from: string | null | undefined,
  to: string | null | undefined,
  actualiseA?: Date | null,
): string | null {
  const debut = formatDateFr(from);
  const fin = formatDateFr(to);
  if (!debut || !fin) return null;
  const plage = debut === fin ? `Le ${debut}` : `Du ${debut} au ${fin}`;
  return actualiseA ? `${plage} · actualisé à ${formatHeureFr(actualiseA)}` : plage;
}
