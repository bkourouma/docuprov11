'use client';

import { Card } from 'antd';
import { LoadFailure } from '../../components/LoadFailure';

/**
 * Échec de lecture du profil : dit que les droits n'ont pas pu être vérifiés et propose « Réessayer ».
 * À afficher AVANT tout « Accès refusé » (une panne n'est pas un refus).
 */
export function AccessCheckFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Card>
      <LoadFailure title="Vos droits d’accès n’ont pas pu être vérifiés." onRetry={onRetry} />
    </Card>
  );
}
