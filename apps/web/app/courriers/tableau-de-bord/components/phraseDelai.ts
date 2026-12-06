/**
 * Phrase de précision d'une ligne de délai (« 9 courriers sur 10 traités en 4 j ou moins · sur 12 courriers »).
 * Pure : le formatage de l'effectif est passé par l'appelant.
 */

/** Ce que mesure la ligne : décide du sujet (courriers ou imputations) et du verbe. */
export type NatureDelai = 'traitement' | 'priseEnCharge' | 'imputations';

const FORMES: Record<NatureDelai, { sujet: string; accord: string; unite: [string, string] }> = {
  traitement: { sujet: 'courriers', accord: 'traités', unite: ['courrier', 'courriers'] },
  priseEnCharge: { sujet: 'courriers', accord: 'pris en charge', unite: ['courrier', 'courriers'] },
  imputations: { sujet: 'imputations', accord: 'traitées', unite: ['imputation', 'imputations'] },
};

export function phraseDelai(
  nature: NatureDelai | undefined,
  p90Jours: number | null | undefined,
  n: number,
  nFormate: string = String(n),
): string {
  const forme = nature ? FORMES[nature] : undefined;
  const effectif = forme
    ? `sur ${nFormate} ${n > 1 ? forme.unite[1] : forme.unite[0]}`
    : `sur ${nFormate}`;
  if (p90Jours === null || p90Jours === undefined) return effectif;
  const debut = forme
    ? `9 ${forme.sujet} sur 10 ${forme.accord} en ${p90Jours} j ou moins`
    : `9 sur 10 en ${p90Jours} j ou moins`;
  return `${debut} · ${effectif}`;
}
