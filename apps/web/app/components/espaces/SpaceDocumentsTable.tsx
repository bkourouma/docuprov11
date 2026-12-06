'use client';

import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Button, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import Link from 'next/link';
import { icons } from '../../theme/icons';
import { fontSize, space as spacing } from '../../theme/tokens';
import type { GedSpaceDocumentRow } from '../../lib/espaces';

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : null);
const dash = <Typography.Text type="secondary">—</Typography.Text>;

/**
 * Action de ligne à 40 px (44 px au pointeur grossier, par `globals.css`). La marge négative
 * reprend le rembourrage vertical de la cellule (tableau `middle`) : le bouton déborde dedans
 * au lieu d'allonger la ligne.
 */
export const ROW_ACTION_STYLE: CSSProperties = { height: 40, marginBlock: -9 };

/**
 * Tableau des documents d'un espace ; `onDetach` absent = lecture seule (pas de colonne d'action).
 * Détacher se défait en rattachant à nouveau : un clic, sans confirmation ; le bouton de la
 * ligne attend la fin de l'appel (pas de double clic).
 */
export function SpaceDocumentsTable({
  rows,
  loading,
  onDetach,
}: {
  rows: GedSpaceDocumentRow[];
  loading?: boolean;
  onDetach?: (documentId: number) => void | Promise<void>;
}) {
  const [busyId, setBusyId] = useState<number | null>(null);
  const Unlink = icons.close;

  const detach = async (documentId: number) => {
    if (busyId !== null || !onDetach) return;
    setBusyId(documentId);
    try {
      await onDetach(documentId);
    } finally {
      setBusyId(null);
    }
  };

  const columns: TableColumnsType<GedSpaceDocumentRow> = [
    {
      title: 'Document',
      dataIndex: 'label',
      render: (v: string, r) => <Link href={`/documents/${r.documentId}`}>{v}</Link>,
    },
    { title: 'Type', dataIndex: 'documentTypeLabel', render: (v: string | null) => v ?? dash },
    { title: 'Date', dataIndex: 'documentDate', render: (v: string | null) => fmt(v) ?? dash },
    { title: 'Rattaché le', dataIndex: 'addedAt', render: (v: string) => fmt(v) ?? dash },
  ];
  if (onDetach) {
    columns.push({
      title: 'Actions',
      key: 'actions',
      width: spacing.xxxl * 3,
      render: (_, r) => (
        <Button
          style={ROW_ACTION_STYLE}
          icon={<Unlink size={fontSize.base} />}
          aria-label={`Détacher ${r.label}`}
          loading={busyId === r.documentId}
          disabled={busyId !== null && busyId !== r.documentId}
          onClick={() => void detach(r.documentId)}
        >
          Détacher
        </Button>
      ),
    });
  }
  return (
    <Table<GedSpaceDocumentRow>
      rowKey="documentId"
      size="middle"
      loading={loading}
      columns={columns}
      dataSource={rows}
      pagination={rows.length > 20 ? { pageSize: 20, hideOnSinglePage: true } : false}
      scroll={{ x: 'max-content' }}
    />
  );
}
