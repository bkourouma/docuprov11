'use client';

import { Alert } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { distinctIssueLines, issueLines, platformErrorText } from './platform-logic';

/**
 * Refus d'une action de la console : message traduit par code d'erreur, puis la cause exacte
 * (`issues`) en liste, car l'exploitant a droit au détail.
 */
export function ErrorPanel({ error, fallback }: { error: unknown; fallback?: string }) {
  const { t } = useT();
  const headline = platformErrorText(error, t, fallback ? t(fallback) : undefined);
  const lines = distinctIssueLines(issueLines(error, t), headline);
  return (
    <Alert
      type="error"
      showIcon
      role="alert"
      message={headline}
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
