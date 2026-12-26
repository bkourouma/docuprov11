'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Input, Popconfirm, Space, Table, Typography } from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import Link from 'next/link';
import { useT } from '../../i18n/LocaleProvider';
import { PageHeader } from '../PageHeader';
import { EmptyState } from '../EmptyState';
import { lendingEmptyTitle } from './lending-empty';
import { StateMark } from '../StateMark';
import { useNotify } from '../feedback';
import { ListBody } from './ListBody';
import { lateLabel } from './delay';
import { icons, type IconName } from '../../theme/icons';
import {
  lendingsApi,
  type LendingResult,
  type LendingRow,
  type ListQuery,
} from '../../lib/archives';
import { isForbidden } from './forbidden';
import { actionsColumnPin } from '../table-pin';

/**
 * Patron des trois listes de communications : « Documents communiqués » (tous), « Mes documents
 * communiqués » (bénéficiaire = utilisateur courant) et « Historique » (prêts rendus).
 *
 * Les trois affichent les mêmes colonnes sur les mêmes données, à trois périmètres près — le
 * périmètre est décidé par le SERVEUR (`fetch`), pas par un filtre côté client : un utilisateur
 * ne doit pas pouvoir élargir sa vue en modifiant une requête.
 *
 * `canReturn` distingue les écrans opérationnels de l'historique, où le prêt est déjà clos.
 *
 * `density` suit l'arbitrage de densité du relook : les deux listes de travail restent en
 * production (lignes courtes, plus de prêts à l'écran), l'historique — consultation seule —
 * passe en `consultation`. Le défaut vaut « production » pour ne rien changer aux appelants
 * qui ne la précisent pas.
 */
export function LendingListPage({
  icon,
  title,
  canReturn,
  density = 'production',
  hideBeneficiary = false,
  fetch,
}: {
  icon: IconName;
  title: string;
  canReturn: boolean;
  density?: 'production' | 'consultation';
  /** Masque la colonne « Bénéficiaire » quand elle vaut toujours l'utilisateur connecté. */
  hideBeneficiary?: boolean;
  fetch: (query: ListQuery) => Promise<LendingResult>;
}) {
  const notify = useNotify();
  const { t, tn, format } = useT();
  const fmt = (iso: string | null) => (iso ? format.date(iso) : '—');
  const fmtDt = (iso: string | null) => (iso ? format.dateTime(iso) : '—');
  const [data, setData] = useState<LendingResult>({ total: 0, page: 1, pageSize: 25, rows: [] });
  const [loading, setLoading] = useState(true);
  // Au moins une lecture a réussi : avant, squelette ; après un échec, la liste reste affichée.
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  // Retours en cours (par ligne) : un bouton occupé ne peut pas être confirmé deux fois.
  const [returning, setReturning] = useState<ReadonlySet<number>>(new Set());
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState<ListQuery>({
    page: 1,
    pageSize: 25,
    sorting: 'startDate',
    sortDirection: 'desc',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetch(query));
      setLoaded(true);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      setLoadFailed(true);
      setDenied(isForbidden(e));
      notify.error(e, t('Chargement de la liste impossible.'));
    } finally {
      setLoading(false);
    }
    // `fetch` est une méthode d'un objet de module (`lendingsApi.out`…), donc d'identité stable :
    // la citer en dépendance est exact et ne provoque pas de rechargement en boucle.
  }, [fetch, query, notify, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const doReturn = async (row: LendingRow) => {
    const id = row.lendingDocumentDetailId;
    setReturning((s) => new Set(s).add(id));
    try {
      const r = await lendingsApi.returnDetail(id);
      await load();
      notify.success(
        r.lendingClosed
          ? t('Document n° {id} retourné — la communication est close', { id: row.documentId })
          : t('Document n° {id} retourné', { id: row.documentId }),
      );
    } catch (e) {
      notify.error(e, t('Retour du document n° {id} impossible.', { id: row.documentId }));
    } finally {
      setReturning((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    }
  };

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<LendingRow> | SorterResult<LendingRow>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    setQuery((q) => ({
      ...q,
      page: pagination.current ?? 1,
      pageSize: pagination.pageSize ?? 25,
      ...(s?.columnKey
        ? { sorting: String(s.columnKey), sortDirection: s.order === 'descend' ? 'desc' : 'asc' }
        : {}),
    }));
  };

  const columns: TableColumnsType<LendingRow> = [
    {
      title: t('N°'),
      key: 'documentId',
      width: 72,
      sorter: true,
      render: (_, r) => <Typography.Text className="da-mono">{r.documentId}</Typography.Text>,
    },
    {
      title: t('Document'),
      key: 'document',
      sorter: true,
      // Le libellé ouvre la fiche du document (`/documents/:id`), d'où part la visionneuse —
      // même geste que sur l'écran de recherche : une URL partageable plutôt qu'une popup, et
      // la place d'afficher les métadonnées du type. L'accès reste vérifié par le serveur.
      //
      // Largeur bornée + retour à la ligne : `scroll: max-content` laisserait sinon ces libellés
      // (type — îlot/lot — localité) tenir sur une seule ligne et repousser hors écran les
      // colonnes suivantes.
      //
      // Bornés à DEUX lignes, comme « DUA expirés » et « Documents épurés » : au-delà, la hauteur
      // des lignes variait du simple au triple selon la longueur du libellé et la liste devenait
      // pénible à parcourir. Le `title` rend le libellé complet au survol — ce que la version
      // sans troncature cherchait justement à garantir.
      render: (_, r) => (
        <Link
          href={`/documents/${r.documentId}`}
          title={r.documentLabel}
          className="line-clamp-2"
          style={{ maxWidth: 360 }}
        >
          {r.documentLabel}
        </Link>
      ),
    },
    // Masquable : sur « Mes documents communiqués », le bénéficiaire est toujours
    // l'utilisateur connecté — la colonne consommerait de la largeur sans rien dire.
    ...(hideBeneficiary
      ? []
      : [
          {
            title: t('Bénéficiaire'),
            key: 'beneficiary',
            width: 116,
            sorter: true,
            render: (_: unknown, r: LendingRow) => r.fullName,
          },
        ]),
    {
      title: t('Motif'),
      key: 'motive',
      width: 120,
      sorter: true,
      render: (_, r) =>
        r.lendingMotiveName ?? <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: t('Début'),
      key: 'startDate',
      width: 100,
      sorter: true,
      render: (_, r) => fmt(r.startDate),
    },
    {
      title: t('Retour prévu'),
      key: 'projectedReturnDate',
      width: 115,
      sorter: true,
      // Le retard est le SEUL état discriminant de ces listes : lui seul est marqué, en toutes
      // lettres (« retard 3 j ») et avec un glyphe, pour ne pas le confier à la couleur seule
      // (WCAG 1.4.1). La date reste écrite au-dessus.
      render: (_, r) =>
        r.isOverdue ? (
          <Space direction="vertical" size={0}>
            <span>{fmt(r.projectedReturnDate)}</span>
            <StateMark
              tone="danger"
              icon={<icons.alert size={14} strokeWidth={2.2} aria-hidden />}
              title={t('Date de retour prévue dépassée')}
            >
              {lateLabel(r.projectedReturnDate, new Date(), t)}
            </StateMark>
          </Space>
        ) : (
          fmt(r.projectedReturnDate)
        ),
    },
    {
      title: t('Retour effectif'),
      key: 'returnedDate',
      width: canReturn ? 96 : 130,
      sorter: true,
      // Le serveur borne chaque écran à un seul cas (rendu pour l'historique, en cours pour les
      // deux listes de travail) : un badge y serait constant, donc muet — la date suffit.
      render: (_, r) =>
        r.returnedDate ? (
          fmtDt(r.returnedDate)
        ) : (
          <Typography.Text type="secondary">{t('en cours')}</Typography.Text>
        ),
    },
    ...(canReturn
      ? ([
          {
            title: '',
            key: 'actions',
            width: 144,
            align: 'center',
            // Épinglée côté fin : sur un petit écran, le geste du jour ne défile pas hors de vue.
            fixed: actionsColumnPin(),
            render: (_, r: LendingRow) => {
              const busy = returning.has(r.lendingDocumentDetailId);
              return (
                <Popconfirm
                  title={t('Enregistrer le retour de ce document ?')}
                  description={t("Il réintègre l'archive et redevient communicable.")}
                  okText={t('Enregistrer le retour')}
                  cancelText={t('Annuler')}
                  disabled={busy}
                  onConfirm={() => void doReturn(r)}
                >
                  <Button icon={<icons.check size={14} />} loading={busy} disabled={busy}>
                    {t('Retourner')}
                  </Button>
                </Popconfirm>
              );
            },
          },
        ] as TableColumnsType<LendingRow>)
      : []),
  ];

  // Largeur minimale chiffrée (colonnes fixes + 160 px pour « Document ») : les textes passent à la
  // ligne au lieu d'élargir le tableau, et le retard reste visible à côté de la colonne d'action.
  const minTableWidth = columns.reduce(
    (sum, c) => sum + (typeof c.width === 'number' ? c.width : 0),
    160,
  );

  return (
    <div>
      <PageHeader
        title={title}
        actions={
          <Button icon={<icons.refresh size={16} />} onClick={() => void load()}>
            {t('Actualiser')}
          </Button>
        }
      />
      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Input.Search
            aria-label={t('Rechercher dans la liste')}
            allowClear
            style={{ maxWidth: 420 }}
            placeholder={t('Rechercher un document, un bénéficiaire, un motif…')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(v) => setQuery((q) => ({ ...q, search: v.trim() || undefined, page: 1 }))}
          />
          <ListBody
            loading={loading}
            loaded={loaded}
            failed={loadFailed}
            accessDenied={denied}
            onRetry={load}
            columns={columns.length}
          >
            <Table<LendingRow>
              rowKey="lendingDocumentDetailId"
              dataSource={data.rows}
              columns={columns}
              loading={loading}
              size={density === 'consultation' ? 'middle' : 'small'}
              scroll={{ x: minTableWidth }}
              onChange={onTableChange}
              locale={{
                emptyText: (
                  <EmptyState
                    compact
                    icon={icon}
                    title={lendingEmptyTitle(t, canReturn, query.search)}
                  />
                ),
              }}
              pagination={{
                current: data.page,
                pageSize: data.pageSize,
                total: data.total,
                showSizeChanger: true,
                pageSizeOptions: ['10', '25', '50', '100'],
                // Une ligne = un document communiqué.
                showTotal: (total) => tn(total, '{count} document', '{count} documents'),
              }}
            />
          </ListBody>
        </Space>
      </Card>
    </div>
  );
}
