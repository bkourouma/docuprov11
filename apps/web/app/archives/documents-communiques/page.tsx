'use client';

import { LendingListPage } from '../../components/archives/LendingListPage';
import { useT } from '../../i18n/LocaleProvider';
import { lendingsApi } from '../../lib/archives';

/** Prêts en cours, tous bénéficiaires confondus, avec enregistrement du retour. */
export default function DocumentsCommuniquesPage() {
  const { t } = useT();
  return (
    <LendingListPage
      icon="view"
      title={t('Documents communiqués')}
      canReturn
      // File de travail balayée en volume : densité production.
      density="production"
      fetch={lendingsApi.out}
    />
  );
}
