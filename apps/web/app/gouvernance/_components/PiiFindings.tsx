'use client';

import { Typography } from 'antd';
import type { GovernancePiiFinding } from '@archivage/types';
import { useT } from '../../i18n/LocaleProvider';
import { percent, piiEntityLabel } from './labels';

/**
 * Familles de données personnelles trouvées. L'API ne fournit JAMAIS les valeurs : seulement un
 * compte, une confiance et des contextes déjà masqués, rendus ici comme texte brut.
 */
export function PiiFindings({ findings }: { findings: GovernancePiiFinding[] }) {
  const { t, tn, locale } = useT();
  return (
    <ul className="gov-pii" aria-label={t('Familles de données personnelles trouvées')}>
      {findings.map((f) => (
        <li key={f.entity}>
          <Typography.Text strong>{piiEntityLabel(f.entity, t)}</Typography.Text>
          <Typography.Text type="secondary">
            {' '}
            {t('· {occurrences} · confiance {confidence}', {
              occurrences: tn(f.count, '{count} occurrence', '{count} occurrences'),
              confidence: percent(f.confidence, locale),
            })}
          </Typography.Text>
          {f.contexts.length > 0 && (
            <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
              {f.contexts.map((c, i) => (
                <pre key={i} className="gov-excerpt" style={{ maxHeight: 120 }}>
                  {c}
                </pre>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
