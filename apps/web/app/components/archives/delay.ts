import dayjs from 'dayjs';
import { getTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/**
 * Délais écrits des écrans Docu-Archives (logique pure, testable sous Node).
 *
 * Une échéance ne se confie jamais à la couleur seule : le délai est écrit (« échue depuis 3 j »,
 * « dans 2 j », « aujourd’hui »), la couleur ne fait que le renforcer. « j » est une abréviation
 * invariable : « 1 j », « 3 j ».
 */

export type DelayTone = 'danger' | 'warning' | 'neutral';
export type DelayKind = 'overdue' | 'today' | 'upcoming';

export interface Delay {
  kind: DelayKind;
  /** Écart en jours calendaires : négatif = échéance dépassée, 0 = aujourd’hui, positif = à venir. */
  days: number;
  text: string;
  tone: DelayTone;
}

/** Seuil d’alerte ambre : une échéance à trois jours ou moins (DESIGN.md, « Tertiary »). */
export const WARNING_WITHIN_DAYS = 3;

/**
 * Écart en jours calendaires entre `iso` et `now` (positif : `iso` est dans le futur), ou `null`
 * si la date est absente ou invalide. Seule la date compte, pas l’heure.
 */
export function daysUntil(
  iso: string | null | undefined,
  now: Date | string | number = new Date(),
): number | null {
  if (!iso) return null;
  const target = dayjs(iso);
  const today = dayjs(now);
  if (!target.isValid() || !today.isValid()) return null;
  return Math.round(target.startOf('day').diff(today.startOf('day'), 'day', true));
}

/**
 * Délai écrit d’une échéance, ou `null` si la date est absente ou invalide.
 *
 * - dépassée : « échue depuis 3 j » (rouge, c’est un problème) ;
 * - le jour même : « aujourd’hui » (ambre) ;
 * - à venir : « dans 2 j » (ambre à trois jours ou moins, neutre au-delà).
 */
export function formatDelay(
  iso: string | null | undefined,
  now: Date | string | number = new Date(),
  t: TFunction = getTranslator('fr').t,
): Delay | null {
  const days = daysUntil(iso, now);
  if (days === null) return null;
  if (days < 0) return { kind: 'overdue', days, text: t('échue depuis {n} j', { n: -days }), tone: 'danger' };
  if (days === 0) return { kind: 'today', days, text: t('aujourd’hui'), tone: 'warning' };
  return {
    kind: 'upcoming',
    days,
    text: t('dans {n} j', { n: days }),
    tone: days <= WARNING_WITHIN_DAYS ? 'warning' : 'neutral',
  };
}

/**
 * Libellé d’un prêt en retard : « retard 3 j ». Le serveur décide du retard (`isOverdue`) ; si la
 * date prévue manque ou si l’écart calculé n’est pas positif (fuseau, heure), on dit « retard »
 * sans chiffre plutôt qu’un délai faux.
 */
export function lateLabel(
  projectedReturnIso: string | null | undefined,
  now: Date | string | number = new Date(),
  t: TFunction = getTranslator('fr').t,
): string {
  const days = daysUntil(projectedReturnIso, now);
  return days !== null && days < 0 ? t('retard {n} j', { n: -days }) : t('retard');
}

/**
 * Délai écrit d’une échéance DUA sur l’écran « DUA expirés » : le serveur compte déjà une
 * échéance du jour comme échue, l’écran l’écrit donc « échue aujourd’hui » en rouge. Les autres
 * cas suivent `formatDelay` (l’ambre du jour reste la règle des autres écrans).
 */
export function formatDuaDelay(
  iso: string | null | undefined,
  now: Date | string | number = new Date(),
  t: TFunction = getTranslator('fr').t,
): Delay | null {
  const delay = formatDelay(iso, now, t);
  if (delay && delay.kind === 'today') {
    return { ...delay, kind: 'overdue', text: t('échue aujourd’hui'), tone: 'danger' };
  }
  return delay;
}
