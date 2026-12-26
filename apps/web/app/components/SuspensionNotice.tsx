'use client';

import { useEffect, useState } from 'react';
import { Alert } from 'antd';
import { noticeAfterTake } from '../lib/account-api';
import { takeSuspensionNotice } from '../lib/login-flow';
import { useT } from '../i18n/LocaleProvider';

/**
 * Avis de suspension affiché UNE fois à l'entrée dans la coque (FR-064) : le compte a un tenant
 * actif et au moins un tenant suspendu. L'avis est déposé par la connexion (`startSession`), lu
 * puis retiré ici.
 */
export function SuspensionNotice() {
  const { t } = useT();
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    // Lu hors de la fonction de mise à jour : la lecture retire l'avis.
    const taken = takeSuspensionNotice();
    setNames((previous) => noticeAfterTake(previous, taken));
  }, []);
  if (names.length === 0) return null;
  return (
    <Alert
      type="warning"
      showIcon
      closable
      role="status"
      onClose={() => setNames([])}
      message={t("L'accès à certaines de vos organisations est suspendu.")}
      description={t('Organisations suspendues : {names}. Vous êtes entré dans une organisation active.', {
        names: names.join(', '),
      })}
      style={{ marginBottom: 16 }}
    />
  );
}
