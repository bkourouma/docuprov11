/**
 * Bilan d'une création d'imputations en lot (un appel par destinataire). Logique pure (sans React
 * ni antd) : testée par `mailErrors.test.ts`.
 */
import { errorMessage } from '../../lib/api';
import { getTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

const frT: TFunction = getTranslator('fr').t;

export interface ImputationBatchOutcome {
  /** Nombre d'imputations réellement créées. */
  created: number;
  /** Destinataires (`userGroupId`) dont l'imputation a échoué — à garder dans le formulaire. */
  failedIds: number[];
  /** Raisons d'échec distinctes, déjà lisibles et traduites, dans l'ordre d'apparition. */
  reasons: string[];
}

/**
 * Résume un `Promise.allSettled` aligné sur `ids` (même ordre). Une longueur différente est une
 * erreur de programmation : on la signale plutôt que d'attribuer un échec au mauvais destinataire.
 */
export function summarizeImputations(
  ids: readonly number[],
  results: ReadonlyArray<PromiseSettledResult<unknown>>,
  t: TFunction = frT,
): ImputationBatchOutcome {
  if (ids.length !== results.length) {
    throw new Error('summarizeImputations : résultats non alignés sur les destinataires');
  }
  const failedIds: number[] = [];
  const reasons: string[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') return;
    failedIds.push(ids[i] as number); // longueurs vérifiées ci-dessus : l'index existe
    const reason = errorMessage(r.reason, t('Création impossible'), t);
    if (!reasons.includes(reason)) reasons.push(reason);
  });
  return { created: results.length - failedIds.length, failedIds, reasons };
}

/**
 * Message de bilan. `null` quand tout a réussi (le message de succès habituel s'applique) ;
 * sinon le niveau (`warning` si une partie a été créée, `error` si rien ne l'a été) et le texte.
 */
export function imputationOutcomeMessage(
  o: ImputationBatchOutcome,
  t: TFunction = frT,
): { level: 'warning' | 'error'; text: string } | null {
  if (o.failedIds.length === 0) return null;
  const raison = o.reasons.join(' ; ');
  if (o.created === 0) {
    return {
      level: 'error',
      text:
        o.failedIds.length > 1
          ? t('Aucune imputation créée, {echecs} en échec : {raison}', {
              echecs: o.failedIds.length,
              raison,
            })
          : t('Imputation non créée : {raison}', { raison }),
    };
  }
  return {
    level: 'warning',
    text: t('{creees} imputation(s) créée(s), {echecs} en échec : {raison}', {
      creees: o.created,
      echecs: o.failedIds.length,
      raison,
    }),
  };
}
