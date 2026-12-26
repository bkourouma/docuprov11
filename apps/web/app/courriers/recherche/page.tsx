'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Grid,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import { AnimatePresence, motion } from 'motion/react';
import dayjs, { type Dayjs } from 'dayjs';
import { useT } from '../../i18n/LocaleProvider';
import { PageHeader } from '../../components/PageHeader';
import { AccessDenied } from '../../components/AccessDenied';
import { ApiError } from '../../lib/api';
import { CountBadge } from '../../components/CountBadge';
import { EmptyState } from '../../components/EmptyState';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { TableSkeleton } from '../../components/skeletons';
import { MailStatusTag, MailTypeTag } from '../../components/mail/tags';
import { memoriserAdresse, stockageSession } from '../../components/mail/listeRetour';
import { icons } from '../../theme/icons';
import { chip } from '../../theme/motion';
import {
  listExternalEntities,
  listMailNatures,
  MAIL_STATUS_LABELS,
  MAIL_TYPE_LABELS,
  searchMails,
  type MailSearchRow,
} from '../../lib/courriers';
import {
  buildRechercheQuery,
  DEFAULT_PAGE_SIZE,
  hasCriteria,
  PAGE_SIZE_OPTIONS,
  parseRechercheQuery,
  type RechercheCriteria,
  type RechercheSort,
} from './rechercheQuery';
import { autoDirCell } from '../../components/mail/textDirection';

const { Text } = Typography;
const { RangePicker } = DatePicker;

function RechercheCourrier() {
  const { t, tn, dir, format } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // État initial lu dans l'URL (retour d'une fiche) ; ensuite l'état local fait foi et l'URL le reflète.
  const initial = useRef(parseRechercheQuery(searchParams)).current;
  const initialCriteria = initial.criteria;

  const [entities, setEntities] = useState<Array<{ externalEntityId: number; label: string }>>([]);
  const [natures, setNatures] = useState<Array<{ mailNatureId: number; label: string }>>([]);
  const [lookupsFailed, setLookupsFailed] = useState(false);

  // Draft filters
  const [q, setQ] = useState(initialCriteria.fullText ?? '');
  const [mailType, setMailType] = useState<number | null>(initialCriteria.mailType ?? null);
  const [status, setStatus] = useState<number | null>(initialCriteria.status ?? null);
  const [entityId, setEntityId] = useState<number | null>(initialCriteria.externalEntityId ?? null);
  const [natureId, setNatureId] = useState<number | null>(initialCriteria.mailNatureId ?? null);
  const [dates, setDates] = useState<[Dayjs | null, Dayjs | null] | null>(
    initialCriteria.dateFrom || initialCriteria.dateTo
      ? [
          initialCriteria.dateFrom ? dayjs(initialCriteria.dateFrom) : null,
          initialCriteria.dateTo ? dayjs(initialCriteria.dateTo) : null,
        ]
      : null,
  );

  // Applied criteria + results
  const [applied, setApplied] = useState<RechercheCriteria>(initialCriteria);
  const [rows, setRows] = useState<MailSearchRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initial.page);
  const [pageSize, setPageSize] = useState(initial.pageSize);
  const [sort, setSort] = useState<RechercheSort[]>(initial.sort);
  // La recherche part au montage : le premier rendu est un chargement, pas un résultat vide.
  const [loading, setLoading] = useState(true);
  const [firstLoad, setFirstLoad] = useState(true);
  const [failed, setFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const requestId = useRef(0);

  const loadLookups = useCallback(async () => {
    setLookupsFailed(false);
    try {
      const [e, n] = await Promise.all([listExternalEntities(), listMailNatures()]);
      setEntities(e);
      setNatures(n);
    } catch {
      setLookupsFailed(true);
    }
  }, []);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  const entityOptions = useMemo(
    () => entities.map((e) => ({ value: e.externalEntityId, label: e.label })),
    [entities],
  );
  const natureOptions = useMemo(
    () => natures.map((n) => ({ value: n.mailNatureId, label: n.label })),
    [natures],
  );
  const entityLabelById = useMemo(
    () => new Map(entities.map((e) => [e.externalEntityId, e.label])),
    [entities],
  );
  const natureLabelById = useMemo(
    () => new Map(natures.map((n) => [n.mailNatureId, n.label])),
    [natures],
  );

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setFailed(false);
    setForbidden(false);
    try {
      const res = await searchMails({ ...applied, page, pageSize, sort });
      if (id !== requestId.current) return;
      setRows(res.rows);
      setTotal(res.total);
      // Page demandée au-delà du dernier résultat (URL périmée) : retour à la première page.
      if (res.rows.length === 0 && res.total > 0 && page > 1) setPage(1);
    } catch (e) {
      if (id !== requestId.current) return;
      setFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setFirstLoad(false);
      }
    }
  }, [applied, page, pageSize, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  // Reflète critères, tri et page dans l'URL (sans défilement ni entrée d'historique).
  useEffect(() => {
    const qs = buildRechercheQuery({ criteria: applied, page, pageSize, sort });
    const adresse = qs ? `${pathname}?${qs}` : pathname;
    memoriserAdresse(stockageSession(), pathname, adresse);
    if (qs === searchParams.toString()) return;
    router.replace(adresse, { scroll: false });
    // `searchParams` volontairement hors dépendances : l'URL suit l'état, jamais l'inverse.
  }, [applied, page, pageSize, sort, pathname, router]);

  const apply = () => {
    setApplied({
      fullText: q.trim() || undefined,
      mailType: mailType ?? undefined,
      status: status ?? undefined,
      externalEntityId: entityId ?? undefined,
      mailNatureId: natureId ?? undefined,
      dateFrom: dates?.[0] ? dates[0].format('YYYY-MM-DD') : undefined,
      dateTo: dates?.[1] ? dates[1].format('YYYY-MM-DD') : undefined,
    });
    setPage(1);
  };

  const reset = () => {
    setQ('');
    setMailType(null);
    setStatus(null);
    setEntityId(null);
    setNatureId(null);
    setDates(null);
    setApplied({});
    setSort([]);
    setPage(1);
  };

  /** Efface un seul critère (brouillon + appliqué) et relance la recherche — même convention que
   * les puces de filtres de `/search`, pour une expérience cohérente entre les deux écrans. */
  const clearFilter = (key: keyof RechercheCriteria | 'dateRange') => {
    if (key === 'dateRange') {
      setDates(null);
      setApplied((a) => ({ ...a, dateFrom: undefined, dateTo: undefined }));
    } else {
      if (key === 'fullText') setQ('');
      if (key === 'mailType') setMailType(null);
      if (key === 'status') setStatus(null);
      if (key === 'externalEntityId') setEntityId(null);
      if (key === 'mailNatureId') setNatureId(null);
      setApplied((a) => ({ ...a, [key]: undefined }));
    }
    setPage(1);
  };

  const fmtDate = (iso?: string) => (iso ? format.date(iso) : '…');

  // Libellés de sens/statut venant de @archivage/types (français) : traduits à l'affichage.
  const typeLabel = (v: number) => {
    const label = MAIL_TYPE_LABELS[v as keyof typeof MAIL_TYPE_LABELS];
    return label ? t(label) : v;
  };
  const statusLabel = (v: number) => {
    const label = MAIL_STATUS_LABELS[v as keyof typeof MAIL_STATUS_LABELS];
    return label ? t(label) : v;
  };

  const chips: { key: string; text: string; onClose: () => void }[] = [];
  if (applied.fullText)
    chips.push({
      key: 'q',
      text: t('Texte : « {texte} »', { texte: applied.fullText }),
      onClose: () => clearFilter('fullText'),
    });
  if (applied.mailType != null)
    chips.push({
      key: 'type',
      text: t('Sens : {valeur}', {
        valeur: typeLabel(applied.mailType),
      }),
      onClose: () => clearFilter('mailType'),
    });
  if (applied.status != null)
    chips.push({
      key: 'status',
      text: t('Statut : {valeur}', {
        valeur: statusLabel(applied.status),
      }),
      onClose: () => clearFilter('status'),
    });
  if (applied.externalEntityId != null)
    chips.push({
      key: 'entity',
      text: t('Correspondant : {valeur}', {
        valeur: entityLabelById.get(applied.externalEntityId) ?? applied.externalEntityId,
      }),
      onClose: () => clearFilter('externalEntityId'),
    });
  if (applied.mailNatureId != null)
    chips.push({
      key: 'nature',
      text: t('Nature : {valeur}', {
        valeur: natureLabelById.get(applied.mailNatureId) ?? applied.mailNatureId,
      }),
      onClose: () => clearFilter('mailNatureId'),
    });
  if (applied.dateFrom || applied.dateTo)
    chips.push({
      key: 'date',
      text: t('Date : {du} → {au}', { du: fmtDate(applied.dateFrom), au: fmtDate(applied.dateTo) }),
      onClose: () => clearFilter('dateRange'),
    });

  // Tri contrôlé : la flèche de l'en-tête reflète le tri restauré depuis l'URL.
  // Sous 576 px : numéro réduit à « N° », objet ellipsé, statut — le reste se lit sur la fiche.
  const compact = Grid.useBreakpoint().sm === false;
  const sortOrder = (key: string) =>
    sort[0]?.field === key ? (sort[0].dir === 'asc' ? ('ascend' as const) : ('descend' as const)) : null;

  const columns: TableColumnsType<MailSearchRow> = [
    {
      title: compact ? t('N°') : t('N° enregistrement'),
      dataIndex: 'nReference',
      key: 'nReference',
      // Assez large pour le libellé + la flèche de tri : sans cela l'en-tête passe sur deux lignes.
      width: compact ? 116 : 190,
      // Le N° d'enregistrement tient la marge du registre, comme dans les files de courriers.
      className: 'da-marge',
      onHeaderCell: () => ({ style: { whiteSpace: 'nowrap' } }),
      sorter: true,
      sortOrder: sortOrder('nReference'),
      render: (v: string | null) => v ?? '—',
    },
    {
      title: t('Objet'),
      dataIndex: 'title',
      key: 'title',
      sorter: true,
      sortOrder: sortOrder('title'),
      ellipsis: true,
      onCell: autoDirCell(dir),
      render: (v: string, r) => <Link href={`/courriers/recherche/${r.mailId}`}>{v}</Link>,
    },
    {
      title: t('Sens'),
      dataIndex: 'mailType',
      key: 'mailType',
      width: 100,
      // Colonnes secondaires : masquées sous 576 px (la fiche les donne).
      responsive: ['sm'],
      sorter: true,
      sortOrder: sortOrder('mailType'),
      render: (v: number) => <MailTypeTag mailType={v} />,
    },
    {
      title: t('Correspondant'),
      dataIndex: 'externalEntity',
      key: 'externalEntity',
      width: 190,
      responsive: ['sm'],
      ellipsis: true,
      onCell: autoDirCell(dir),
      render: (v) => v || '—',
    },
    {
      title: t('Destinataire'),
      dataIndex: 'destinataire',
      key: 'destinataire',
      width: 190,
      responsive: ['sm'],
      ellipsis: true,
      onCell: autoDirCell(dir),
      render: (v) => v || '—',
    },
    {
      title: t('Statut'),
      dataIndex: 'status',
      key: 'status',
      width: 120,
      render: (v: number) => <MailStatusTag status={v} />,
    },
    {
      title: t('Date'),
      dataIndex: 'date',
      key: 'date',
      width: 130,
      responsive: ['sm'],
      sorter: true,
      sortOrder: sortOrder('date'),
      render: (v: string | null) => (v ? format.date(v) : '—'),
    },
  ];

  const onChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<MailSearchRow> | SorterResult<MailSearchRow>[],
  ) => {
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? DEFAULT_PAGE_SIZE);
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    setSort(
      s && s.order && s.columnKey
        ? [{ field: String(s.columnKey), dir: s.order === 'ascend' ? 'asc' : 'desc' }]
        : [],
    );
  };

  const gutter = { padding: '16px 24px' } as const;

  return (
    <div>
      <PageHeader title={t('Recherche courrier')} />

      <Card style={{ marginBottom: 16 }}>
        {lookupsFailed && (
          <LoadFailure
            variant="inline"
            title={t('Les listes de choix (correspondants, natures) n’ont pas pu être chargées.')}
            onRetry={loadLookups}
          />
        )}
        <Row gutter={[12, 12]} align="middle">
          <Col flex="auto">
            <Input
              allowClear
              // Saisie répétée : focus à l'arrivée, mais pas au retour d'une fiche (critères en URL).
              autoFocus={!hasCriteria(initialCriteria)}
              aria-label={t('Rechercher un courrier')}
              prefix={
                <icons.search
                  size={18}
                  strokeWidth={1.75}
                  style={{ color: 'var(--ant-color-text-tertiary)' }}
                />
              }
              placeholder={t("Objet, description, référence, n° d'enregistrement…")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onPressEnter={apply}
            />
          </Col>
          <Col>
            <Space>
              <Button
                type="primary"
                icon={<icons.search size={16} />}
                loading={loading}
                onClick={apply}
              >
                {t('Rechercher')}
              </Button>
              <Button icon={<icons.reset size={16} />} onClick={reset}>
                {t('Réinitialiser')}
              </Button>
            </Space>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 12 }}>
          <Col xs={24} md={12} lg={8}>
            <FormField label={t('Sens')}>
              <Select
                style={{ width: '100%' }}
                allowClear
                placeholder={t('Tous')}
                value={mailType ?? undefined}
                onChange={(v) => setMailType((v as number) ?? null)}
                options={Object.entries(MAIL_TYPE_LABELS).map(([k, label]) => ({
                  value: Number(k),
                  label: t(label),
                }))}
              />
            </FormField>
          </Col>
          <Col xs={24} md={12} lg={8}>
            <FormField label={t('Statut')}>
              <Select
                style={{ width: '100%' }}
                allowClear
                placeholder={t('Tous')}
                value={status ?? undefined}
                onChange={(v) => setStatus((v as number) ?? null)}
                options={Object.entries(MAIL_STATUS_LABELS).map(([k, label]) => ({
                  value: Number(k),
                  label: t(label),
                }))}
              />
            </FormField>
          </Col>
          <Col xs={24} md={12} lg={8}>
            <FormField label={t('Correspondant')}>
              <Select
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t('Tous')}
                value={entityId ?? undefined}
                onChange={(v) => setEntityId((v as number) ?? null)}
                options={entityOptions}
              />
            </FormField>
          </Col>
          <Col xs={24} md={12} lg={8}>
            <FormField label={t('Nature')}>
              <Select
                style={{ width: '100%' }}
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t('Toutes')}
                value={natureId ?? undefined}
                onChange={(v) => setNatureId((v as number) ?? null)}
                options={natureOptions}
              />
            </FormField>
          </Col>
          <Col xs={24} md={12} lg={8}>
            <FormField label={t('Date du courrier')}>
              <RangePicker
                style={{ width: '100%' }}
                value={dates}
                onChange={(v) => setDates((v ?? null) as [Dayjs | null, Dayjs | null] | null)}
                format="DD/MM/YYYY"
                allowEmpty={[true, true]}
                placeholder={[t('Du'), t('Au')]}
              />
            </FormField>
          </Col>
        </Row>

        {chips.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <Space size={[8, 8]} wrap>
              <Text type="secondary">{t('Filtres actifs :')}</Text>
              <AnimatePresence initial={false}>
                {chips.map((c) => (
                  <motion.span
                    key={c.key}
                    layout
                    variants={chip}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                  >
                    {/* Filtre : étiquette neutre à bordure, jamais un aplat de couleur. */}
                    <Tag
                      className="da-pill"
                      closable
                      style={{ margin: 0, paddingInline: 10 }}
                      onClose={(e) => {
                        e.preventDefault();
                        c.onClose();
                      }}
                    >
                      {c.text}
                    </Tag>
                  </motion.span>
                ))}
              </AnimatePresence>
              <Button type="link" onClick={reset} style={{ paddingInline: 0 }}>
                {t('Tout effacer')}
              </Button>
            </Space>
          </div>
        )}
      </Card>

      <Card
        className="da-flush-card"
        styles={{ body: { padding: 0 } }}
        title={
          loading && firstLoad ? (
            t('Recherche…')
          ) : failed ? (
            t('Résultats')
          ) : (
            <CountBadge value={format.number(total)} label={tn(total, 'résultat', 'résultats')} />
          )
        }
      >
        {failed ? (
          <div style={gutter}>
            {forbidden ? (
              <AccessDenied />
            ) : (
              <LoadFailure title={t('La recherche a échoué')} onRetry={load} />
            )}
          </div>
        ) : firstLoad ? (
          <div style={gutter}>
            <TableSkeleton columns={6} label={t('Recherche en cours…')} />
          </div>
        ) : total === 0 && !loading ? (
          <div style={gutter}>
            <EmptyState icon="search" title={t('Aucun courrier archivé ne correspond')} />
          </div>
        ) : (
          <Table<MailSearchRow>
            rowKey="mailId"
            columns={columns}
            dataSource={rows}
            loading={loading}
            // Écran de production : densité resserrée pour balayer un volume de résultats.
            size="small"
            scroll={{ x: compact ? undefined : 'max-content' }}
            pagination={{
              current: page,
              pageSize,
              total,
              showSizeChanger: true,
              pageSizeOptions: PAGE_SIZE_OPTIONS,
              showTotal: (n) =>
                tn(n, '{count} courrier', '{count} courriers', { count: format.number(n) }),
            }}
            onChange={onChange}
          />
        )}
      </Card>
    </div>
  );
}

export default function RechercheCourrierPage() {
  const { t } = useT();
  return (
    <Suspense fallback={<TableSkeleton columns={6} label={t('Chargement…')} />}>
      <RechercheCourrier />
    </Suspense>
  );
}
