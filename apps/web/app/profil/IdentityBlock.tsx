'use client';

import { useState } from 'react';
import { Alert, Button, Form, Input } from 'antd';
import { InfoCard } from '../components/InfoCard';
import { useNotify } from '../components/feedback';
import { useT } from '../i18n/LocaleProvider';
import { identityErrorMessage, isIdentityNotEditable, updateMyIdentity } from '../lib/account-api';
import { identityChanged, validateIdentity, type IdentityErrors } from './profil-logic';

/**
 * Prénom et nom modifiables (`PATCH /account/identity`). Si le serveur refuse (403
 * `IDENTITY_NOT_EDITABLE`), les champs passent en lecture seule avec l'explication.
 */
export function IdentityBlock({
  firstName,
  lastName,
  onSaved,
}: {
  firstName: string;
  lastName: string;
  onSaved: (next: { firstName: string; lastName: string; fullName: string }) => void;
}) {
  const { t } = useT();
  const notify = useNotify();
  const [values, setValues] = useState({ firstName, lastName });
  const [errors, setErrors] = useState<IdentityErrors>({});
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const found = validateIdentity(values, t);
    setErrors(found);
    setError(null);
    if (Object.keys(found).length > 0) return;
    if (!identityChanged({ firstName, lastName }, values)) return;
    setBusy(true);
    try {
      const saved = await updateMyIdentity(values.firstName, values.lastName);
      setValues({ firstName: saved.firstName, lastName: saved.lastName });
      onSaved(saved);
      notify.success(t('Identité mise à jour.'));
    } catch (e) {
      if (isIdentityNotEditable(e)) setLocked(true);
      else setError(identityErrorMessage(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <InfoCard icon="users" title={t('Modifier mon identité')}>
      {locked && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={t('Votre identité ne peut pas être modifiée ici. Contactez votre administrateur.')}
        />
      )}
      {error && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={error} />}
      <Form layout="vertical" onFinish={() => void submit()} requiredMark style={{ maxWidth: 460 }}>
        <Form.Item htmlFor="identity-first-name" label={t('Prénom')} validateStatus={errors.firstName ? 'error' : undefined} help={errors.firstName}>
          <Input
            id="identity-first-name"
            value={values.firstName}
            onChange={(e) => setValues((v) => ({ ...v, firstName: e.target.value }))}
            readOnly={locked}
            maxLength={50}
            autoComplete="given-name"
          />
        </Form.Item>
        <Form.Item htmlFor="identity-last-name" label={t('Nom de famille')} validateStatus={errors.lastName ? 'error' : undefined} help={errors.lastName}>
          <Input
            id="identity-last-name"
            value={values.lastName}
            onChange={(e) => setValues((v) => ({ ...v, lastName: e.target.value }))}
            readOnly={locked}
            maxLength={50}
            autoComplete="family-name"
          />
        </Form.Item>
        {!locked && (
          <Button type="primary" htmlType="submit" loading={busy}>
            {t('Enregistrer')}
          </Button>
        )}
      </Form>
    </InfoCard>
  );
}
