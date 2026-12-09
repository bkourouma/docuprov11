'use client';

import { MailRefPage } from '../../../components/mail/MailRefPage';
import { mailNaturesApi, type MailNatureRow } from '../../../lib/courriers';
import { useT } from '../../../i18n/LocaleProvider';

export default function MailNaturesPage() {
  const { t } = useT();
  return (
    <MailRefPage<MailNatureRow>
      icon="mail"
      title={t('Natures de courrier')}
      // Écran hors menu : le fil d'Ariane est le seul repère de localisation par URL directe.
      breadcrumb={[{ label: t('Paramétrage Courrier') }, { label: t('Natures de courrier') }]}
      formTitle={t('Nouvelle nature')}
      placeholder={t('Ex. Officiel')}
      confirmLabel={t('cette nature')}
      api={mailNaturesApi}
      idOf={(r) => r.mailNatureId}
    />
  );
}
