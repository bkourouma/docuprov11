import { getTranslator } from '../../../i18n/translate';
import type { Translator } from '../../../i18n/translate';

/**
 * Phrase de précision d'une ligne de délai (« 9 courriers sur 10 traités en 4 j ou moins · sur 12 courriers »).
 * Pure : le formatage de l'effectif est passé par l'appelant. Le traducteur est facultatif (français
 * par défaut) ; chaque phrase est une clé complète, sans assemblage de morceaux de phrase.
 */

/** Ce que mesure la ligne : décide du sujet (courriers ou imputations) et du verbe. */
export type NatureDelai = 'traitement' | 'priseEnCharge' | 'imputations';

/** Seules `t` et `tn` sont utilisées : un `useT()` complet ou un `createTranslator()` convient. */
export type TraducteurDelai = Pick<Translator, 't' | 'tn'>;

export function phraseDelai(
  nature: NatureDelai | undefined,
  p90Jours: number | null | undefined,
  n: number,
  nFormate: string = String(n),
  tr: TraducteurDelai = getTranslator('fr'),
): string {
  const { t, tn } = tr;
  const vars = { n: nFormate };

  let effectif: string;
  if (nature === 'imputations') {
    effectif = tn(n, 'sur {n} imputation', 'sur {n} imputations', vars);
  } else if (nature) {
    effectif = tn(n, 'sur {n} courrier', 'sur {n} courriers', vars);
  } else {
    effectif = t('sur {n}', vars);
  }
  if (p90Jours === null || p90Jours === undefined) return effectif;

  const jours = { jours: p90Jours };
  let debut: string;
  if (nature === 'traitement') debut = t('9 courriers sur 10 traités en {jours} j ou moins', jours);
  else if (nature === 'priseEnCharge') {
    debut = t('9 courriers sur 10 pris en charge en {jours} j ou moins', jours);
  } else if (nature === 'imputations') {
    debut = t('9 imputations sur 10 traitées en {jours} j ou moins', jours);
  } else debut = t('9 sur 10 en {jours} j ou moins', jours);
  return t('{debut} · {effectif}', { debut, effectif });
}
