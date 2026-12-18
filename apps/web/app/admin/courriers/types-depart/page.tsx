'use client';

import { MailRefPage } from '../../../components/mail/MailRefPage';
import { departTypesApi, type MailDepartTypeRow } from '../../../lib/courriers';
import { useT } from '../../../i18n/LocaleProvider';

export default function MailDepartTypesPage() {
  const { t } = useT();
  return (
    <MailRefPage<MailDepartTypeRow>
      icon="send"
      title={t('Types de courrier départ')}
      formTitle={t('Nouveau type de départ')}
      placeholder={t('Ex. Note de service')}
      confirmLabel={t('ce type de départ')}
      api={departTypesApi}
      idOf={(r) => r.mailDepartTypeId}
    />
  );
}
