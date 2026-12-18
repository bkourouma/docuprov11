'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Badge,
  Button,
  Card,
  Col,
  Collapse,
  DatePicker,
  Dropdown,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  TreeSelect,
  Typography,
} from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import { AnimatePresence, motion } from 'motion/react';
import dayjs, { type Dayjs } from 'dayjs';
import { apiDownload, apiJson } from '../lib/api';
import { AccessDenied } from '../components/AccessDenied';
import { isForbidden } from '../components/archives/forbidden';
import { PageHeader } from '../components/PageHeader';
import { CountBadge } from '../components/CountBadge';
import { EmptyState } from '../components/EmptyState';
import { FormField } from '../components/FieldLabel';
import { LoadFailure } from '../components/LoadFailure';
import { TableSkeleton } from '../components/skeletons';
import { useNotify } from '../components/feedback';
import { icons } from '../theme/icons';
import { chip, fade } from '../theme/motion';
import { useT } from '../i18n/LocaleProvider';
import {
  type Criteria,
  type Sort,
  PAGE_SIZE_OPTIONS,
  parseSearchParams,
  serializeSearchParams,
  sortOrderFor,
} from './search-params';

const { Text } = Typography;
const { RangePicker } = DatePicker;

interface Row {
  documentId: number;
  label: string;
  documentType: string | null;
  documentDate: string | null;
  /** Date d'enregistrement système — affichée dans le tableau (§ demande utilisateur), à la place
   *  de la date métier `documentDate` (qui reste filtrable, elle, dans les filtres avancés). */
  createdAt: string;
  dossier: string | null;
  plan: string | null;
}
interface SearchResult {
  total: number;
  page: number;
  pageSize: number;
  rows: Row[];
}

interface TypeRow {
  documentTypeId: number;
  label: string;
}
interface PlanRow {
  planId: number;
  parentId: number | null;
  label: string;
  code: string | null;
}
interface DossierRow {
  dossierId: number;
  parentId: number | null;
  label: string;
}
interface FileTypeRow {
  fileTypeId: number;
  friendlyName: string;
  extension: string;
}
interface TreeOpt {
  value: number;
  title: string;
  children?: TreeOpt[];
}

/** Build antd TreeSelect data from a flat, parentId-linked list. */
function buildTree<T extends { parentId: number | null }>(
  rows: T[],
  idOf: (r: T) => number,
  titleOf: (r: T) => string,
): TreeOpt[] {
  const byId = new Map<number, TreeOpt>();
  rows.forEach((r) => byId.set(idOf(r), { value: idOf(r), title: titleOf(r) }));
  const roots: TreeOpt[] = [];
  rows.forEach((r) => {
    const node = byId.get(idOf(r))!;
    const parent = r.parentId != null ? byId.get(r.parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  return roots;
}

const toDayjs = (iso?: string): Dayjs | null => (iso ? dayjs(iso) : null);

/** La page lit l'adresse (`useSearchParams`) : Next 15 exige une frontière Suspense. */
export default function SearchPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={8} columns={6} />}>
      <SearchContent />
    </Suspense>
  );
}

function SearchContent() {
  const { t, tn, format } = useT();
  const notify = useNotify();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // État de départ pris dans l'adresse (retour d'une fiche) ; lu une seule fois.
  const initial = useRef(parseSearchParams(searchParams)).current;

  // --- referentials ---
  const [types, setTypes] = useState<TypeRow[]>([]);
  const [dossiers, setDossiers] = useState<DossierRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [fileTypes, setFileTypes] = useState<FileTypeRow[]>([]);
  const [refsFailed, setRefsFailed] = useState(false);

  // --- draft filter form (edited, not yet applied) ---
  const [qDraft, setQDraft] = useState(initial.criteria.fullText ?? '');
  const [typeDraft, setTypeDraft] = useState<number | null>(initial.criteria.documentTypeId ?? null);
  const [dossierDraft, setDossierDraft] = useState<number | null>(initial.criteria.dossierId ?? null);
  const [planDraft, setPlanDraft] = useState<number | null>(initial.criteria.planId ?? null);
  const [fileTypeDraft, setFileTypeDraft] = useState<number | null>(initial.criteria.fileTypeId ?? null);
  const [dateDraft, setDateDraft] = useState<[Dayjs | null, Dayjs | null] | null>(
    initial.criteria.documentDateFrom || initial.criteria.documentDateTo
      ? [toDayjs(initial.criteria.documentDateFrom), toDayjs(initial.criteria.documentDateTo)]
      : null,
  );

  // --- applied criteria + results ---
  const [applied, setApplied] = useState<Criteria>(initial.criteria);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initial.page);
  const [pageSize, setPageSize] = useState(initial.pageSize);
  const [sort, setSort] = useState<Sort[]>(initial.sort);
  const [loading, setLoading] = useState(false);
  const [firstLoad, setFirstLoad] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null);

  // Critères, tri et page vivent aussi dans l'adresse (remplacée, sans défilement) : au retour
  // d'une fiche, la recherche est retrouvée telle qu'elle était.
  useEffect(() => {
    const next = serializeSearchParams({ criteria: applied, sort, page, pageSize });
    if (next !== window.location.search.replace(/^\?/, '')) {
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }
  }, [applied, sort, page, pageSize, pathname, router]);

  const loadRefs = useCallback(async () => {
    // Each referential loads independently: a single failing endpoint (e.g. a newly added one
    // not yet served) must not wipe out all the others — so no all-or-nothing Promise.all.
    let failed = false;
    const safe = <T,>(path: string) =>
      apiJson<T[]>(path).catch(() => {
        failed = true;
        return [] as T[];
      });
    const [tp, d, p, ft] = await Promise.all([
      safe<TypeRow>('/referentials/document-types'),
      safe<DossierRow>('/referentials/dossiers'),
      safe<PlanRow>('/referentials/plans'),
      safe<FileTypeRow>('/referentials/file-types'),
    ]);
    setTypes(tp);
    setDossiers(d);
    setPlans(p);
    setFileTypes(ft);
    setRefsFailed(failed);
  }, []);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  const typeOptions = useMemo(
    () => types.map((x) => ({ value: x.documentTypeId, label: x.label })),
    [types],
  );
  const dossierTree = useMemo(
    () =>
      buildTree(
        dossiers,
        (d) => d.dossierId,
        (d) => d.label,
      ),
    [dossiers],
  );
  const planTree = useMemo(
    () =>
      buildTree(
        plans,
        (p) => p.planId,
        (p) => (p.code ? `${p.label} (${p.code})` : p.label),
      ),
    [plans],
  );
  const fileTypeOptions = useMemo(
    () =>
      fileTypes.map((f) => ({ value: f.fileTypeId, label: `${f.friendlyName} (${f.extension})` })),
    [fileTypes],
  );

  const typeLabel = useMemo(() => new Map(types.map((x) => [x.documentTypeId, x.label])), [types]);
  const dossierLabel = useMemo(
    () => new Map(dossiers.map((d) => [d.dossierId, d.label])),
    [dossiers],
  );
  const planLabel = useMemo(
    () => new Map(plans.map((p) => [p.planId, p.code ? `${p.label} (${p.code})` : p.label])),
    [plans],
  );
  const fileTypeLabel = useMemo(
    () => new Map(fileTypes.map((f) => [f.fileTypeId, `${f.friendlyName} (${f.extension})`])),
    [fileTypes],
  );

  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiJson<SearchResult>('/documents/search', {
        method: 'POST',
        body: JSON.stringify({ ...applied, page, pageSize, sort }),
      });
      setRows(res.rows);
      setTotal(res.total);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      // L'échec est dit dans la zone des résultats (« Réessayer » ou « accès refusé ») : pas de
      // message flottant en plus.
      setLoadFailed(true);
      setDenied(isForbidden(e));
    } finally {
      setLoading(false);
      setFirstLoad(false);
    }
  }, [applied, page, pageSize, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const buildCriteria = useCallback(
    (): Criteria => ({
      fullText: qDraft.trim() || undefined,
      documentTypeId: typeDraft ?? undefined,
      dossierId: dossierDraft ?? undefined,
      planId: planDraft ?? undefined,
      fileTypeId: fileTypeDraft ?? undefined,
      documentDateFrom: dateDraft?.[0] ? dateDraft[0].format('YYYY-MM-DD') : undefined,
      documentDateTo: dateDraft?.[1] ? dateDraft[1].format('YYYY-MM-DD') : undefined,
    }),
    [qDraft, typeDraft, dossierDraft, planDraft, fileTypeDraft, dateDraft],
  );

  const apply = () => {
    setApplied(buildCriteria());
    setPage(1);
  };

  const resetAll = () => {
    setQDraft('');
    setTypeDraft(null);
    setDossierDraft(null);
    setPlanDraft(null);
    setFileTypeDraft(null);
    setDateDraft(null);
    setApplied({});
    setSort([]);
    setPage(1);
  };

  const clearFilter = (key: keyof Criteria | 'date') => {
    if (key === 'date') {
      setDateDraft(null);
      setApplied((a) => ({ ...a, documentDateFrom: undefined, documentDateTo: undefined }));
    } else {
      if (key === 'fullText') setQDraft('');
      if (key === 'documentTypeId') setTypeDraft(null);
      if (key === 'dossierId') setDossierDraft(null);
      if (key === 'planId') setPlanDraft(null);
      if (key === 'fileTypeId') setFileTypeDraft(null);
      setApplied((a) => ({ ...a, [key]: undefined }));
    }
    setPage(1);
  };

  // Date métier « AAAA-MM-JJ » : lue en heure locale (dayjs), pas en UTC, pour ne pas décaler le jour.
  const fmt = (iso?: string) => (iso ? format.date(dayjs(iso).toDate()) : '…');

  const chips: { key: string; text: string; onClose: () => void }[] = [];
  if (applied.fullText)
    chips.push({
      key: 'q',
      text: t('Texte : « {text} »', { text: applied.fullText }),
      onClose: () => clearFilter('fullText'),
    });
  if (applied.documentTypeId)
    chips.push({
      key: 'type',
      text: t('Type : {value}', { value: typeLabel.get(applied.documentTypeId) ?? applied.documentTypeId }),
      onClose: () => clearFilter('documentTypeId'),
    });
  if (applied.dossierId)
    chips.push({
      key: 'dossier',
      text: t('Dossier : {value}', { value: dossierLabel.get(applied.dossierId) ?? applied.dossierId }),
      onClose: () => clearFilter('dossierId'),
    });
  if (applied.planId)
    chips.push({
      key: 'plan',
      text: t('Plan : {value}', { value: planLabel.get(applied.planId) ?? applied.planId }),
      onClose: () => clearFilter('planId'),
    });
  if (applied.fileTypeId)
    chips.push({
      key: 'ftype',
      text: t('Type de fichier : {value}', {
        value: fileTypeLabel.get(applied.fileTypeId) ?? applied.fileTypeId,
      }),
      onClose: () => clearFilter('fileTypeId'),
    });
  if (applied.documentDateFrom || applied.documentDateTo)
    chips.push({
      key: 'date',
      text: t('Date : {from} → {to}', { from: fmt(applied.documentDateFrom), to: fmt(applied.documentDateTo) }),
      onClose: () => clearFilter('date'),
    });

  // Filtres avancés appliqués = tous les chips sauf le plein-texte (affiché séparément, dans la barre).
  const advancedAppliedCount = chips.filter((c) => c.key !== 'q').length;

  const hasDraft = !!(
    qDraft ||
    typeDraft ||
    dossierDraft ||
    planDraft ||
    fileTypeDraft ||
    (dateDraft && (dateDraft[0] || dateDraft[1]))
  );
  const canReset = hasDraft || chips.length > 0 || sort.length > 0;

  const exportAs = useCallback(
    async (format: string, formatLabel: string) => {
      if (exporting) return;
      setExporting(format);
      try {
        const name = await apiDownload(
          '/documents/export',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...applied, sort, format }),
          },
          `documents.${format}`,
        );
        notify.success(t('Export {format} prêt : {name}', { format: formatLabel, name }));
      } catch (e) {
        notify.error(e, t('Export impossible.'));
      } finally {
        setExporting(null);
      }
    },
    [applied, sort, exporting, notify, t],
  );

  const columns: TableColumnsType<Row> = [
    {
      title: t('Libellé'),
      dataIndex: 'label',
      key: 'label',
      sorter: true,
      sortOrder: sortOrderFor(sort, 'label'),
      // Libellé sur deux lignes au maximum, puis coupe avec « … ».
      // Pas d'`ellipsis: true` : AntD poserait `white-space: nowrap` sur la cellule, ce qui
      // interdit la seconde ligne. Et pas de `width` de colonne non plus : le tableau est en
      // `scroll={{ x: 'max-content' }}`, donc la colonne se dimensionne sur le libellé le plus
      // long rendu d'une seule traite (mesuré : 690 px) et rien ne revenait jamais à la ligne.
      // C'est le `maxWidth` du contenu qui borne la contribution « max-content » de la colonne
      // (mesuré : 436 px avec les marges internes) et provoque donc le retour à la ligne.
      // `title` restitue le libellé entier au survol, comme le faisait `showTitle`.
      // Redirige vers la page de consultation dédiée (onglets Document/Métadonnées) au lieu
      // d'ouvrir une popup : URL partageable, et assez de place pour les métadonnées du type.
      render: (value: string, record) => (
        <Link
          href={`/documents/${record.documentId}`}
          title={value}
          className="line-clamp-2"
          style={{ maxWidth: 420 }}
        >
          {value}
        </Link>
      ),
    },
    {
      title: t('Type de document'),
      dataIndex: 'documentType',
      key: 'documentType',
      sorter: true,
      sortOrder: sortOrderFor(sort, 'documentType'),
      width: 190,
      ellipsis: true,
      render: (v) => v || '—',
    },
    {
      title: t('Enregistré le'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      sorter: true,
      sortOrder: sortOrderFor(sort, 'createdAt'),
      width: 160,
      render: (v: string) => format.dateTime(v),
    },
    {
      title: t('Dossier'),
      dataIndex: 'dossier',
      key: 'dossier',
      sorter: true,
      sortOrder: sortOrderFor(sort, 'dossier'),
      width: 180,
      ellipsis: true,
      render: (v) => v || '—',
    },
    {
      title: t('Plan de classement'),
      dataIndex: 'plan',
      key: 'plan',
      sorter: true,
      sortOrder: sortOrderFor(sort, 'plan'),
      width: 190,
      ellipsis: true,
      render: (v) => v || '—',
    },
  ];

  const onChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<Row> | SorterResult<Row>[],
  ) => {
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 20);
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    if (s && s.order && s.columnKey) {
      setSort([{ field: String(s.columnKey), dir: s.order === 'ascend' ? 'asc' : 'desc' }]);
    } else {
      setSort([]);
    }
  };

  const exportButtons: { label: string; format: string }[] = [
    { label: 'Excel', format: 'xlsx' },
    { label: 'CSV', format: 'csv' },
    { label: 'PDF', format: 'pdf' },
    { label: 'Word', format: 'docx' },
  ];

  return (
    <div>
      <PageHeader title={t('Recherche')} />

      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]} align="middle">
          <Col flex="auto">
            <Input
              allowClear
              prefix={
                <icons.search
                  size={18}
                  strokeWidth={1.75}
                  style={{ color: 'var(--ant-color-text-tertiary)' }}
                />
              }
              aria-label={t('Rechercher dans les documents')}
              placeholder={t('Rechercher dans le libellé, la référence et le texte OCR…')}
              value={qDraft}
              onChange={(e) => setQDraft(e.target.value)}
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
              <Button icon={<icons.reset size={16} />} disabled={!canReset} onClick={resetAll}>
                {t('Réinitialiser')}
              </Button>
            </Space>
          </Col>
        </Row>

        {/* Hors du panneau replié : l'échec se voit sans ouvrir « Filtres avancés ». */}
        {refsFailed && (
          <div style={{ marginTop: 12 }}>
            <LoadFailure
              compact
              title={t('Certaines listes de choix n’ont pas pu être chargées')}
              onRetry={loadRefs}
            />
          </div>
        )}

        <Collapse
          ghost
          // Déplié seulement si des filtres AVANCÉS sont déjà posés (la recherche
          // plein texte, elle, a sa propre barre) : à vide, le panneau poussait les
          // résultats sous la ligne de flottaison. Le badge du libellé signale de
          // toute façon combien de filtres sont actifs une fois replié.
          defaultActiveKey={advancedAppliedCount > 0 ? ['adv'] : []}
          style={{ marginTop: 4 }}
          items={[
            {
              key: 'adv',
              label: (
                <Space>
                  <icons.filter size={16} strokeWidth={1.75} />
                  {t('Filtres avancés')}
                  {advancedAppliedCount > 0 && (
                    <Badge count={advancedAppliedCount} color="var(--ant-color-primary)" />
                  )}
                </Space>
              ),
              children: (
                <>
                <Row gutter={[16, 16]}>
                  <Col xs={24} md={12} lg={8}>
                    <FormField label={t('Type de document')}>
                      <Select
                        style={{ width: '100%' }}
                        value={typeDraft ?? undefined}
                        onChange={(v) => setTypeDraft((v as number) ?? null)}
                        options={typeOptions}
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('Tous les types')}
                      />
                    </FormField>
                  </Col>
                  <Col xs={24} md={12} lg={8}>
                    <FormField label={t('Dossier')}>
                      <TreeSelect
                        style={{ width: '100%' }}
                        value={dossierDraft ?? undefined}
                        onChange={(v) => setDossierDraft((v as number) ?? null)}
                        treeData={dossierTree}
                        treeDefaultExpandAll
                        allowClear
                        showSearch
                        treeNodeFilterProp="title"
                        placeholder={t('Tous les dossiers')}
                      />
                    </FormField>
                  </Col>
                  <Col xs={24} md={12} lg={8}>
                    <FormField label={t('Plan de classement')}>
                      <TreeSelect
                        style={{ width: '100%' }}
                        value={planDraft ?? undefined}
                        onChange={(v) => setPlanDraft((v as number) ?? null)}
                        treeData={planTree}
                        treeDefaultExpandAll
                        allowClear
                        showSearch
                        treeNodeFilterProp="title"
                        placeholder={t('Tous les plans')}
                      />
                    </FormField>
                  </Col>
                  <Col xs={24} md={12} lg={8}>
                    <FormField label={t('Type de fichier')}>
                      <Select
                        style={{ width: '100%' }}
                        value={fileTypeDraft ?? undefined}
                        onChange={(v) => setFileTypeDraft((v as number) ?? null)}
                        options={fileTypeOptions}
                        allowClear
                        showSearch
                        optionFilterProp="label"
                        placeholder={t('Tous les types de fichier')}
                      />
                    </FormField>
                  </Col>
                  <Col xs={24} md={12} lg={8}>
                    <FormField label={t('Date du document')}>
                      <RangePicker
                        style={{ width: '100%' }}
                        value={dateDraft}
                        onChange={(v) =>
                          setDateDraft((v ?? null) as [Dayjs | null, Dayjs | null] | null)
                        }
                        format="DD/MM/YYYY"
                        allowEmpty={[true, true]}
                        placeholder={[t('Du'), t('Au')]}
                      />
                    </FormField>
                  </Col>
                </Row>
                </>
              ),
            },
          ]}
        />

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
              <Button type="link" onClick={resetAll}>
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
          ) : loadFailed && total === 0 ? (
            t('Recherche')
          ) : (
            <CountBadge value={format.number(total)} label={tn(total, 'résultat', 'résultats')} />
          )
        }
        extra={
          <Dropdown
            disabled={total === 0 || exporting !== null}
            menu={{
              items: exportButtons.map((b) => ({
                key: b.format,
                label: b.label,
                icon: <icons.download size={14} strokeWidth={1.75} />,
                onClick: () => void exportAs(b.format, b.label),
              })),
            }}
          >
            <Button
              loading={exporting !== null}
              disabled={total === 0}
              icon={<icons.download size={15} />}
            >
              {t('Exporter')} <icons.chevronDown size={13} strokeWidth={2} />
            </Button>
          </Dropdown>
        }
      >
        {firstLoad && loading ? (
          <TableSkeleton rows={8} columns={6} />
        ) : denied && !loading ? (
          <AccessDenied compact />
        ) : loadFailed && total === 0 && !loading ? (
          <LoadFailure title={t('La recherche n’a pas pu aboutir')} onRetry={load} />
        ) : total === 0 && !loading ? (
          <EmptyState
            icon="search"
            title={t('Aucun document ne correspond à ces critères')}
            action={canReset ? <Button onClick={resetAll}>{t('Tout effacer')}</Button> : undefined}
          />
        ) : (
          <motion.div
            key={`${JSON.stringify(applied)}-${page}-${pageSize}`}
            variants={fade}
            initial="hidden"
            animate="show"
            style={{ margin: 0 }}
          >
            {loadFailed && !loading && (
              // Actualisation manquée : les lignes affichées sont celles de la recherche précédente.
              <div style={{ padding: '0 24px 12px' }}>
                <LoadFailure variant="inline" onRetry={load} />
              </div>
            )}
            <Table<Row>
              rowKey="documentId"
              columns={columns}
              dataSource={rows}
              loading={loading && !firstLoad}
              // Densité « production » (PRD relook §6.6) : c'est l'écran où l'on balaie
              // des listes longues — les lignes descendent à ~34 px et on en voit plus.
              size="small"
              scroll={{ x: 'max-content' }}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                pageSizeOptions: PAGE_SIZE_OPTIONS,
                showTotal: (n) => tn(n, '{count} document', '{count} documents'),
              }}
              onChange={onChange}
            />
          </motion.div>
        )}
      </Card>
    </div>
  );
}
