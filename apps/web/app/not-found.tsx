'use client';

import { EmptyState } from './components/EmptyState';
import { LinkButton } from './components/LinkButton';
import { useT } from './i18n/LocaleProvider';

/** Adresse inconnue : on le dit simplement et on ramène à l'accueil. */
export default function NotFound() {
  const { t } = useT();
  return (
    <EmptyState
      icon="search"
      title={t('Cette page n’existe pas')}
      action={<LinkButton href="/dashboards">{t('Retour à l’accueil')}</LinkButton>}
    />
  );
}
