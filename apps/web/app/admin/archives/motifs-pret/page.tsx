'use client';

import { useT } from '../../../i18n/LocaleProvider';
import { BulkRefPage } from '../../../components/archives/BulkRefPage';
import { lendingMotivesApi, type LendingMotiveRow } from '../../../lib/archives';

/** Référentiel des motifs invoqués lors d'une communication (prêt) de document. */
export default function LendingMotivesPage() {
  const { t } = useT();
  return (
    <BulkRefPage<LendingMotiveRow>
      icon="send"
      title={t('Motifs de prêt')}
      tableTitle={t('Motifs enregistrés')}
      // Saisie UNITAIRE : le titre du formulaire suit au singulier (le patron le reconstruit sur
      // `itemNoun` pour les écrans qui ne l'ont pas encore aligné).
      formTitle={t('Nouveau motif')}
      itemSingular={t('ce motif')}
      itemPlural={t('motifs')}
      itemNoun={t('motif')}
      placeholder={t('Ex. Consultation')}
      idOf={(r) => r.lendingMotiveId}
      labelOf={(r) => r.label}
      api={lendingMotivesApi}
      singleEntry
    />
  );
}
