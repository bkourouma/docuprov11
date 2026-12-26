'use client';

import { useParams } from 'next/navigation';
import { useT } from '../../../i18n/LocaleProvider';
import { MailDetailPage } from '../../../components/mail/MailDetailPage';

/**
 * Détail d'un courrier au Parapheur (§08), même présentation à onglets que le Contrôle.
 * L'ouverture traite automatiquement les imputations de type « suivi » (§03.1), comme le
 * faisait le `MailViewer` popup. Cette fiche ne propose ni action de workflow (§03.2) ni bouton
 * « Traiter » par imputation (§10) : question métier ouverte. Une imputation d'un autre type se
 * termine depuis la fiche Suivi (« Marquer traité ») ou la Validation, selon les menus du rôle.
 *
 * Le destinataire d'une imputation peut lui-même ré-imputer le courrier (§08) : la chaîne
 * d'imputations n'est pas limitée au bureau d'ordre — A impute à B, B impute à C, etc.
 *
 * Chacun n'y voit que SA branche de la chaîne (`onlyMyImputations`) : ses propres imputations et
 * celles qu'il a créées. Seul le destinataire principal, qui pilote le courrier, voit tout.
 */
export default function ParapheurMailPage() {
  const { t } = useT();
  const params = useParams<{ mailId: string }>();
  const id = Number(params.mailId);
  const mailId = Number.isFinite(id) ? id : null;

  return (
    <MailDetailPage
      mailId={mailId}
      listHref="/courriers/parapheur"
      listLabel={t('Courriers Imputés')}
      autoTreatOnOpen
      onlyMyImputations
    />
  );
}
