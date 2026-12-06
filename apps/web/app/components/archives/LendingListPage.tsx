'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Input, Popconfirm, Space, Table, Typography } from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import Link from 'next/link';
import dayjs from 'dayjs';
import { PageHeader } from '../PageHeader';
import { EmptyState } from '../EmptyState';
import { StateMark } from '../StateMark';
import { useNotify } from '../feedback';
import { ListBody } from './ListBody';
import { lateLabel } from './delay';
import { count } from './wording';
import { icons, type IconName } from '../../theme/icons';
import {
  lendingsApi,
  type LendingResult,
  type LendingRow,
  type ListQuery,
} from '../../lib/archives';
import { isForbidden } from './forbidden';

const fmt = (iso: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '—');
const fmtDt = (iso: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY HH:mm') : '—');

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
      notify.error(e, 'Chargement de la liste impossible.');
    } finally {
      setLoading(false);
    }
    // `fetch` est une méthode d'un objet de module (`lendingsApi.out`…), donc d'identité stable :
    // la citer en dépendance est exact et ne provoque pas de rechargement en boucle.
  }, [fetch, query, notify]);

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
          ? `Document n° ${row.documentId} retourné — la communication est close`
          : `Document n° ${row.documentId} retourné`,
      );
    } catch (e) {
      notify.error(e, `Retour du document n° ${row.documentId} impossible.`);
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
      title: 'N°',
      key: 'documentId',
      width: 80,
      sorter: true,
      render: (_, r) => <Typography.Text className="da-mono">{r.documentId}</Typography.Text>,
    },
    {
      title: 'Document',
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
            title: 'Bénéficiaire',
            key: 'beneficiary',
            sorter: true,
            render: (_: unknown, r: LendingRow) => r.fullName,
          },
        ]),
    {
      title: 'Motif',
      key: 'motive',
      sorter: true,
      render: (_, r) =>
        r.lendingMotiveName ?? <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: 'Début',
      key: 'startDate',
      width: 120,
      sorter: true,
      render: (_, r) => fmt(r.startDate),
    },
    {
      title: 'Retour prévu',
      key: 'projectedReturnDate',
      width: 165,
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
              title="Date de retour prévue dépassée"
            >
              {lateLabel(r.projectedReturnDate)}
            </StateMark>
          </Space>
        ) : (
          fmt(r.projectedReturnDate)
        ),
    },
    {
      title: 'Retour effectif',
      key: 'returnedDate',
      width: 160,
      sorter: true,
      // Le serveur borne chaque écran à un seul cas (rendu pour l'historique, en cours pour les
      // deux listes de travail) : un badge y serait constant, donc muet — la date suffit.
      render: (_, r) =>
        r.returnedDate ? (
          fmtDt(r.returnedDate)
        ) : (
          <Typography.Text type="secondary">en cours</Typography.Text>
        ),
    },
    ...(canReturn
      ? ([
          {
            title: '',
            key: 'actions',
            width: 120,
            align: 'center',
            // Épinglée à droite : sur un petit écran, le geste du jour ne défile pas hors de vue.
            fixed: 'right',
            render: (_, r: LendingRow) => {
              const busy = returning.has(r.lendingDocumentDetailId);
              return (
                <Popconfirm
                  title="Enregistrer le retour de ce document ?"
                  description="Il réintègre l'archive et redevient communicable."
                  okText="Enregistrer le retour"
                  cancelText="Annuler"
                  disabled={busy}
                  onConfirm={() => void doReturn(r)}
                >
                  <Button icon={<icons.check size={14} />} loading={busy} disabled={busy}>
                    Retour
                  </Button>
                </Popconfirm>
              );
            },
          },
        ] as TableColumnsType<LendingRow>)
      : []),
  ];

  return (
    <div>
      <PageHeader
        title={title}
        actions={
          <Button icon={<icons.refresh size={16} />} onClick={() => void load()}>
            Actualiser
          </Button>
        }
      />
      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Input.Search
            aria-label="Rechercher dans la liste"
            allowClear
            style={{ maxWidth: 420 }}
            placeholder="Rechercher un document, un bénéficiaire, un motif…"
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
              scroll={{ x: 'max-content' }}
              onChange={onTableChange}
              locale={{
                emptyText: (
                  <EmptyState
                    compact
                    icon={icon}
                    title={
                      canReturn ? 'Aucune communication en cours' : 'Aucune communication terminée'
                    }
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
                showTotal: (t) => count(t, 'document', 'documents'),
              }}
            />
          </ListBody>
        </Space>
      </Card>
    </div>
  );
}
