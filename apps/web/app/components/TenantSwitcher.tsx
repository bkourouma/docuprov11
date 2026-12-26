'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Dropdown, Spin, theme, type MenuProps } from 'antd';
import { switcherView } from '../lib/account-api';
import { ApiError } from '../lib/api';
import { getAccountTenants, type AccountTenants } from '../lib/login-api';
import { switchFailureMessage } from '../lib/login-errors';
import { openPlatformConsole, switchToTenant } from '../lib/login-switch';
import { tenantInitials } from '../lib/login-flow';
import { icons } from '../theme/icons';
import { useT } from '../i18n/LocaleProvider';
import { useNotify } from './feedback';

/**
 * Changement d'organisation / ouverture de la console exploitant depuis la coque. Un changement
 * purge l'état de l'ancienne session puis recharge le document (voir `lib/login-switch.ts`) ;
 * en cas de refus, un avis traduit par code est affiché et la session en place est conservée.
 */
export function useSessionSwitch() {
  const { t } = useT();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true);
      try {
        await action();
        // Succès : le document se recharge, l'état reste « occupé » jusque-là.
      } catch (e) {
        setBusy(false);
        const failure = e instanceof ApiError ? e : new ApiError(0);
        notify.warning(
          switchFailureMessage(
            failure,
            t('Impossible de changer d’organisation pour le moment. Réessayez.'),
            t,
            { duringSelection: false },
          ),
        );
      }
    },
    [notify, t],
  );

  return {
    busy,
    switchTo: (tenantId: number) => run(() => switchToTenant(tenantId)),
    openPlatform: () => run(() => openPlatformConsole()),
  };
}

/** Liste des organisations du compte (`GET /auth/tenants`), chargée une fois quand `enabled`. */
function useAccountTenants(enabled: boolean) {
  const [data, setData] = useState<AccountTenants | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    getAccountTenants(ctrl.signal)
      .then((d) => {
        setData(d);
        setFailed(false);
      })
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setFailed(true);
        void e;
      });
    return () => ctrl.abort();
  }, [enabled, attempt]);
  const retry = () => {
    setFailed(false);
    setAttempt((n) => n + 1);
  };
  return { data, failed, retry };
}

/** Pastille aux initiales de l'organisation (aucune route ne sert le logo d'une autre organisation). */
function TenantBadge({ name, size = 22, className }: { name: string; size?: number; className?: string }) {
  const { token } = theme.useToken();
  return (
    <span
      aria-hidden
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: 'none',
        width: size,
        height: size,
        borderRadius: token.borderRadiusSM,
        background: token.colorFillSecondary,
        color: token.colorText,
        fontSize: Math.round(size * 0.46),
        fontWeight: 600,
      }}
    >
      {tenantInitials(name)}
    </span>
  );
}

/**
 * Sélecteur d'organisation, affiché seulement pour un compte multi-tenant.
 * - `bar` : bouton de la barre du haut (poste de bureau) ouvrant la liste ;
 * - `list` : liste en ligne, dans le menu utilisateur (mobile).
 * Les organisations suspendues sont listées en grisé, non sélectionnables.
 */
export function TenantSwitcher({
  variant,
  currentName,
}: {
  variant: 'bar' | 'list';
  currentName: string;
}) {
  const { t, dir } = useT();
  const { token } = theme.useToken();
  const { data, failed, retry } = useAccountTenants(true);
  const { busy, switchTo } = useSessionSwitch();

  const view = switcherView(data, failed);
  if (view === 'hidden') return null;

  if (view === 'failed') {
    const failure = t('La liste des organisations n’a pas pu être chargée.');
    return variant === 'list' ? (
      <div role="alert" style={{ padding: '4px 16px 8px', fontSize: 12 }}>
        <div style={{ marginBottom: 4 }}>{failure}</div>
        <Button size="small" onClick={retry}>
          {t('Réessayer')}
        </Button>
      </div>
    ) : (
      <Button
        type="text"
        onClick={retry}
        title={`${failure} ${t('Réessayer')}`}
        aria-label={`${currentName}. ${failure} ${t('Réessayer')}`}
        style={{ maxWidth: 240 }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentName}</span>
        <icons.alert size={14} strokeWidth={1.75} />
      </Button>
    );
  }

  const suspended = data?.suspendedTenants ?? [];

  if (variant === 'list') {
    return (
      <div role="group" aria-label={t('Changer d’organisation')} style={{ padding: '4px 8px 8px' }}>
        <div style={{ padding: '4px 8px', fontSize: 12, color: token.colorTextSecondary }}>
          {t('Organisations')}
        </div>
        {!data && <Spin size="small" style={{ margin: '4px 8px' }} />}
        {data?.tenants.map((row) => (
          <button
            key={row.tenantId}
            type="button"
            disabled={row.current || busy}
            aria-current={row.current ? 'true' : undefined}
            onClick={() => void switchTo(row.tenantId)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              width: '100%',
              minHeight: 44,
              padding: '4px 8px',
              border: 'none',
              borderRadius: token.borderRadius,
              background: row.current ? token.colorFillTertiary : 'transparent',
              color: token.colorText,
              textAlign: 'start',
              cursor: row.current || busy ? 'default' : 'pointer',
              fontFamily: 'inherit',
            }}
          >
            <TenantBadge name={row.name} />
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{row.name}</span>
            {row.current && <icons.check size={16} strokeWidth={1.75} aria-label={t('Organisation courante')} />}
          </button>
        ))}
        {suspended.map((s) => (
          <div
            key={s.tenantId}
            aria-disabled
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '4px 8px',
              minHeight: 44,
              color: token.colorTextSecondary,
            }}
          >
            <TenantBadge name={s.name} />
            <span style={{ flex: 1, minWidth: 0 }}>
              {s.name}
              <span style={{ display: 'block', fontSize: 12 }}>{t('Accès suspendu')}</span>
            </span>
          </div>
        ))}
      </div>
    );
  }

  const items: MenuProps['items'] = [
    ...(data?.tenants ?? []).map((row) => ({
      key: `t-${row.tenantId}`,
      disabled: row.current || busy,
      icon: <TenantBadge name={row.name} size={20} />,
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {row.name}
          {row.current && <icons.check size={14} strokeWidth={1.75} aria-label={t('Organisation courante')} />}
        </span>
      ),
      onClick: () => void switchTo(row.tenantId),
    })),
    ...suspended.map((s) => ({
      key: `s-${s.tenantId}`,
      disabled: true,
      icon: <TenantBadge name={s.name} size={20} />,
      label: (
        <span>
          {s.name} · {t('Accès suspendu')}
        </span>
      ),
    })),
  ];

  return (
    <Dropdown
      menu={{ items }}
      trigger={['click']}
      placement={dir === 'rtl' ? 'bottomLeft' : 'bottomRight'}
      disabled={!data}
    >
      <Button
        type="text"
        loading={busy}
        aria-label={t('Changer d’organisation : {name}', { name: currentName })}
        icon={<icons.archive size={16} strokeWidth={1.75} />}
        style={{ maxWidth: 240 }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentName}</span>
        <icons.chevronDown size={14} strokeWidth={1.75} />
      </Button>
    </Dropdown>
  );
}
