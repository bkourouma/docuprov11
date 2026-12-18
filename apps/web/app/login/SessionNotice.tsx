'use client';

import { useEffect, useState } from 'react';
import { Alert } from 'antd';
import { parseLoginParams, parseLoginReason, type SessionReason } from '../lib/session';
import { sessionNoticeFor } from '../lib/login-errors';
import { useT } from '../i18n/LocaleProvider';

/**
 * Avis de l'écran de connexion quand on y revient par `/login?expired=1` (voir
 * `handleSessionExpired`) : « session expirée », ou le motif précis (`?reason=`, liste blanche) :
 * session fermée, compte désactivé, organisation suspendue, accès à l'organisation désactivé.
 * Lit la requête côté client après l'hydratation : pas de `useSearchParams`, donc pas de
 * contrainte de rendu statique.
 *
 * @example <SessionNotice />
 */
export function SessionNotice() {
  const { t } = useT();
  const [state, setState] = useState<{ expired: boolean; reason: SessionReason | null }>({
    expired: false,
    reason: null,
  });
  useEffect(() => {
    const search = window.location.search;
    setState({ expired: parseLoginParams(search).expired, reason: parseLoginReason(search) });
  }, []);
  const notice = sessionNoticeFor(state.expired, state.reason);
  if (!notice) return null;
  return (
    <Alert
      type={notice.type}
      showIcon
      role="status"
      message={t(notice.title)}
      description={t(notice.description)}
      style={{ marginBottom: 16 }}
    />
  );
}
