'use client';

import { useSyncExternalStore } from 'react';
import { colors, fontSize, fonts, radii } from './theme/tokens';
import { DEFAULT_LOCALE, LOCALE_COOKIE, dirOf, normalizeLocale, type Locale } from './i18n/config';
import { getTranslator } from './i18n/translate';

/** Langue lue dans le cookie `docupro-locale` (cette page est hors du fournisseur de langue) ; français si illisible. */
function readLocaleCookie(): Locale {
  try {
    const found = document.cookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${LOCALE_COOKIE}=`));
    return normalizeLocale(found ? decodeURIComponent(found.slice(LOCALE_COOKIE.length + 1)) : null);
  } catch {
    return DEFAULT_LOCALE;
  }
}

const noopSubscribe = () => () => {};

/**
 * Dernier filet : erreur dans la racine de l'application (layout compris). Cette page remplace
 * tout le document, hors fournisseur Ant Design et sans feuille de style globale : elle ne
 * s'appuie que sur les jetons du thème, en style local. Le message technique n'est jamais
 * montré ; la référence (`digest`) sert à retrouver l'incident côté serveur.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Rendu serveur : français ; une fois hydraté, la langue du cookie.
  const locale = useSyncExternalStore(noopSubscribe, readLocaleCookie, () => DEFAULT_LOCALE);
  const { t } = getTranslator(locale);
  const button = {
    font: 'inherit',
    fontSize: fontSize.sm,
    fontWeight: 600,
    minHeight: 36,
    padding: '0 16px',
    borderRadius: radii.field,
    cursor: 'pointer',
    textDecoration: 'none',
    display: 'inline-flex',
    alignItems: 'center',
  } as const;
  return (
    <html lang={locale} dir={dirOf(locale)}>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: colors.bgLayout,
          color: colors.text,
          fontFamily: fonts.sans,
          fontSize: fontSize.base,
        }}
      >
        <main role="alert" style={{ textAlign: 'center', padding: 24, maxWidth: 440 }}>
          <h1 style={{ fontSize: fontSize.lg, fontWeight: 700, margin: '0 0 16px' }}>
            {t('L’application a rencontré une erreur')}
          </h1>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={reset}
              style={{
                ...button,
                background: colors.primary,
                color: colors.menuSelectedColor,
                border: `1px solid ${colors.primary}`,
              }}
            >
              {t('Réessayer')}
            </button>
            <a
              href="/dashboards"
              style={{
                ...button,
                background: colors.bgContainer,
                color: colors.text,
                border: `1px solid ${colors.borderControl}`,
              }}
            >
              {t('Retour à l’accueil')}
            </a>
          </div>
          {error.digest && (
            <p style={{ marginTop: 16, fontSize: fontSize.xs, color: colors.textSecondary }}>
              {t('Référence : {digest}', { digest: error.digest })}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
