'use client';

import { EmptyState } from './components/EmptyState';
import { LinkButton } from './components/LinkButton';

/** Adresse inconnue : on le dit simplement et on ramène à l'accueil. */
export default function NotFound() {
  return (
    <EmptyState
      icon="search"
      title="Cette page n’existe pas"
      action={<LinkButton href="/dashboards">Retour à l’accueil</LinkButton>}
    />
  );
}
