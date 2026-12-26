'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button, Spin, Typography } from 'antd';
import { AccessDenied } from '../../components/AccessDenied';
import { Logo } from '../../components/BrandMark';
import { useNotify } from '../../components/feedback';
import { LanguageSwitcher } from '../../i18n/LanguageSwitcher';
import { useT } from '../../i18n/LocaleProvider';
import { openPlatformSession } from '../../lib/platform-api';
import { readSessionToken } from '../../lib/session';
import {
  canOpenPlatform,
  closeSession,
  openSession,
  operatorMustChangePwd,
  reloadInto,
} from '../../lib/tenant-session';
import { OperatorPasswordGate } from './OperatorPasswordGate';
import { CONSOLE_NAV, consoleAccess, isNavActive, type ConsoleAccess } from './platform-logic';

/**
 * Coque de la console exploitant. AuthShell rend la zone /platform nue pour une session
 * d'exploitant : c'est ici que vivent l'en-tête, la navigation, la langue et la déconnexion.
 *
 * Garde d'accès côté client (affichage seulement, l'API reste seule juge) : un jeton de tenant
 * n'affiche AUCUNE donnée, seulement « réservé aux exploitants » et, si le compte en a le droit,
 * un bouton d'ouverture de la console.
 */
export function PlatformShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const pathname = usePathname();
  // `null` : jeton pas encore lu (rendu serveur et première passe client identiques).
  const [access, setAccess] = useState<ConsoleAccess | null>(null);
  // Mot de passe à changer : bloque toute la console tant qu'il ne l'est pas (indicateur de session, hors cache tenant).
  const [mustChangePwd, setMustChangePwd] = useState<boolean | null>(null);

  useEffect(() => {
    setAccess(consoleAccess(readSessionToken(), canOpenPlatform()));
    setMustChangePwd(operatorMustChangePwd());
  }, [pathname]);

  if (access === null || mustChangePwd === null || access.kind === 'anonymous') {
    return (
      <div style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <Spin size="large" aria-label={t('Chargement…')} />
      </div>
    );
  }

  if (access.kind === 'denied') return <ConsoleDenied canOpen={access.canOpen} />;

  const signOut = () => {
    closeSession();
    reloadInto('/login');
  };

  if (mustChangePwd && access.kind === 'operator') {
    return <OperatorPasswordGate onDone={() => setMustChangePwd(false)} onSignOut={signOut} />;
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ant-color-bg-layout)' }}>
      <header
        style={{
          background: 'var(--ant-color-bg-container)',
          borderBottom: '1px solid var(--ant-color-border-secondary)',
          padding: '10px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px 24px',
        }}
      >
        <Link href="/platform/tenants" aria-label={t('Console exploitant')} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Logo height={26} />
          <Typography.Text strong>{t('Console exploitant')}</Typography.Text>
        </Link>
        <nav aria-label={t('Navigation de la console')} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, flex: '1 1 420px' }}>
          {CONSOLE_NAV.map((item) => {
            const active = isNavActive(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                style={{
                  padding: '6px 12px',
                  borderRadius: 4,
                  textDecoration: 'none',
                  fontWeight: active ? 600 : 400,
                  color: active ? '#FFFFFF' : 'var(--ant-color-text)',
                  background: active ? 'var(--ant-color-primary)' : 'transparent',
                }}
              >
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginInlineStart: 'auto' }}>
          <LanguageSwitcher />
          <Button onClick={signOut}>{t('Déconnexion')}</Button>
        </div>
      </header>
      <main id="main-content" style={{ maxWidth: 1280, margin: '0 auto', padding: '24px' }}>
        {children}
      </main>
    </div>
  );
}

/** Zone réservée : aucune donnée, et l'ouverture de la console pour un compte qui y a droit. */
function ConsoleDenied({ canOpen }: { canOpen: boolean }) {
  const { t } = useT();
  const notify = useNotify();
  const [busy, setBusy] = useState(false);

  const open = async () => {
    setBusy(true);
    try {
      const { accessToken, mustChangePwd } = await openPlatformSession();
      openSession(accessToken, { canOpenPlatform: true, operatorMustChangePwd: mustChangePwd === true });
      reloadInto('/platform');
    } catch (e) {
      notify.error(e, 'Ouverture de la console impossible.');
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: 24, display: 'grid', justifyItems: 'center', gap: 16 }}>
      <AccessDenied title={t('Cette zone est réservée aux exploitants de la plateforme.')} />
      {canOpen && (
        <Button type="primary" loading={busy} onClick={open}>
          {t('Ouvrir la console exploitant')}
        </Button>
      )}
    </div>
  );
}
