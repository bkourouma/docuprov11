'use client';

import { Card } from 'antd';
import { AccessDenied } from '../../components/AccessDenied';
import { useT } from '../../i18n/LocaleProvider';

/** État affiché quand l'API refuse l'accès (403) : les connecteurs sont réservés aux administrateurs. */
export function ForbiddenState() {
  const { t } = useT();
  return (
    <Card>
      <AccessDenied
        title={t(
          'Accès réservé aux administrateurs. Les connecteurs de sources ne sont gérés que par un compte administrateur.',
        )}
      />
    </Card>
  );
}
