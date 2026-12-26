'use client';

import { useState } from 'react';
import { Alert, Button, Checkbox, Input, Modal, Typography } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import {
  acknowledgeReveal,
  canCloseReveal,
  closeReveal,
  copyText,
  type PasswordReveal,
} from './platform-logic';

/**
 * Mot de passe provisoire montré UNE SEULE fois. Le mot de passe ne vit que dans `reveal`
 * (état du parent) : la fermeture le retire (`closeReveal`). Il n'est écrit ni dans un stockage,
 * ni dans l'URL, ni dans un journal. La fenêtre ne se ferme qu'après « j'ai noté le mot de passe ».
 */
export function PasswordRevealModal({
  reveal,
  onChange,
}: {
  reveal: PasswordReveal;
  onChange: (next: PasswordReveal) => void;
}) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const open = reveal.password !== null;

  const copy = async () => {
    if (reveal.password === null) return;
    const ok = await copyText(reveal.password, navigator.clipboard);
    setCopied(ok);
    setCopyFailed(!ok);
  };

  const close = () => {
    setCopied(false);
    setCopyFailed(false);
    onChange(closeReveal(reveal));
  };

  return (
    <Modal
      open={open}
      title={t('Mot de passe provisoire')}
      closable={false}
      maskClosable={false}
      keyboard={false}
      destroyOnHidden
      footer={
        <Button type="primary" disabled={!canCloseReveal(reveal)} onClick={close}>
          {t('Fermer')}
        </Button>
      }
    >
      <Alert
        type="warning"
        showIcon
        message={t('Ce mot de passe ne sera plus jamais affiché. Transmettez-le par un canal sûr.')}
        style={{ marginBottom: 16 }}
      />
      {reveal.login && (
        <p style={{ marginBottom: 12 }}>
          <Typography.Text type="secondary">{t('Identifiant')}</Typography.Text>{' '}
          <Typography.Text strong code>
            {reveal.login}
          </Typography.Text>
        </p>
      )}
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <Input
          readOnly
          value={reveal.password ?? ''}
          aria-label={t('Mot de passe provisoire')}
          autoComplete="off"
          style={{ fontFamily: 'var(--font-geist-mono, monospace)', direction: 'ltr' }}
        />
        <Button onClick={copy}>{t('Copier le mot de passe')}</Button>
      </div>
      <div aria-live="polite" style={{ minHeight: 22, marginBottom: 12 }}>
        {copied && <Typography.Text type="success">{t('Mot de passe copié.')}</Typography.Text>}
        {copyFailed && (
          <Typography.Text type="danger">
            {t('La copie automatique a échoué. Sélectionnez le mot de passe et copiez-le à la main.')}
          </Typography.Text>
        )}
      </div>
      <Checkbox
        checked={reveal.acknowledged}
        onChange={(e) => onChange(acknowledgeReveal(reveal, e.target.checked))}
      >
        {t('J’ai noté le mot de passe')}
      </Checkbox>
      <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
        {t('La personne devra le changer à sa première connexion.')}
      </Typography.Paragraph>
    </Modal>
  );
}
