'use client';

import { Alert } from 'antd';
import { useT } from '../i18n/LocaleProvider';
import type { QrIncidents } from './qr-incidents';

/** Avertissement du résultat d'un lot : intercalaires QR ignorés, avec fichier et page. */
export function QrIncidentAlert({ incidents }: { incidents: QrIncidents | null }) {
  const { t, tn } = useT();
  if (!incidents) return null;
  return (
    <Alert
      type="warning"
      showIcon
      role="alert"
      style={{ marginBottom: 16 }}
      message={tn(incidents.count, '{count} intercalaire QR ignoré', '{count} intercalaires QR ignorés')}
      description={
        <>
          {t('Intercalaire QR non reconnu : page traitée comme une page sans QR.')}
          <ul style={{ margin: '8px 0 0', paddingInlineStart: 20, maxHeight: 160, overflow: 'auto' }}>
            {incidents.pages.map((p, i) => (
              <li key={i}>{t('Fichier {file}, page {page}', p)}</li>
            ))}
          </ul>
        </>
      }
    />
  );
}
