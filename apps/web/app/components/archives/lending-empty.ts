import type { TFunction } from '../../i18n/types';

/** Titre de la liste vide : une recherche sans résultat ne dit pas que le registre est vide. */
export function lendingEmptyTitle(t: TFunction, canReturn: boolean, search?: string): string {
  if (search) {
    return canReturn
      ? t('Aucune communication en cours pour cette recherche')
      : t('Aucune communication terminée pour cette recherche');
  }
  return canReturn ? t('Aucune communication en cours') : t('Aucune communication terminée');
}
