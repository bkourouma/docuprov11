'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Card, Spin } from 'antd';
import { useT } from '../../../i18n/LocaleProvider';
import { PageHeader } from '../../../components/PageHeader';
import { LinkButton } from '../../../components/LinkButton';
import { icons, iconDefaults } from '../../../theme/icons';
import { space as spacing } from '../../../theme/tokens';
import {
  connecteursApi,
  consumeOAuthReturn,
  formatDateTime,
  isForbiddenError,
} from '../../../lib/connecteurs';
import { ForbiddenState } from '../../_components/ForbiddenState';

/** Délai d'affichage du message de réussite avant le retour à la fiche du connecteur. */
const REDIRECT_DELAY_MS = 1500;

type View =
  | { kind: 'loading' }
  | { kind: 'denied' }
  | { kind: 'missing' }
  | { kind: 'forbidden' }
  | { kind: 'failure'; message: string }
  | { kind: 'success'; connectorId: number; expiresAt: string | null };

/**
 * Docu-GED lot 2b — page de retour de l'autorisation OAuth (Google, Microsoft).
 *
 * Le code de retour est à usage unique et sensible : l'URL est nettoyée AVANT tout appel réseau
 * (historique, Referer), l'échange n'est tenté qu'une fois (mode strict de React inclus), et ni le
 * code ni le `state` ne sont jamais affichés. L'accès réel est décidé par l'API (administrateur).
 */
export default function OAuthCallbackPage() {
  const { t, locale } = useT();
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: 'loading' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void consumeOAuthReturn({
      search: window.location.search,
      clearUrl: () =>
        window.history.replaceState(window.history.state, '', window.location.pathname),
      callback: (code, state) => connecteursApi.oauthCallback(code, state),
    }).then((outcome) => {
      if (outcome.kind === 'invalid') setView({ kind: outcome.reason });
      else if (outcome.kind === 'success') {
        setView({
          kind: 'success',
          connectorId: outcome.connectorId,
          expiresAt: outcome.expiresAt,
        });
      } else if (isForbiddenError(outcome.error)) setView({ kind: 'forbidden' });
      else {
        setView({
          kind: 'failure',
          message:
            outcome.error instanceof Error && outcome.error.message
              ? outcome.error.message
              : t('L’autorisation n’a pas pu être finalisée.'),
        });
      }
    });
  }, []);

  const successId = view.kind === 'success' ? view.connectorId : null;
  useEffect(() => {
    if (successId === null) return;
    const t = window.setTimeout(
      () => router.replace(`/connecteurs/${successId}`),
      REDIRECT_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [successId, router]);

  const Back = icons.arrowLeft;
  const crumbs = [
    { label: t('Connecteurs'), href: '/connecteurs' },
    { label: t('Autorisation du compte') },
  ];

  if (view.kind === 'forbidden') {
    return (
      <div>
        <PageHeader title={t('Autorisation du compte')} breadcrumb={crumbs} />
        <ForbiddenState />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t('Autorisation du compte')} breadcrumb={crumbs} />
      <Card>
        {view.kind === 'loading' && (
          <div
            role="status"
            aria-live="polite"
            style={{ display: 'flex', alignItems: 'center', gap: spacing.md }}
          >
            <Spin />
            <span>{t('Finalisation de l’autorisation en cours…')}</span>
          </div>
        )}
        {view.kind === 'success' && (
          <Alert
            type="success"
            showIcon
            message={t('Compte autorisé')}
            description={
              view.expiresAt
                ? t(
                    'L’accès en lecture seule est enregistré (valable jusqu’au {date}). Retour à la fiche du connecteur…',
                    { date: formatDateTime(view.expiresAt, locale) },
                  )
                : t('L’accès en lecture seule est enregistré. Retour à la fiche du connecteur…')
            }
          />
        )}
        {(view.kind === 'denied' || view.kind === 'missing' || view.kind === 'failure') && (
          <>
            <Alert
              type="error"
              showIcon
              style={{ marginBottom: spacing.lg }}
              message={
                view.kind === 'denied'
                  ? t('Autorisation refusée')
                  : view.kind === 'missing'
                    ? t('Retour d’autorisation incomplet')
                    : t('Autorisation impossible')
              }
              description={
                view.kind === 'denied'
                  ? t(
                      'L’autorisation a été refusée ou annulée : aucun accès n’a été accordé. Vous pouvez recommencer depuis la fiche du connecteur.',
                    )
                  : view.kind === 'missing'
                    ? t(
                        'Cette page doit être ouverte par le fournisseur après l’autorisation. Relancez l’autorisation depuis la fiche du connecteur.',
                      )
                    : t('{message} Relancez l’autorisation depuis la fiche du connecteur si besoin.', {
                        message: view.message,
                      })
              }
            />
            <LinkButton
              icon={<Back size={iconDefaults.size} className="rtl:-scale-x-100" />}
              href="/connecteurs"
            >
              {t('Retour aux connecteurs')}
            </LinkButton>
          </>
        )}
      </Card>
    </div>
  );
}
