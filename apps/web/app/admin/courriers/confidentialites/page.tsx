'use client';

import { MailRefPage } from '../../../components/mail/MailRefPage';
import { confidentialitesApi, type MailConfidentialiteRow } from '../../../lib/courriers';
import { useT } from '../../../i18n/LocaleProvider';

export default function MailConfidentialitesPage() {
  const { t } = useT();
  return (
    <MailRefPage<MailConfidentialiteRow>
      icon="lock"
      title={t('Confidentialités')}
      // Écran hors menu : le fil d'Ariane est le seul repère de localisation par URL directe.
      breadcrumb={[{ label: t('Paramétrage Courrier') }, { label: t('Confidentialités') }]}
      formTitle={t('Nouveau niveau')}
      placeholder={t('Ex. Confidentiel')}
      confirmLabel={t('ce niveau de confidentialité')}
      api={confidentialitesApi}
      idOf={(r) => r.mailConfidentialiteId}
    />
  );
}
