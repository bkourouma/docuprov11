'use client';

import { Button } from 'antd';
import { EmptyState } from './components/EmptyState';

/** Adresse inconnue : on le dit simplement et on ramène à l'accueil. */
export default function NotFound() {
  return (
    <EmptyState
      icon="search"
      title="Cette page n’existe pas"
      action={<Button href="/dashboards">Retour à l’accueil</Button>}
    />
  );
}
