'use client';

import { useState } from 'react';
import { Alert, Button, Form, Input, Typography } from 'antd';
import { InfoCard } from '../components/InfoCard';
import { useT } from '../i18n/LocaleProvider';
import { emailProofErrorMessage, requestEmailProof } from '../lib/account-api';
import { emailProofNotice, validateEmailProof, type EmailProofErrors } from './profil-logic';

/**
 * « Prouver mon adresse e-mail » (identifiant libre) : adresse + mot de passe actuel. La réponse
 * est toujours la même : rien n'indique si l'adresse existe déjà ailleurs.
 */
export function EmailProofBlock() {
  const { t, tn } = useT();
  const [values, setValues] = useState({ email: '', currentPassword: '' });
  const [errors, setErrors] = useState<EmailProofErrors>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const found = validateEmailProof(values, t);
    setErrors(found);
    setError(null);
    setNotice(null);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const raw = await requestEmailProof(values.email, values.currentPassword);
      const text = emailProofNotice(raw, t);
      if (text) {
        setNotice(text);
        setValues((v) => ({ ...v, currentPassword: '' }));
      } else {
        setError(emailProofErrorMessage(null, t, tn));
      }
    } catch (e) {
      setError(emailProofErrorMessage(e, t, tn));
      setValues((v) => ({ ...v, currentPassword: '' }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <InfoCard icon="mail" title={t('Prouver mon adresse e-mail')}>
      <Typography.Paragraph type="secondary">
        {t('Votre identifiant n’est pas une adresse e-mail. Saisissez la vôtre : un lien de confirmation vous sera envoyé.')}
      </Typography.Paragraph>
      {notice && <Alert type="success" showIcon style={{ marginBottom: 12 }} message={notice} />}
      {error && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={error} />}
      <Form layout="vertical" onFinish={() => void submit()} requiredMark style={{ maxWidth: 460 }}>
        <Form.Item htmlFor="email-proof-email" label={t('Adresse e-mail')} validateStatus={errors.email ? 'error' : undefined} help={errors.email}>
          <Input
            id="email-proof-email"
            type="email"
            value={values.email}
            onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
            autoComplete="email"
            maxLength={200}
          />
        </Form.Item>
        <Form.Item
          htmlFor="email-proof-password"
          label={t('Mot de passe actuel')}
          validateStatus={errors.currentPassword ? 'error' : undefined}
          help={errors.currentPassword}
        >
          <Input.Password
            id="email-proof-password"
            value={values.currentPassword}
            onChange={(e) => setValues((v) => ({ ...v, currentPassword: e.target.value }))}
            autoComplete="current-password"
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={busy}>
          {t('Envoyer le lien de confirmation')}
        </Button>
      </Form>
    </InfoCard>
  );
}
