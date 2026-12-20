'use client';

import { Alert } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { opsErrorText, opsIssueLines } from '../operators/ops-errors';

/**
 * Refus d'une action du volet « exploitation » : message traduit par code d'erreur (table de ce
 * volet puis de la console), puis la cause exacte (`issues`) en liste. Partagé par les écrans
 * exploitants, racines, journal et réglages d'IA.
 */
export function OperatorsErrorPanel({ error, fallback }: { error: unknown; fallback?: string }) {
  const { t } = useT();
  const lines = opsIssueLines(error, t);
  return (
    <Alert
      type="error"
      showIcon
      role="alert"
      message={opsErrorText(error, t, fallback ? t(fallback) : undefined)}
      description={
        lines.length > 0 ? (
          <ul style={{ margin: 0, paddingInlineStart: 20 }}>
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : undefined
      }
    />
  );
}
