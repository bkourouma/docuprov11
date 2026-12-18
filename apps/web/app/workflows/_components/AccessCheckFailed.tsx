'use client';

import { Card } from 'antd';
import { LoadFailure } from '../../components/LoadFailure';
import { useT } from '../../i18n/LocaleProvider';

/**
 * Échec de lecture du profil : dit que les droits n'ont pas pu être vérifiés et propose « Réessayer ».
 * À afficher AVANT tout « Accès refusé » (une panne n'est pas un refus).
 */
export function AccessCheckFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useT();
  return (
    <Card>
      <LoadFailure title={t('Vos droits d’accès n’ont pas pu être vérifiés.')} onRetry={onRetry} />
    </Card>
  );
}
