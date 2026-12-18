'use client';

import { useState } from 'react';
import { Alert, Button, Checkbox, Input, Modal } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { useT } from '../../i18n/LocaleProvider';
import { ErrorPanel } from './ErrorPanel';
import { REASON_MAX, validateReason } from './platform-logic';

export type TransitionKind = 'suspend' | 'reactivate';

/**
 * Suspension ou réactivation d'un tenant : motif obligatoire (3 à 1000 caractères, compteur) et
 * confirmation explicite. À monter seulement quand la fenêtre doit s'ouvrir (l'état se réinitialise
 * à chaque ouverture). `onSubmit` rejette en cas d'échec : l'erreur est dite dans la fenêtre.
 */
export function ReasonModal({
  kind,
  tenantName,
  onCancel,
  onSubmit,
}: {
  kind: TransitionKind;
  tenantName: string;
  onCancel: () => void;
  onSubmit: (reason: string) => Promise<void>;
}) {
  const { t, format } = useT();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const suspend = kind === 'suspend';
  const check = validateReason(reason);
  const showError = (touched || check.length > 0) && check.error !== null;
  const canSubmit = check.error === null && (!suspend || confirmed) && !busy;

  const submit = async () => {
    setTouched(true);
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit(check.value);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={suspend ? t('Suspendre ce tenant') : t('Réactiver ce tenant')}
      onCancel={busy ? undefined : onCancel}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={busy}>
          {t('Annuler')}
        </Button>,
        <Button key="ok" type="primary" danger={suspend} loading={busy} disabled={!canSubmit} onClick={submit}>
          {suspend ? t('Suspendre l’accès') : t('Réactiver l’accès')}
        </Button>,
      ]}
    >
      <Alert
        type={suspend ? 'warning' : 'info'}
        showIcon
        style={{ marginBottom: 16 }}
        message={
          suspend
            ? t('L’accès de tous les collaborateurs de « {nom} » sera coupé en moins d’une minute.', {
                nom: tenantName,
              })
            : t('L’accès des collaborateurs de « {nom} » sera rétabli.', { nom: tenantName })
        }
      />
      <FormField
        label={t('Motif')}
        required
        error={showError && check.error ? t(check.error) : undefined}
        help={t('{n} / {max} caractères', { n: format.number(check.length), max: format.number(REASON_MAX) })}
      >
        <Input.TextArea
          value={reason}
          rows={4}
          onChange={(e) => setReason(e.target.value)}
          onBlur={() => setTouched(true)}
          autoFocus
        />
      </FormField>
      {suspend && (
        <Checkbox checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} style={{ marginTop: 8 }}>
          {t('Je confirme la suspension de l’accès de tous les collaborateurs.')}
        </Checkbox>
      )}
      {error !== null && (
        <div style={{ marginTop: 16 }}>
          <ErrorPanel error={error} fallback="Opération impossible. Réessayez." />
        </div>
      )}
    </Modal>
  );
}
