'use client';

import { useState } from 'react';
import { Alert, Button, Input, Typography } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { changeOperatorPassword } from '../../lib/platform-api';
import { clearOperatorMustChangePwd } from '../../lib/tenant-session';
import {
  OPERATOR_PWD_MAX,
  hasOperatorPasswordErrors,
  operatorPasswordErrorText,
  validateOperatorPassword,
} from './operator-password-logic';

/**
 * Écran bloquant : tant que le mot de passe de l'exploitant n'est pas changé, rien d'autre de la
 * console n'est monté. Les mots de passe restent dans l'état du composant, jamais dans un stockage.
 */
export function OperatorPasswordGate({ onDone, onSignOut }: { onDone: () => void; onSignOut: () => void }) {
  const { t } = useT();
  const notify = useNotify();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = validateOperatorPassword({ current, next, confirm }, t);

  const submit = async () => {
    setTouched(true);
    if (hasOperatorPasswordErrors(errors) || busy) return;
    setBusy(true);
    setError(null);
    try {
      await changeOperatorPassword(current, next);
      clearOperatorMustChangePwd();
      setCurrent('');
      setNext('');
      setConfirm('');
      notify.success(t('Mot de passe modifié.'));
      onDone();
    } catch (e) {
      setError(operatorPasswordErrorText(e, t));
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: 24 }}>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          void submit();
        }}
        style={{ width: '100%', maxWidth: 440, display: 'grid', gap: 16 }}
        aria-labelledby="operator-pwd-title"
      >
        <Typography.Title level={3} id="operator-pwd-title" style={{ margin: 0 }}>
          {t('Changez votre mot de passe')}
        </Typography.Title>
        <Alert
          type="warning"
          showIcon
          message={t('Votre mot de passe doit être changé avant d’utiliser la console exploitant.')}
        />
        {error && <Alert type="error" showIcon role="alert" message={error} />}
        <FormField label={t('Mot de passe actuel')} required error={touched ? errors.current : null}>
          <Input.Password autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </FormField>
        <FormField label={t('Nouveau mot de passe')} required error={touched ? errors.next : null}>
          <Input.Password
            autoComplete="new-password"
            maxLength={OPERATOR_PWD_MAX + 20}
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
        </FormField>
        <FormField label={t('Confirmer le nouveau mot de passe')} required error={touched ? errors.confirm : null}>
          <Input.Password autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </FormField>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <Button onClick={onSignOut} disabled={busy}>
            {t('Déconnexion')}
          </Button>
          <Button type="primary" htmlType="submit" loading={busy}>
            {t('Enregistrer')}
          </Button>
        </div>
      </form>
    </div>
  );
}
