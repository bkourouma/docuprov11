'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Button, Card, Grid, Table } from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { TableRowSelection } from 'antd/es/table/interface';
import dayjs from 'dayjs';
import { destinataireLabel, type MailListResult, type MailSummary } from '../../lib/courriers';
import { ApiError } from '../../lib/api';
import { SELECTION_COLUMN_WIDTH } from '../../theme/tokens';
import { AccessDenied } from '../AccessDenied';
import { CountBadge } from '../CountBadge';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { TableSkeleton } from '../skeletons';
import { deadlineDelay, fmt } from './mailFormat';
import { useT } from '../../i18n/LocaleProvider';
import { memoriserAdresse, stockageSession } from './listeRetour';
import {
  DEFAULT_WORKLIST_PAGE,
  DEFAULT_WORKLIST_PAGE_SIZE,
  parseWorklistQuery,
  serializeWorklistQuery,
} from './MailWorklist.query';
import { MailStatusTag, MailTypeTag } from './tags';
import { autoDirCell, startSide } from './textDirection';

/**
 * Cible tactile ≥ 40 px sur les boutons d'action de ligne. Contrainte : ces boutons sont
 * fournis par les pages appelantes via `extraColumns`, ils ne peuvent donc être agrandis que
 * par une règle descendante portée par le tableau lui-même — l'agrandissement passe par la
 * boîte du bouton, jamais par la taille de l'icône. Le padding vertical de leur cellule leur
 * est rendu, sinon la ligne passerait de 36 à 54 px et perdrait la densité de production.
 */
const ROW_ACTION_HIT_AREA = [
  '[&_.ant-table-tbody_.ant-btn:not(.da-objet-open)]:h-[40px]',
  '[&_.ant-table-tbody_.ant-btn:not(.da-objet-open)]:min-w-[40px]',
  '[&_.ant-table-tbody_td:has(.ant-btn:not(.da-objet-open))]:py-0',
  '[&_.ant-table-tbody_td:has(.ant-btn:not(.da-objet-open))]:align-middle',
].join(' ');

/**
 * Indicateur visuel « en retard / bientôt échu » dans la colonne Date butoir. Volontairement
 * DISTINCT du système de paliers exacts de `dateButoireAlert` (7/3/1/0/-1/-2/-3, réservé aux
 * rappels planifiés e-mail + `DeadlineAlert`) : ici on veut un signal continu, visible d'un coup
 * d'œil sur toute ligne en retard ou proche de l'échéance — pas seulement les jours pile.
 *
 * Les deux teintes passent par les variables de thème, qui portent les dérivés FORTS AA de la
 * palette (`colorError` = danger, `colorWarning` = warning) : lisibles en texte sur les deux
 * fonds de carte, alors que les vifs correspondants ne le seraient pas.
 */
/** Jours de retard d'un courrier non traité (0 = à l'heure, sans échéance ou déjà traité). */
function daysLate(iso: string | null, treated: boolean): number {
  if (!iso || treated) return 0;
  const deadline = dayjs(iso);
  if (!deadline.isValid()) return 0;
  return Math.max(0, dayjs().startOf('day').diff(deadline.startOf('day'), 'day'));
}

function DateButoireCell({ iso, treated }: { iso: string | null; treated: boolean }) {
  const { t, locale } = useT();
  if (!iso) return <>—</>;
  const deadline = dayjs(iso);
  if (!deadline.isValid()) return <>{fmt(iso, locale)}</>;
  if (treated) return <>{fmt(iso, locale)}</>;

  // Le délai est TOUJOURS écrit à côté de la date : « retard 3 j », « aujourd'hui »,
  // « dans 2 j ». La couleur ne fait que le renforcer — rouge en retard, ambre à trois
  // jours ou moins — elle ne porte jamais seule l'état (WCAG 1.4.1).
  const delay = deadlineDelay(iso, dayjs(), t);
  if (!delay) return <>{fmt(iso, locale)}</>;
  if (delay.tone === 'late') {
    return (
      <span style={{ color: 'var(--ant-color-error)', fontWeight: 600, whiteSpace: 'nowrap' }}>
        {fmt(iso, locale)} · {delay.label}
      </span>
    );
  }
  if (delay.tone === 'soon') {
    return (
      <span style={{ color: 'var(--ant-color-warning)', fontWeight: 600, whiteSpace: 'nowrap' }}>
        {fmt(iso, locale)} · {delay.label}
      </span>
    );
  }
  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      {fmt(iso, locale)}
      <span style={{ color: 'var(--ant-color-text-secondary)' }}> · {delay.label}</span>
    </span>
  );
}

/**
 * Grille de worklist courrier réutilisable (files Contrôle/Suivi/Validation/Départ). Pagination
 * serveur ; pas de tri d'en-tête (les endpoints de file ne trient pas — évite le tri cassé §06).
 *
 * Table de PRODUCTION : `size="small"` (lignes ≈ 32-36 px via `cellPaddingBlockSM` du thème).
 *
 * Signature « Registre » : le N° d'enregistrement tient la MARGE (colonne `da-marge` : calée
 * à droite, bordée du double filet rouge), et le pied de table donne le nombre de lignes de
 * la page et celles qui restent à reporter sur les pages suivantes. Une ligne en retard a son numéro de
 * marge en rouge, et les retards de la page sont annoncés en tête de carte.
 *
 * Sous 768 px la date butoir est rappelée sous l'objet et la marge se resserre : le retard
 * reste visible sans faire défiler le tableau.
 * `hideStatusColumn`/`hideDeadlineColumn` restent à `false` par défaut ; ce sont les pages qui
 * masquent ces colonnes, choix conservé tel quel.
 */
export function MailWorklist({
  load,
  refreshSignal = 0,
  extraColumns,
  rowSelection,
  onOpen,
  getHref,
  emptyTitle,
  hideStatusColumn = false,
  hideDeadlineColumn = false,
}: {
  load: (page: number, pageSize: number) => Promise<MailListResult>;
  refreshSignal?: number;
  extraColumns?: TableColumnsType<MailSummary>;
  rowSelection?: TableRowSelection<MailSummary>;
  onOpen?: (mail: MailSummary) => void;
  /** Adresse de la fiche : l'objet devient un vrai lien (clic droit, nouvel onglet) ; prime sur `onOpen`. */
  getHref?: (mail: MailSummary) => string;
  emptyTitle?: string;
  hideStatusColumn?: boolean;
  hideDeadlineColumn?: boolean;
}) {
  const { t, tn, dir } = useT();
  const router = useRouter();
  const pathname = usePathname();
  // `md === false` et non `!screens.md` : au premier rendu le point de rupture est inconnu,
  // et un écran de bureau ne doit pas passer une image en mise en page étroite.
  const screens = Grid.useBreakpoint();
  const narrow = screens.md === false;
  // Sous 576 px (palier `sm` d'Ant Design) les colonnes secondaires se masquent : le numéro,
  // l'objet avec son échéance et l'état identifient la ligne, la fiche donne le reste.
  const compact = screens.sm === false;
  const [rows, setRows] = useState<MailSummary[]>([]);
  const [total, setTotal] = useState(0);
  // Page et taille de page vivent dans l'URL (`?page=2&pageSize=50`, seulement l'écart au défaut) :
  // au retour d'une fiche, la file se rouvre là où on l'a quittée. L'URL n'est lue qu'au montage,
  // dans un effet (jamais pendant le rendu serveur) ; le premier chargement attend cette lecture,
  // sinon la page 1 serait demandée avant la bonne page.
  const [page, setPage] = useState(DEFAULT_WORKLIST_PAGE);
  const [pageSize, setPageSize] = useState(DEFAULT_WORKLIST_PAGE_SIZE);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [firstLoad, setFirstLoad] = useState(true);
  // Échec du chargement : un registre qui n'a pas pu être lu ne doit pas s'annoncer vide.
  const [failed, setFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel, sans « Réessayer » (relancer ne changerait rien).
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const q = parseWorklistQuery(window.location.search);
    setPage(q.page);
    setPageSize(q.pageSize);
    setReady(true);
    memoriserAdresse(stockageSession(), pathname, `${pathname}${window.location.search}`);
    // Lecture au montage seulement : le chemin d'une file ne change pas.
  }, []);

  /** Change de page et l'écrit dans l'URL, sans remonter en haut de l'écran. */
  const goTo = useCallback(
    (nextPage: number, nextSize: number) => {
      setPage(nextPage);
      setPageSize(nextSize);
      const search = serializeWorklistQuery(
        { page: nextPage, pageSize: nextSize },
        window.location.search,
      );
      router.replace(`${pathname}${search}`, { scroll: false });
      memoriserAdresse(stockageSession(), pathname, `${pathname}${search}`);
    },
    [router, pathname],
  );

  const fetchPage = useCallback(async () => {
    setLoading(true);
    let moved = false;
    try {
      const res = await load(page, pageSize);
      // Page devenue vide (derniers courriers traités ailleurs, lien ancien) : on revient
      // à la dernière page qui existe plutôt que d'annoncer un registre vide.
      if (res.rows.length === 0 && res.total > 0 && page > 1) {
        moved = true;
        goTo(Math.max(1, Math.ceil(res.total / pageSize)), pageSize);
        return;
      }
      setRows(res.rows);
      setTotal(res.total);
      setFailed(false);
      setForbidden(false);
    } catch (e) {
      // Ni toast ni message brut : l'échec est dit dans la carte (bloc ou bandeau) avec « Réessayer ».
      setFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      // Page recalée : le chargement de la bonne page suit, le tableau reste en attente.
      if (!moved) {
        setLoading(false);
        setFirstLoad(false);
      }
    }
  }, [load, page, pageSize, goTo]);

  useEffect(() => {
    if (!ready) return;
    void fetchPage();
  }, [ready, fetchPage, refreshSignal]);

  const columns: TableColumnsType<MailSummary> = [
    {
      // Écran étroit : l'en-tête se réduit à « N° » pour que la marge ne prenne pas 40 %
      // de la ligne.
      title: narrow ? t('N°') : t('N° enregistrement'),
      dataIndex: 'nReference',
      key: 'nReference',
      width: narrow ? 116 : 148,
      // La marge numérotée du registre : le numéro, en gras, à gauche du double filet rouge.
      className: 'da-marge',
      render: (v: string | null) => v ?? '—',
    },
    {
      title: t('Objet'),
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (v: string, r) => (
        <>
          {/* `dir="auto"` : la troncature suit le sens du texte saisi, pas celui de l'interface. */}
          <span className="da-objet-line" dir="auto" style={{ textAlign: startSide(dir) }}>
            {getHref ? (
              <Link href={getHref(r)}>{v}</Link>
            ) : onOpen ? (
              // Vrai bouton (focus clavier, Entrée / Espace) rendu en lien, sans marge ni hauteur
              // parasite : le titre reste sur une ligne ellipsée.
              <Button
                type="link"
                className="da-objet-open"
                dir="auto"
                onClick={() => onOpen(r)}
                style={{
                  padding: 0,
                  height: 'auto',
                  minWidth: 0,
                  maxWidth: '100%',
                  display: 'block',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  textAlign: startSide(dir),
                }}
              >
                {v}
              </Button>
            ) : (
              v
            )}
          </span>
          {/* Rappel de l'échéance sous l'objet, affiché sous 768 px seulement (globals.css) :
              la colonne « Date butoir » y est hors écran. */}
          {!hideDeadlineColumn && r.dateButoire && (
            <span className="da-objet-due">
              <DateButoireCell iso={r.dateButoire} treated={r.dateTraited != null} />
            </span>
          )}
        </>
      ),
    },
    {
      title: t('Sens'),
      dataIndex: 'mailType',
      key: 'mailType',
      width: 84,
      responsive: ['sm' as const],
      render: (v: number) => <MailTypeTag mailType={v} />,
    },
    {
      title: t('Correspondant'),
      key: 'externalEntity',
      width: 144,
      responsive: ['sm' as const],
      ellipsis: true,
      onCell: autoDirCell(dir),
      render: (_, r) => r.externalEntity?.label || '—',
    },
    {
      title: t('Destinataire'),
      key: 'destinataire',
      width: 140,
      responsive: ['sm' as const],
      ellipsis: true,
      onCell: autoDirCell(dir),
      render: (_, r) => destinataireLabel(r),
    },
    ...(hideStatusColumn
      ? []
      : [
          {
            title: t('Statut'),
            dataIndex: 'status',
            key: 'status',
            width: 120,
            render: (v: number) => <MailStatusTag status={v} />,
          },
        ]),
    ...(hideDeadlineColumn
      ? []
      : [
          {
            title: t('Date butoir'),
            dataIndex: 'dateButoire',
            key: 'dateButoire',
            // « 19/11/2026 · retard 3 j » doit tenir sur une ligne.
            width: 168,
            responsive: ['sm' as const],
            render: (v: string | null, r: MailSummary) => (
              <DateButoireCell iso={v} treated={r.dateTraited != null} />
            ),
          },
        ]),
    ...(extraColumns ?? []),
  ];

  // Retards de la page. Ils ne sont comptés que si la colonne « Date butoir » est affichée :
  // annoncer une alerte que la liste ne montre pas n'aurait pas de sens.
  const isLate = (r: MailSummary) =>
    !hideDeadlineColumn && daysLate(r.dateButoire, r.dateTraited != null) > 0;
  const lateOnPage = rows.filter(isLate).length;
  // Lignes restant sur les pages suivantes : le « à reporter » du pied de registre.
  const carriedOver = Math.max(0, total - page * pageSize);
  const lignes = (n: number) => tn(n, '{count} ligne', '{count} lignes');

  // Largeur minimale du tableau : la somme des colonnes à largeur fixe, plus 184 px garantis
  // à « Objet » (la seule colonne élastique). Le total (924 px sur la file de suivi) tient dans
  // les 926 px qu'offre la carte à 1280 px, panneau de navigation ouvert ; au-dessus, « Objet » absorbe la place restante,
  // en dessous le tableau défile au lieu d'écraser l'objet — et plus jamais il ne pousse la
  // date butoir hors de l'écran, comme le faisait `x: 'max-content'` sur un objet long.
  // Colonnes réellement affichées : sous 576 px, celles marquées `responsive: ['sm']` n'y sont pas.
  const visibleColumns = columns.filter((c) => !(compact && c.responsive?.includes('sm')));
  const fixedWidth = visibleColumns.reduce(
    (sum, c) => sum + (typeof c.width === 'number' ? c.width : 0),
    0,
  );
  // Écran étroit : l'objet n'a besoin que de 120 px, il s'ellipse et l'échéance est sous lui.
  const minTableWidth = fixedWidth + (compact ? 120 : 184) + (rowSelection ? SELECTION_COLUMN_WIDTH : 0);
  // Pas de liste à montrer : refus d'accès (même avec des lignes périmées) ou lecture en échec
  // sans aucune ligne.
  const denied = forbidden && !loading;
  const failedEmpty = failed && rows.length === 0 && !loading;

  /** Formulation unique du comptage : le titre de carte et le pied de pagination ne divergent plus. */
  const courriersLabel = (n: number) => tn(n, 'courrier', 'courriers');

  const onChange = (pagination: TablePaginationConfig) => {
    goTo(pagination.current ?? 1, pagination.pageSize ?? DEFAULT_WORKLIST_PAGE_SIZE);
  };

  return (
    <Card
      // Le tableau EST le papier du registre : il court d'un bord à l'autre de la carte.
      styles={{ body: { padding: 0 } }}
      title={
        // Le compteur garde sa place pendant le chargement : plus de titre « Chargement… »
        // brut, donc plus de saut de l'en-tête de carte à l'arrivée des données. Les retards
        // de la page sont annoncés ici, en tête : c'est ce que le décideur lit en premier.
        // Lecture en échec : pas de tête du tout — un comptage n'aurait aucun sens à côté du
        // message d'erreur.
        denied || failedEmpty ? undefined : (
          <span className="da-list-head">
            {firstLoad && loading ? (
              // Pluriel par défaut pendant le premier chargement (3 : forme « few » en arabe).
              <CountBadge value="…" label={courriersLabel(3)} />
            ) : (
              <CountBadge value={total} label={courriersLabel(total)} />
            )}
            {lateOnPage > 0 && (
              <span className="da-list-late">
                {t('{count} en retard sur cette page', { count: lateOnPage })}
              </span>
            )}
          </span>
        )
      }
    >
      {firstLoad && loading ? (
        <div style={{ padding: 24 }}>
          <TableSkeleton rows={8} columns={visibleColumns.length} />
        </div>
      ) : denied ? (
        // Refus d'accès : ce n'est pas une panne, aucun « Réessayer ».
        <div style={{ padding: 24 }}>
          <AccessDenied />
        </div>
      ) : failedEmpty ? (
        // Échec de lecture : dit comme tel, avec de quoi relancer — jamais « aucun courrier ».
        <div style={{ padding: 24 }}>
          <LoadFailure title={t('La liste n’a pas pu être chargée')} onRetry={fetchPage} />
        </div>
      ) : total === 0 && !loading ? (
        <div style={{ padding: 24 }}>
          <EmptyState icon="mail" title={emptyTitle ?? t('Aucun courrier')} />
        </div>
      ) : (
        <>
          {/* Actualisation manquée alors que des lignes sont déjà affichées : elles peuvent être périmées. */}
          {failed && !loading && (
            <div style={{ padding: '16px 24px 0' }}>
              <LoadFailure variant="inline" onRetry={fetchPage} />
            </div>
          )}
          <Table<MailSummary>
            rowKey="mailId"
            className={`da-registre ${ROW_ACTION_HIT_AREA}`}
            columns={columns}
            dataSource={rows}
            loading={loading && !firstLoad}
            size="small"
            scroll={{ x: minTableWidth }}
            rowSelection={rowSelection}
            // Ligne en retard : son numéro de marge passe au rouge (globals.css).
            rowClassName={(r) => (isLate(r) ? 'da-row-late' : '')}
            summary={() => {
              // La colonne de sélection, quand elle existe, occupe l'indice 0.
              const offset = rowSelection ? 1 : 0;
              return (
                <Table.Summary>
                  <Table.Summary.Row>
                    {rowSelection && <Table.Summary.Cell index={0} />}
                    <Table.Summary.Cell index={offset} className="da-marge">
                      {lignes(rows.length)}
                    </Table.Summary.Cell>
                    <Table.Summary.Cell index={offset + 1} colSpan={visibleColumns.length - 1}>
                      {carriedOver > 0
                        ? tn(carriedOver, '{count} ligne à reporter', '{count} lignes à reporter')
                        : t('Fin du registre')}
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                </Table.Summary>
              );
            }}
            pagination={{
              current: page,
              pageSize,
              total,
              showSizeChanger: true,
              pageSizeOptions: [10, 25, 50, 100],
              // Le total est déjà en tête de carte : le pied dit où l'on est dans le registre.
              showTotal: (n) =>
                t('Folio {page} sur {total}', { page, total: Math.max(1, Math.ceil(n / pageSize)) }),
            }}
            onChange={onChange}
          />
        </>
      )}
    </Card>
  );
}
