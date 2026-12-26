'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button, Input, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { EmptyState } from '../../components/EmptyState';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { PageHeader } from '../../components/PageHeader';
import { TableSkeleton } from '../../components/skeletons';
import { useT } from '../../i18n/LocaleProvider';
import { listAudit, type AuditEntry, type AuditPage as AuditPageData } from '../../lib/platform-ops-api';
import {
  DETAILS_CELL_MAX,
  detailsPretty,
  detailsText,
  emptyAuditFilters,
  filtersToQuery,
  firstPage,
  goNext,
  goPrevious,
  hasDetails,
  objectText,
  pageQuery,
  shortText,
  validateAuditFilters,
  type AuditFilterField,
  type AuditFilterForm,
} from './audit-logic';
import { LongText } from '../_components/LongText';

/**
 * Journal de la plateforme : lecture seule, de la plus récente à la plus ancienne, filtres par tenant,
 * compte acteur et action, pagination par curseur. Tout est affiché en texte (jamais de HTML) ; les
 * détails sont tronqués et sans champ de type secret.
 */
export default function AuditPage() {
  const { t, format } = useT();
  const [form, setForm] = useState<AuditFilterForm>(emptyAuditFilters);
  const [applied, setApplied] = useState<AuditFilterForm>(emptyAuditFilters);
  const [touched, setTouched] = useState(false);
  const [cursors, setCursors] = useState(firstPage);
  const [data, setData] = useState<AuditPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const result = await listAudit(pageQuery(filtersToQuery(applied), cursors));
      if (mine !== seq.current) return;
      setData(result);
      setFailed(false);
    } catch {
      if (mine !== seq.current) return;
      setFailed(true);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [applied, cursors]);

  useEffect(() => {
    void load();
  }, [load]);

  const errors = validateAuditFilters(form);
  const shown = (field: AuditFilterField): string | undefined =>
    touched && errors[field] ? t(errors[field]!) : undefined;
  const set = (field: AuditFilterField, value: string) => setForm((prev) => ({ ...prev, [field]: value }));

  const apply = () => {
    setTouched(true);
    if (Object.keys(errors).length > 0) return;
    setCursors(firstPage());
    setApplied(form);
  };
  const reset = () => {
    setForm(emptyAuditFilters());
    setApplied(emptyAuditFilters());
    setTouched(false);
    setCursors(firstPage());
  };

  const columns: TableColumnsType<AuditEntry> = [
    {
      title: t('Date'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value: string) => format.dateTime(value),
    },
    {
      title: t('Acteur'),
      dataIndex: 'actorAccountId',
      key: 'actor',
      render: (id: number | null) => (id === null ? t('Système') : t('Compte n° {id}', { id })),
    },
    {
      title: t('Action'),
      key: 'action',
      render: (_: unknown, row) => {
        const object = objectText(row.objectType, row.objectId, t);
        return (
          <div style={{ display: 'grid', gap: 2, maxWidth: 280, overflowWrap: 'anywhere' }}>
            <Typography.Text code style={{ wordBreak: 'break-all' }}>
              {shortText(row.action, 120)}
            </Typography.Text>
            {object !== '' && (
              <Typography.Text type="secondary" style={{ fontSize: 12, wordBreak: 'break-all' }}>
                {object}
              </Typography.Text>
            )}
          </div>
        );
      },
    },
    {
      title: t('Tenant concerné'),
      dataIndex: 'tenantId',
      key: 'tenant',
      render: (id: number | null) =>
        id === null ? '—' : <Link href={`/platform/tenants/${id}`}>{t('Tenant n° {id}', { id })}</Link>,
    },
    {
      title: t('Motif'),
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string | null) => (reason ? <LongText>{shortText(reason, 300)}</LongText> : '—'),
    },
    {
      title: t('Détails'),
      dataIndex: 'details',
      key: 'details',
      render: (details: unknown) => {
        const text = detailsText(details, DETAILS_CELL_MAX);
        return text === '' ? (
          '—'
        ) : (
          <LongText>
            <Typography.Text type="secondary" style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12, wordBreak: 'break-all' }}>
              {text}
            </Typography.Text>
          </LongText>
        );
      },
    },
  ];

  const items = data?.items ?? [];
  const filtering = Object.keys(filtersToQuery(applied)).length > 0;

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <PageHeader title={t('Journal')} />
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          apply();
        }}
        style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}
      >
        <FormField label={t('Numéro du tenant')} error={shown('tenantId')}>
          <Input
            inputMode="numeric"
            value={form.tenantId}
            maxLength={15}
            style={{ width: 180 }}
            onChange={(e) => set('tenantId', e.target.value)}
          />
        </FormField>
        <FormField label={t('Numéro du compte acteur')} error={shown('actorAccountId')}>
          <Input
            inputMode="numeric"
            value={form.actorAccountId}
            maxLength={15}
            style={{ width: 200 }}
            onChange={(e) => set('actorAccountId', e.target.value)}
          />
        </FormField>
        <FormField label={t('Code de l’action')} error={shown('action')}>
          <Input
            value={form.action}
            maxLength={120}
            autoComplete="off"
            dir="ltr"
            style={{ width: 240 }}
            onChange={(e) => set('action', e.target.value)}
          />
        </FormField>
        <div style={{ display: 'flex', gap: 8, alignSelf: 'flex-end' }}>
          <Button type="primary" htmlType="submit">
            {t('Filtrer')}
          </Button>
          <Button onClick={reset}>{t('Réinitialiser les filtres')}</Button>
        </div>
      </form>
      {failed && data === null ? (
        <LoadFailure onRetry={load} />
      ) : loading && data === null ? (
        <TableSkeleton />
      ) : data !== null && items.length === 0 && cursors.previous.length === 0 ? (
        <EmptyState
          icon="archive"
          title={filtering ? t('Aucune entrée ne correspond à ces filtres.') : t('Le journal est vide.')}
        />
      ) : (
        <>
          {failed && <LoadFailure variant="inline" onRetry={load} />}
          {/* Conteneur de référence de `100cqw` pour le détail déplié. */}
          <div style={{ containerType: 'inline-size' }}>
            <Table<AuditEntry>
              rowKey="auditId"
              columns={columns}
              dataSource={items}
              loading={loading}
              pagination={false}
              scroll={{ x: 'max-content' }}
              expandable={{
                rowExpandable: (row) => hasDetails(row.details),
                expandedRowRender: (row) => (
                  <pre
                    style={{
                      margin: 0,
                      // Le détail déplié garde la largeur visible du tableau (100cqw, moins les marges de la
                      // cellule) et reste en place quand le tableau défile, en LTR comme en RTL.
                      width: 'calc(100cqw - 32px)',
                      position: 'sticky',
                      insetInlineStart: 16,
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                      fontSize: 12,
                      unicodeBidi: 'plaintext',
                    }}
                  >
                    {detailsPretty(row.details)}
                  </pre>
                ),
              }}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <Button
              disabled={cursors.previous.length === 0 || loading}
              onClick={() => setCursors((state) => goPrevious(state))}
            >
              {t('Page précédente')}
            </Button>
            <Button
              disabled={data?.nextBefore == null || loading}
              onClick={() => setCursors((state) => goNext(state, data?.nextBefore ?? null))}
            >
              {t('Page suivante')}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
