'use client';

import type { ReactNode } from 'react';
import { Typography } from 'antd';
import { Logo } from './BrandMark';
import { usePageTitle } from './usePageTitle';
import { LanguageSwitcher } from '../i18n/LanguageSwitcher';

/**
 * Cadre commun des pages publiques (liens d'e-mail : invitation, réinitialisation, confirmation) :
 * la marque, une carte centrée, le sélecteur de langue. Aucune coque d'application : ces pages
 * s'ouvrent sans session. Mêmes styles de carte que l'écran de connexion (`da-login-card`), sans
 * le panneau de marque.
 */
export function PublicShell({
  title,
  subtitle,
  children,
}: {
  /** Titre de la carte (et de l'onglet). */
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  usePageTitle(title);
  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '32px 16px',
        background: 'var(--ant-color-bg-layout, #f5f5f5)',
      }}
    >
      <div style={{ position: 'absolute', top: 16, insetInlineEnd: 16, zIndex: 2 }}>
        <LanguageSwitcher />
      </div>
      <main style={{ width: '100%', maxWidth: 440 }}>
        <div style={{ marginBottom: 20, display: 'flex', justifyContent: 'center' }}>
          <Logo height={36} />
        </div>
        <div
          className="da-login-card"
          style={{ padding: '28px 28px 24px', background: 'var(--ant-color-bg-container, #fff)' }}
        >
          <Typography.Title level={3} className="da-display" style={{ marginBottom: subtitle ? 4 : 20 }}>
            {title}
          </Typography.Title>
          {subtitle && (
            <Typography.Paragraph style={{ color: 'var(--ant-color-text-secondary)', marginBottom: 20 }}>
              {subtitle}
            </Typography.Paragraph>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}
