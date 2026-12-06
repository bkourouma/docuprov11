'use client';

import { MailRefPage } from '../../../components/mail/MailRefPage';
import { confidentialitesApi, type MailConfidentialiteRow } from '../../../lib/courriers';

export default function MailConfidentialitesPage() {
  return (
    <MailRefPage<MailConfidentialiteRow>
      icon="lock"
      title="Confidentialités"
      // Écran hors menu : le fil d'Ariane est le seul repère de localisation par URL directe.
      breadcrumb={[{ label: 'Paramétrage Courrier' }, { label: 'Confidentialités' }]}
      formTitle="Nouveau niveau"
      placeholder="Ex. Confidentiel"
      confirmLabel="ce niveau de confidentialité"
      api={confidentialitesApi}
      idOf={(r) => r.mailConfidentialiteId}
    />
  );
}
