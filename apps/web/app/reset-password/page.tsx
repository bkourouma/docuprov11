'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Input, Result, Spin } from 'antd';
import { PublicShell } from '../components/PublicShell';
import { useT } from '../i18n/LocaleProvider';
import {
  confirmPasswordReset,
  createOnceGuard,
  inspectPasswordReset,
  resetErrorMessage,
  takeLinkToken,
} from '../lib/account-api';
import {
  isLinkGone,
  isResetDone,
  stateFromInspection,
  stateFromInspectionError,
  validateReset,
  type ResetErrors,
  type ResetState,
} from './reset-password-logic';

export default function ResetPasswordPage() {
  const { t, tn } = useT();
  const [state, setState] = useState<ResetState>({ kind: 'loading' });
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errors, setErrors] = useState<ResetErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const once = useRef<ReturnType<typeof createOnceGuard> | null>(null);

  const inspect = useCallback((value: string) => {
    setState({ kind: 'loading' });
    inspectPasswordReset(value)
      .then((raw) => setState(stateFromInspection(raw)))
      .catch((e: unknown) => setState(stateFromInspectionError(e)));
  }, []);

  useEffect(() => {
    once.current ??= createOnceGuard();
    once.current(() => {
      const value = takeLinkToken(window);
      setToken(value);
      if (value === null) setState({ kind: 'invalid' });
      else inspect(value);
    });
  }, [inspect]);

  const submit = async () => {
    if (busyRef.current || token === null) return;
    const found = validateReset(password, confirmation, t);
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length > 0) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const raw = await confirmPasswordReset(token, password);
      if (isResetDone(raw)) {
        setPassword('');
        setConfirmation('');
        setState({ kind: 'done' });
      } else {
        setSubmitError(resetErrorMessage(null, t, tn));
      }
    } catch (e) {
      if (isLinkGone(e)) setState({ kind: 'invalid' });
      else setSubmitError(resetErrorMessage(e, t, tn));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <PublicShell title={t('Nouveau mot de passe')}>
      {state.kind === 'loading' && (
        <div role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 120 }}>
          <Spin tip={t('Vérification du lien…')}>
            <div style={{ padding: 32 }} />
          </Spin>
        </div>
      )}
      {state.kind === 'invalid' && (
        <Result
          status="warning"
          title={t('Ce lien n’est plus valable. Demandez une nouvelle réinitialisation.')}
          extra={<a href="/login">{t('Aller à la connexion')}</a>}
        />
      )}
      {state.kind === 'unavailable' && (
        <Result
          status="error"
          title={t('Le service ne répond pas. Réessayez dans un instant.')}
          extra={
            <Button type="primary" onClick={() => token && inspect(token)}>
              {t('Réessayer')}
            </Button>
          }
        />
      )}
      {state.kind === 'done' && (
        <Result
          status="success"
          title={t('Votre mot de passe a été modifié.')}
          extra={
            <Button type="primary" href="/login">
              {t('Aller à la connexion')}
            </Button>
          }
        />
      )}
      {state.kind === 'form' && (
        <>
          {submitError && <Alert type="error" showIcon message={submitError} style={{ marginBottom: 16 }} />}
          <Form layout="vertical" onFinish={() => void submit()} requiredMark={false} autoComplete="off">
            <Form.Item
              htmlFor="reset-password-new"
              label={t('Nouveau mot de passe')}
              validateStatus={errors.password ? 'error' : undefined}
              help={errors.password}
            >
              <Input.Password
                id="reset-password-new"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                autoFocus
              />
            </Form.Item>
            <Form.Item
              htmlFor="reset-password-confirm"
              label={t('Confirmer le nouveau mot de passe')}
              validateStatus={errors.confirmation ? 'error' : undefined}
              help={errors.confirmation}
            >
              <Input.Password
                id="reset-password-confirm"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                autoComplete="new-password"
              />
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={busy}>
              {t('Enregistrer le mot de passe')}
            </Button>
          </Form>
        </>
      )}
    </PublicShell>
  );
}
