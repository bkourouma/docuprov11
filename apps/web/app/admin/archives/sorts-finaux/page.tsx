'use client';

import { useT } from '../../../i18n/LocaleProvider';
import { BulkRefPage } from '../../../components/archives/BulkRefPage';
import { finalFatesApi, type FinalFateRow } from '../../../lib/archives';

/** Référentiel des sorts finaux d'un document arrivé au terme de sa durée de conservation. */
export default function FinalFatesPage() {
  const { t } = useT();
  return (
    <BulkRefPage<FinalFateRow>
      icon="archive"
      title={t('Sorts finaux')}
      tableTitle={t('Sorts enregistrés')}
      // Saisie UNITAIRE : le titre du formulaire suit au singulier (le patron le reconstruit sur
      // `itemNoun` pour les écrans qui ne l'ont pas encore aligné).
      formTitle={t('Nouveau sort final')}
      itemSingular={t('ce sort final')}
      itemPlural={t('sorts finaux')}
      itemNoun={t('sort final')}
      placeholder={t('Ex. Destruction')}
      idOf={(r) => r.finalFateId}
      labelOf={(r) => r.label}
      api={finalFatesApi}
      singleEntry
    />
  );
}
