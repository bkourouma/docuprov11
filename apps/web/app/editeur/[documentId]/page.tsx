'use client';

import { useParams, useRouter } from 'next/navigation';
import { Button, Card } from 'antd';
import { EditorShell } from '../../components/editeur/EditorShell';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';
import { goBackOr } from '../../lib/back-navigation';
import { useT } from '../../i18n/LocaleProvider';

/** Éditeur natif collaboratif d'un document texte (lot 4b). */
export default function EditeurPage() {
  const params = useParams<{ documentId: string }>();
  const { t } = useT();
  const router = useRouter();
  const id = Number(params.documentId);

  if (!Number.isInteger(id) || id <= 0) {
    return (
      <div>
        <PageHeader
          title={t('Document inaccessible')}
          breadcrumb={[{ label: t('Recherche'), href: '/search' }, { label: t('Éditeur') }]}
          actions={<Button onClick={() => goBackOr(router, '/search')}>{t('Retour à la recherche')}</Button>}
        />
        <Card>
          <EmptyState icon="document" title={t('Document inaccessible')} />
        </Card>
      </div>
    );
  }

  return <EditorShell documentId={id} />;
}
