'use client';

import { useEffect, useState } from 'react';
import { Alert } from 'antd';
import { parseLoginParams } from '../lib/session';
import { useT } from '../i18n/LocaleProvider';

/**
 * Avis « Votre session a expiré » de l'écran de connexion, affiché quand on y revient par
 * `/login?expired=1` (voir `handleSessionExpired`). Lit la requête côté client après
 * l'hydratation : pas de `useSearchParams`, donc pas de contrainte de rendu statique.
 *
 * @example <SessionNotice />
 */
export function SessionNotice() {
  const { t } = useT();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    setExpired(parseLoginParams(window.location.search).expired);
  }, []);
  if (!expired) return null;
  return (
    <Alert
      type="info"
      showIcon
      role="status"
      message={t('Votre session a expiré.')}
      description={t('Reconnectez-vous pour reprendre là où vous étiez.')}
      style={{ marginBottom: 16 }}
    />
  );
}
