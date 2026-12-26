import type { Dayjs } from 'dayjs';

/**
 * Valeur d'échéance d'une imputation à partir du choix du sélecteur. Jour seul : fin de journée,
 * faute de quoi une échéance stockée à 00:00 serait « dépassée » dès le matin. Millisecondes à zéro
 * dans les deux cas : la base conserve la seconde et ARRONDIT, 23:59:59.999 deviendrait le
 * lendemain 00:00:00.
 */
export function imputationDeadline(d: Dayjs, showTime = false): Dayjs {
  return (showTime ? d : d.endOf('day')).millisecond(0);
}
