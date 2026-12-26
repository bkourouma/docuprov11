'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, Typography } from 'antd';
import { ApiError } from '../lib/api';
import { switchFailureMessage, selectionStepExpired, authErrorText } from '../lib/login-errors';
import { selectionRemainingMs, tenantInitials, type LoginDecision } from '../lib/login-flow';
import { postSwitchTenant } from '../lib/login-api';
import { openPlatformConsole } from '../lib/login-switch';
import { useT } from '../i18n/LocaleProvider';

type SelectDecision = Extract<LoginDecision, { kind: 'select' }>;

/**
 * Étape de sélection de l'organisation (même route /login) : le compte a plusieurs organisations
 * actives. Le jeton de sélection (5 min) reste en MÉMOIRE de ce composant, jamais dans la clé
 * `token` ; à l'expiration, ou sur un 401, retour au formulaire (`onExpired`).
 */
export function SelectionStep({
  decision,
  issuedAt,
  onExpired,
  onCancel,
  onEnter,
}: {
  decision: SelectDecision;
  /** Instant (ms) de réception du jeton de sélection. */
  issuedAt: number;
  onExpired: () => void;
  onCancel: () => void;
  /** Session de tenant obtenue : la page l'ouvre, ou impose d'abord le changement de mot de passe. */
  onEnter: (decision: LoginDecision) => void;
}) {
  const { t, format } = useT();
  const [busyId, setBusyId] = useState<number | 'platform' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(onExpired, selectionRemainingMs(issuedAt, Date.now()));
    return () => window.clearTimeout(timer);
  }, [issuedAt, onExpired]);

  const run = async (id: number | 'platform', action: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
      // Le document se recharge : on garde l'état « occupé » jusque-là.
    } catch (e) {
      const failure = e instanceof ApiError ? e : new ApiError(0);
      if (selectionStepExpired(failure)) {
        onExpired();
        return;
      }
      setBusyId(null);
      setError(
        switchFailureMessage(failure, t('Connexion impossible pour le moment. Réessayez.'), t, {
          duringSelection: true,
        }),
      );
    }
  };

  const enter = (tenantId: number) =>
    run(tenantId, async () => {
      const next = await postSwitchTenant(decision.selectionToken, tenantId);
      // Réponse inattendue : rien n'est posé ni purgé.
      if (next.kind !== 'enter') throw new ApiError(500);
      onEnter(next);
    });
  const openPlatform = () => run('platform', () => openPlatformConsole({ token: decision.selectionToken }));

  const suspendedText = authErrorText('TENANT_SUSPENDED', t);
  const busy = busyId !== null;

  return (
    <div>
      <Typography.Title level={3} className="da-display" style={{ marginBottom: 4 }}>
        {t('Choisissez une organisation')}
      </Typography.Title>
      <Typography.Paragraph style={{ color: '#313131', marginBottom: 20 }}>
        {t('Votre compte donne accès à plusieurs organisations.')}
      </Typography.Paragraph>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      {decision.suspended.length > 0 && suspendedText && (
        <Alert type="warning" showIcon role="status" message={suspendedText} style={{ marginBottom: 16 }} />
      )}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {decision.tenants.map((row) => {
          const recommended = row.tenantId === decision.recommendedTenantId;
          return (
            <li key={row.tenantId}>
              <Button
                block
                size="large"
                type={recommended ? 'primary' : 'default'}
                // Même habillage que le bouton de connexion : du blanc sur le vert client est illisible.
                className={recommended ? 'da-login-cta' : undefined}
                disabled={busy && busyId !== row.tenantId}
                loading={busyId === row.tenantId}
                onClick={() => void enter(row.tenantId)}
                style={{
                  height: 'auto',
                  minHeight: 56,
                  display: 'flex',
                  justifyContent: 'flex-start',
                  alignItems: 'center',
                  gap: 12,
                  padding: '8px 12px',
                  textAlign: 'start',
                }}
              >
                <span
                  aria-hidden
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flex: 'none',
                    width: 36,
                    height: 36,
                    borderRadius: 6,
                    background: 'rgba(0,0,0,0.08)',
                    fontWeight: 600,
                  }}
                >
                  {tenantInitials(row.name)}
                </span>
                <span style={{ flex: 1, minWidth: 0, display: 'grid', lineHeight: 1.3 }}>
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.name}</span>
                  <span style={{ fontSize: 12, opacity: 0.85 }}>
                    {row.lastUsedAt
                      ? t('Dernière utilisation : {date}', { date: format.dateTime(row.lastUsedAt) })
                      : t('Jamais utilisée')}
                  </span>
                </span>
              </Button>
            </li>
          );
        })}
        {decision.suspended.map((row) => (
          <li
            key={`s-${row.tenantId}`}
            aria-disabled
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              minHeight: 56,
              padding: '8px 12px',
              border: '1px dashed var(--ant-color-border)',
              borderRadius: 8,
              color: 'var(--ant-color-text-secondary)',
              background: 'var(--ant-color-fill-quaternary)',
            }}
          >
            <span aria-hidden style={{ width: 36, textAlign: 'center', fontWeight: 600 }}>
              {tenantInitials(row.name)}
            </span>
            <span style={{ display: 'grid', lineHeight: 1.3 }}>
              <span>{row.name}</span>
              <span style={{ fontSize: 12 }}>{t('Accès suspendu')}</span>
            </span>
          </li>
        ))}
      </ul>

      {decision.canOpenPlatform && (
        <Button
          block
          style={{ marginTop: 16 }}
          disabled={busy && busyId !== 'platform'}
          loading={busyId === 'platform'}
          onClick={() => void openPlatform()}
        >
          {t('Console exploitant')}
        </Button>
      )}
      <Button type="link" block style={{ marginTop: 8 }} disabled={busy} onClick={onCancel}>
        {t('Utiliser un autre compte')}
      </Button>
    </div>
  );
}
