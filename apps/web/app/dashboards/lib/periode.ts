import { DEFAULT_LOCALE, type Locale } from '../../i18n/config';
import { formatDate, formatTime } from '../../i18n/format';
import { createTranslator, type Translator } from '../../i18n/translate';

const DATE_SEULE = /^(\d{4})-(\d{2})-(\d{2})$/;

const DATE_NUMERIQUE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };
const HEURE_MINUTE: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

/** Traducteur par défaut : le français. */
const FRANCAIS: Pick<Translator, 't' | 'locale'> = createTranslator('fr');

/**
 * Date de calendrier « JJ/MM/AAAA » (ordre et chiffres de la langue) à partir de l'API. Les bornes
 * de période sont des dates sans heure (« 2026-11-01 ») : elles sont lues telles quelles, comme date
 * locale, pour qu'aucun fuseau ne décale le jour. Un horodatage complet (« …T…Z », en UTC) est lu
 * en heure locale. Rend `null` si la valeur n'est pas une date.
 *
 * @example formatDateFr('2026-11-01') // '01/11/2026'
 */
export function formatDateFr(valeur: string | null | undefined, locale: Locale = DEFAULT_LOCALE): string | null {
  if (!valeur) return null;
  const m = DATE_SEULE.exec(valeur);
  if (m) return formatDate(locale, new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])), DATE_NUMERIQUE);
  const d = new Date(valeur);
  if (Number.isNaN(d.getTime())) return null;
  return formatDate(locale, d, DATE_NUMERIQUE);
}

/** Heure locale « HH:MM » d'un instant. */
export function formatHeureFr(instant: Date, locale: Locale = DEFAULT_LOCALE): string {
  return formatTime(locale, instant, HEURE_MINUTE);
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
  lang: Pick<Translator, 't' | 'locale'> = FRANCAIS,
): string | null {
  const { t, locale } = lang;
  const debut = formatDateFr(from, locale);
  const fin = formatDateFr(to, locale);
  if (!debut || !fin) return null;
  const plage = debut === fin ? t('Le {date}', { date: debut }) : t('Du {from} au {to}', { from: debut, to: fin });
  return actualiseA ? t('{range} · actualisé à {time}', { range: plage, time: formatHeureFr(actualiseA, locale) }) : plage;
}
