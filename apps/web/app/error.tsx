'use client';

import { Button, Space, Typography } from 'antd';
import { EmptyState } from './components/EmptyState';
import { LinkButton } from './components/LinkButton';
import { useT } from './i18n/LocaleProvider';

/**
 * Erreur imprévue d'un écran : le menu reste en place (cette frontière est dans AuthShell),
 * seul le contenu est remplacé. Le message technique n'est jamais montré ; la référence
 * (`digest`) sert seulement à retrouver l'incident côté serveur.
 */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t } = useT();
  return (
    <div role="alert">
      <EmptyState
        icon="alert"
        title={t('Cet écran n’a pas pu s’afficher')}
        action={
          <Space direction="vertical" size={12} align="center">
            <Space wrap>
              <Button type="primary" onClick={reset}>
                {t('Réessayer')}
              </Button>
              <LinkButton href="/dashboards">{t('Retour à l’accueil')}</LinkButton>
            </Space>
            {error.digest && (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {t('Référence : {digest}', { digest: error.digest })}
              </Typography.Text>
            )}
          </Space>
        }
      />
    </div>
  );
}
