'use client';

import { MailRefPage } from '../../../components/mail/MailRefPage';
import { mailNaturesApi, type MailNatureRow } from '../../../lib/courriers';

export default function MailNaturesPage() {
  return (
    <MailRefPage<MailNatureRow>
      icon="mail"
      title="Natures de courrier"
      // Écran hors menu : le fil d'Ariane est le seul repère de localisation par URL directe.
      breadcrumb={[{ label: 'Paramétrage Courrier' }, { label: 'Natures de courrier' }]}
      formTitle="Nouvelle nature"
      placeholder="Ex. Officiel"
      confirmLabel="cette nature"
      api={mailNaturesApi}
      idOf={(r) => r.mailNatureId}
    />
  );
}
