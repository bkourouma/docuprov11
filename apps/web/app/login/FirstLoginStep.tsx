'use client';

import { useState } from 'react';
import { Alert, Button, Form, Input, Typography } from 'antd';
import { errorMessage } from '../lib/api';
import { useT } from '../i18n/LocaleProvider';
import { changeProvisionalPassword } from './first-login';
import { newPasswordError } from '../lib/account-api';

interface FirstLoginForm {
  newPassword: string;
  confirmPassword: string;
}

/**
 * Étape imposée avant l'entrée d'un compte `mustChangePwd`. Le mot de passe provisoire vient d'être
 * saisi et accepté : on ne le redemande pas.
 */
export function FirstLoginStep({
  accessToken,
  provisionalPassword,
  onDone,
  onCancel,
}: {
  accessToken: string;
  provisionalPassword: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { t } = useT();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFinish = async (values: FirstLoginForm) => {
    setSaving(true);
    setError(null);
    try {
      await changeProvisionalPassword(accessToken, provisionalPassword, values.newPassword);
      onDone();
    } catch (e) {
      setError(errorMessage(e, t('Modification impossible.'), t));
      setSaving(false);
    }
  };

  return (
    <>
      <Typography.Title level={3} className="da-display" style={{ marginBottom: 4 }}>
        {t('Changez votre mot de passe')}
      </Typography.Title>
      <Typography.Paragraph style={{ color: '#313131', marginBottom: 24 }}>
        {t('Ce mot de passe a été attribué par un administrateur. Choisissez un mot de passe personnel pour continuer.')}
      </Typography.Paragraph>

      {error && <Alert type="error" showIcon role="alert" message={error} style={{ marginBottom: 16 }} />}

      <Form<FirstLoginForm> layout="vertical" onFinish={(v) => void onFinish(v)} requiredMark={false}>
        <Form.Item
          name="newPassword"
          label={t('Nouveau mot de passe')}
          rules={[
            { required: true, message: t('Le nouveau mot de passe est obligatoire') },
            {
              validator: (_, value: string | undefined) => {
                const problem = newPasswordError(value, t, { provisional: provisionalPassword });
                return problem ? Promise.reject(new Error(problem)) : Promise.resolve();
              },
            },
          ]}
        >
          <Input.Password autoFocus autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label={t('Confirmer le nouveau mot de passe')}
          dependencies={['newPassword']}
          rules={[
            { required: true, message: t('Confirmez le nouveau mot de passe.') },
            ({ getFieldValue }) => ({
              validator: (_, value: string | undefined) =>
                !value || getFieldValue('newPassword') === value
                  ? Promise.resolve()
                  : Promise.reject(new Error(t('Les deux saisies diffèrent'))),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={saving} className="da-login-cta" style={{ marginTop: 4 }}>
          {t('Valider et continuer')}
        </Button>
        <Button type="link" block style={{ marginTop: 8 }} disabled={saving} onClick={onCancel}>
          {t('Utiliser un autre compte')}
        </Button>
      </Form>
    </>
  );
}
