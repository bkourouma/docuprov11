'use client';

import { MailRefPage } from '../../../components/mail/MailRefPage';
import { externalEntityTypesApi, type ExternalEntityTypeRow } from '../../../lib/courriers';
import { useT } from '../../../i18n/LocaleProvider';

/**
 * Types d'entité externe — écran dédié. Le type reste aussi créable à la volée depuis le
 * bouton « + » du champ Type de l'écran des entités externes : les deux points d'entrée écrivent
 * dans le même référentiel.
 */
export default function ExternalEntityTypesPage() {
  const { t } = useT();
  return (
    <MailRefPage<ExternalEntityTypeRow>
      icon="documentType"
      title={t("Types d'entité externe")}
      formTitle={t('Nouveau type')}
      placeholder={t('Ex. Ministère')}
      confirmLabel={t("ce type d'entité externe")}
      api={externalEntityTypesApi}
      idOf={(r) => r.externalEntityTypeId}
    />
  );
}
