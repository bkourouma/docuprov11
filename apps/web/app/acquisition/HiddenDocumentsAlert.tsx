'use client';

import { Alert } from 'antd';
import { useT } from '../i18n/LocaleProvider';

/** Des documents du lot sont hors de portée de ce compte : leur nombre, rien d'autre. */
export function HiddenDocumentsAlert({ count }: { count: number }) {
  const { tn } = useT();
  if (count <= 0) return null;
  return (
    <Alert
      type="info"
      showIcon
      style={{ marginBottom: 16 }}
      message={tn(
        count,
        '{count} document du lot ne vous est pas accessible',
        '{count} documents du lot ne vous sont pas accessibles',
      )}
    />
  );
}
