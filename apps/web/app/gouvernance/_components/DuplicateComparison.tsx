'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Typography } from 'antd';
import type { GovernanceDocumentSummary } from '@archivage/types';
import { StateMark } from '../../components/StateMark';
import type { Locale } from '../../i18n/config';
import { useT } from '../../i18n/LocaleProvider';
import type { TFunction } from '../../i18n/types';
import { space } from '../../theme/tokens';
import { formatBytes, formatDate, formatDateTime } from './labels';

interface Field {
  key: string;
  label: string;
  /** Valeur normalisée pour la comparaison (chaîne). */
  value: (d: GovernanceDocumentSummary) => string;
  render?: (d: GovernanceDocumentSummary) => ReactNode;
}

const none = '—';

/** Champs comparés : libellés et formats dépendent de la langue. */
function buildFields(t: TFunction, locale: Locale): Field[] {
  return [
    {
      key: 'label',
      label: t('Libellé'),
      value: (d) => d.label,
      render: (d) => <Link href={`/documents/${d.documentId}`}>{d.label}</Link>,
    },
    { key: 'cote', label: t('Cote'), value: (d) => d.cote ?? none },
    { key: 'type', label: t('Type de document'), value: (d) => d.documentTypeLabel ?? none },
    { key: 'date', label: t('Date du document'), value: (d) => formatDate(d.documentDate, locale) },
    { key: 'conf', label: t('Confidentialité'), value: (d) => d.confidentialiteLabel ?? none },
    { key: 'created', label: t('Créé le'), value: (d) => formatDateTime(d.createdAt, locale) },
    { key: 'files', label: t('Nombre de fichiers'), value: (d) => String(d.fileCount) },
    { key: 'pages', label: t('Pages'), value: (d) => (d.pageCount == null ? none : String(d.pageCount)) },
    { key: 'size', label: t('Taille'), value: (d) => formatBytes(d.byteLength, locale) },
    {
      key: 'overview',
      label: t('Extrait de la synthèse'),
      value: (d) => d.overviewExcerpt ?? none,
      render: (d) =>
        d.overviewExcerpt ? (
          <span style={{ whiteSpace: 'pre-wrap' }}>{d.overviewExcerpt}</span>
        ) : (
          <Typography.Text type="secondary">{none}</Typography.Text>
        ),
    },
  ];
}

function Column({
  title,
  doc,
  other,
  fields,
}: {
  title: string;
  doc: GovernanceDocumentSummary;
  other: GovernanceDocumentSummary;
  fields: Field[];
}) {
  const { t } = useT();
  return (
    <section className="gov-compare-col" aria-label={title}>
      <h4>
        {title}
        {doc.isFrozen && (
          <StateMark tone="neutral" style={{ marginInlineStart: space.sm }}>
            {t('Document figé')}
          </StateMark>
        )}
      </h4>
      {fields.map((f) => {
        const differs = f.value(doc) !== f.value(other);
        return (
          <div key={f.key} className={`gov-field${differs ? ' gov-field-diff' : ''}`}>
            <span className="gov-field-name">
              {f.label}
              {differs && <StateMark tone="warning">{t('différent')}</StateMark>}
            </span>
            <div>{f.render ? f.render(doc) : f.value(doc)}</div>
          </div>
        );
      })}
    </section>
  );
}

/**
 * Comparaison côte à côte (l'une sous l'autre sur écran étroit). Un champ qui diffère est
 * signalé par le texte « différent » ET un fond discret : la couleur ne porte jamais seule le sens.
 * Tout est rendu comme texte.
 */
export function DuplicateComparison({
  original,
  duplicate,
}: {
  original: GovernanceDocumentSummary;
  duplicate: GovernanceDocumentSummary;
}) {
  const { t, locale } = useT();
  const fields = buildFields(t, locale);
  return (
    <div className="gov-compare">
      <Column title={t('Original')} doc={original} other={duplicate} fields={fields} />
      <Column title={t('Doublon proposé')} doc={duplicate} other={original} fields={fields} />
    </div>
  );
}
