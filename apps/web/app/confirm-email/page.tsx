'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Result, Spin } from 'antd';
import { PublicShell } from '../components/PublicShell';
import { useT } from '../i18n/LocaleProvider';
import { confirmEmailProof, createOnceGuard, takeLinkToken } from '../lib/account-api';
import { readSessionToken } from '../lib/session';
import {
  exitPath,
  stateFromConfirmation,
  stateFromConfirmationError,
  type ConfirmState,
} from './confirm-email-logic';

export default function ConfirmEmailPage() {
  const { t } = useT();
  const [state, setState] = useState<ConfirmState>({ kind: 'loading' });
  const [exit, setExit] = useState<'/' | '/login'>('/login');
  const tokenRef = useRef<string | null>(null);
  // Le mode strict exécute l'effet deux fois : le lien ne doit être consommé qu'une fois.
  const once = useRef<ReturnType<typeof createOnceGuard> | null>(null);

  const confirm = useCallback((value: string) => {
    setState({ kind: 'loading' });
    confirmEmailProof(value)
      .then((raw) => setState(stateFromConfirmation(raw)))
      .catch((e: unknown) => setState(stateFromConfirmationError(e)));
  }, []);

  useEffect(() => {
    once.current ??= createOnceGuard();
    once.current(() => {
      // Lecture seule : le jeton de session n'est jamais envoyé avec cette requête publique.
      setExit(exitPath(readSessionToken()));
      const value = takeLinkToken(window);
      tokenRef.current = value;
      if (value === null) setState({ kind: 'failed' });
      else confirm(value);
    });
  }, [confirm]);

  const exitLabel = exit === '/' ? t('Aller à l’accueil') : t('Aller à la connexion');

  return (
    <PublicShell title={t('Confirmation de l’adresse e-mail')}>
      {state.kind === 'loading' && (
        <div role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 120 }}>
          <Spin tip={t('Confirmation en cours…')}>
            <div style={{ padding: 32 }} />
          </Spin>
        </div>
      )}
      {state.kind === 'success' && (
        <Result
          status="success"
          title={t('Votre adresse e-mail est confirmée.')}
          subTitle={t('Pour vous connecter, utilisez désormais cette adresse e-mail à la place de votre identifiant.')}
          extra={
            <Button type="primary" href={exit}>
              {exitLabel}
            </Button>
          }
        />
      )}
      {state.kind === 'failed' && (
        <Result
          status="warning"
          title={t('Cette adresse n’a pas pu être confirmée. Demandez un nouveau lien depuis votre profil.')}
          extra={<a href={exit}>{exitLabel}</a>}
        />
      )}
      {state.kind === 'unavailable' && (
        <Result
          status="error"
          title={t('Le service ne répond pas. Réessayez dans un instant.')}
          extra={
            <Button type="primary" onClick={() => tokenRef.current && confirm(tokenRef.current)}>
              {t('Réessayer')}
            </Button>
          }
        />
      )}
    </PublicShell>
  );
}
