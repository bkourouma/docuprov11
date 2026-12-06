'use client';

import { useState } from 'react';
import { Button, Typography } from 'antd';
import { useNotify } from '../../components/feedback';
import { StateMark, type MarkTone } from '../../components/StateMark';
import { icons, iconDefaults } from '../../theme/icons';
import { space as spacing } from '../../theme/tokens';
import {
  OAUTH_STATUS_LABELS,
  formatDateTime,
  oauthButtonLabel,
  oauthScopesHelp,
  oauthStatus,
  startOAuthAuthorization,
  type GedConnectorTypeInfo,
  type GedConnectorView,
  type OAuthStatus,
} from '../../lib/connecteurs';

const OAUTH_TONE: Record<Exclude<OAuthStatus, 'not_applicable'>, MarkTone> = {
  missing: 'neutral',
  expired: 'danger',
  expiring: 'warning',
  authorized: 'success',
};

/** Marque d'état d'autorisation : le sens est porté par le texte, pas par la seule couleur. */
export function OAuthStatusTag({ status }: { status: OAuthStatus }) {
  if (status === 'not_applicable') return null;
  const alert = status === 'expired' || status === 'expiring';
  const Glyph = alert ? icons.alert : status === 'authorized' ? icons.check : null;
  return (
    <StateMark
      tone={OAUTH_TONE[status]}
      icon={Glyph ? <Glyph size={iconDefaults.size} aria-hidden style={{ flex: 'none' }} /> : undefined}
    >
      {OAUTH_STATUS_LABELS[status]}
    </StateMark>
  );
}

/**
 * Démarre l'autorisation OAuth d'un connecteur : appelle l'API puis redirige le navigateur (rien
 * n'est stocké). Partagé par le bouton de la fiche et l'entrée du menu « Plus » de la liste.
 * `label` est `null` pour un type sans OAuth.
 */
export function useOAuthAuthorize(
  connector: GedConnectorView,
  typeInfo: GedConnectorTypeInfo | undefined,
) {
  const notify = useNotify();
  const [loading, setLoading] = useState(false);
  const oauth = typeInfo?.oauth;
  const label = oauth ? oauthButtonLabel(oauth, oauthStatus(connector, typeInfo)) : null;

  const run = async () => {
    setLoading(true);
    try {
      await startOAuthAuthorization(connector.gedSourceConnectorId);
      // La page est quittée : on laisse l'état de chargement jusqu'au changement de page.
    } catch (e) {
      notify.error(e, 'Autorisation impossible');
      setLoading(false);
    }
  };
  return { label, loading, run };
}

/**
 * Bouton « Autoriser avec Google / Microsoft ». N'est rendu que pour un type disposant d'OAuth.
 * Au clic : démarre l'autorisation côté API puis redirige le navigateur (rien n'est stocké).
 */
export function OAuthAuthorizeButton({
  connector,
  typeInfo,
  size,
  type,
}: {
  connector: GedConnectorView;
  typeInfo: GedConnectorTypeInfo | undefined;
  size?: 'small' | 'middle';
  type?: 'primary' | 'default';
}) {
  const { label, loading, run } = useOAuthAuthorize(connector, typeInfo);
  if (!label) return null;
  const Go = icons.arrowRight;

  return (
    <Button
      size={size}
      type={type}
      icon={<Go size={iconDefaults.size} />}
      loading={loading}
      aria-label={`${label} — ${connector.label}`}
      onClick={() => void run()}
    >
      {label}
    </Button>
  );
}

/** Bloc d'état pour la fiche : marque, date d'expiration et périmètres demandés (lecture seule). */
export function OAuthSummary({
  connector,
  typeInfo,
}: {
  connector: GedConnectorView;
  typeInfo: GedConnectorTypeInfo | undefined;
}) {
  if (!typeInfo?.oauth) return null;
  const status = oauthStatus(connector, typeInfo);
  const expires = formatDateTime(connector.credentialsExpiresAt);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: spacing.xs }}>
      <span style={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md }}>
        <OAuthStatusTag status={status} />
        {expires && (
          <Typography.Text type="secondary">
            {status === 'expired' ? 'Expirée le ' : 'Expire le '}
            {expires}
          </Typography.Text>
        )}
      </span>
      <Typography.Text type="secondary">{oauthScopesHelp(typeInfo.oauth)}</Typography.Text>
    </div>
  );
}
