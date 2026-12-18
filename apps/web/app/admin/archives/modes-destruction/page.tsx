'use client';

import { useT } from '../../../i18n/LocaleProvider';
import { BulkRefPage } from '../../../components/archives/BulkRefPage';
import { destructionModesApi, type DestructionModeRow } from '../../../lib/archives';

/** Référentiel des modes de destruction appliqués en fin de cycle de vie. */
export default function DestructionModesPage() {
  const { t } = useT();
  return (
    <BulkRefPage<DestructionModeRow>
      icon="delete"
      title={t('Modes de destruction')}
      tableTitle={t('Modes enregistrés')}
      // Saisie UNITAIRE : le titre du formulaire suit au singulier (le patron le reconstruit sur
      // `itemNoun` pour les écrans qui ne l'ont pas encore aligné).
      formTitle={t('Nouveau mode de destruction')}
      itemSingular={t('ce mode de destruction')}
      itemPlural={t('modes de destruction')}
      itemNoun={t('mode de destruction')}
      placeholder={t('Ex. Broyage')}
      idOf={(r) => r.destructionModeId}
      labelOf={(r) => r.label}
      api={destructionModesApi}
      singleEntry
    />
  );
}
