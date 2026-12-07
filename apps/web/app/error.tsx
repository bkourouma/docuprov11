'use client';

import { Button, Space, Typography } from 'antd';
import { EmptyState } from './components/EmptyState';
import { LinkButton } from './components/LinkButton';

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
  return (
    <div role="alert">
      <EmptyState
        icon="alert"
        title="Cet écran n’a pas pu s’afficher"
        action={
          <Space direction="vertical" size={12} align="center">
            <Space wrap>
              <Button type="primary" onClick={reset}>
                Réessayer
              </Button>
              <LinkButton href="/dashboards">Retour à l’accueil</LinkButton>
            </Space>
            {error.digest && (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Référence : {error.digest}
              </Typography.Text>
            )}
          </Space>
        }
      />
    </div>
  );
}
