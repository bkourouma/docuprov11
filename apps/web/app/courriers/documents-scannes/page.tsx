'use client';

import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Grid, Modal, Space, Table, Typography, Upload } from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { LinkButton } from '../../components/LinkButton';
import { CountBadge } from '../../components/CountBadge';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { useNotify } from '../../components/feedback';
import { ApiError, errorMessage } from '../../lib/api';
import { AccessDenied } from '../../components/AccessDenied';
import { fontSize } from '../../theme/tokens';
import { PdfViewer } from '../../components/viewer/PdfViewer';
import { TableSkeleton } from '../../components/skeletons';
import { icons } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import {
  fetchScannedBlobUrl,
  listScannedDocuments,
  uploadScannedDocument,
  type ScannedDocumentRow,
} from '../../lib/courriers';

/** Extensions acceptées au dépôt — doit rester aligné sur ACCEPTED_EXTENSIONS côté API (§07). */
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.tiff,.tif';

export default function DocumentsScannesPage() {
  const { t, tn, dir, format } = useT();
  const { message } = App.useApp();
  const notify = useNotify();
  const [rows, setRows] = useState<ScannedDocumentRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [firstLoad, setFirstLoad] = useState(true);
  // Échec de lecture de la file : dit à l'écran (jamais « aucun document en attente ») et relançable.
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{ scan: ScannedDocumentRow; url: string | null } | null>(
    null,
  );
  const [previewLoading, setPreviewLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listScannedDocuments({ page, pageSize });
      setRows(res.rows);
      setTotal(res.total);
      setLoadFailed(false);
      setForbidden(false);
    } catch (e) {
      setLoadFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      setLoading(false);
      setFirstLoad(false);
    }
  }, [page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  // Dépôt d'un ou plusieurs fichiers : un par un (même appel qu'un dépôt unique), séquentiellement.
  // Un fichier refusé ne bloque pas les suivants ; le bilan nomme chaque échec (fichier : motif).
  const doUpload = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      setUploading(true);
      try {
        let ok = 0;
        const failures: Array<{ name: string; reason: string }> = [];
        for (const file of files) {
          try {
            await uploadScannedDocument(file);
            ok += 1;
          } catch (e) {
            failures.push({ name: file.name, reason: errorMessage(e, t('Dépôt impossible.'), t) });
          }
        }
        if (failures.length === 0) {
          message.success(
            files.length === 1
              ? t('« {nom} » déposé.', { nom: files[0]?.name ?? t('Document') })
              : tn(ok, '{count} document déposé.', '{count} documents déposés.'),
          );
        } else if (files.length === 1) {
          message.error(failures[0]?.reason ?? t('Dépôt impossible.'));
        } else {
          message.open({
            type: ok > 0 ? 'warning' : 'error',
            duration: 10,
            content: (
              <div style={{ textAlign: 'start' }}>
                {ok > 0
                  ? t('{ok} sur {total} documents déposés.', { ok, total: files.length })
                  : t('Aucun des {total} documents n’a pu être déposé.', { total: files.length })}
                {failures.map((f, i) => (
                  // Deux fichiers déposés peuvent porter le même nom : l'indice rend la clé unique.
                  <div key={`${i}-${f.name}`}>
                    {t('{nom} : {motif}', { nom: f.name, motif: f.reason })}
                  </div>
                ))}
              </div>
            ),
          });
        }
        // Un seul chargement : changer `page` relance déjà le chargement (effet ci-dessus).
        if (ok > 0 && page !== 1) setPage(1);
        else await load();
      } finally {
        setUploading(false);
      }
    },
    [load, message, page, t, tn],
  );

  // Aperçu (§07) : blob révoqué à la fermeture pour ne pas fuiter le binaire en mémoire.
  const openPreview = useCallback(
    async (scan: ScannedDocumentRow) => {
      setPreviewLoading(true);
      setPreview({ scan, url: null });
      try {
        const url = await fetchScannedBlobUrl(scan.mailScannedDocumentId);
        if (!url) message.error(t('Aperçu indisponible (fichier introuvable).'));
        setPreview({ scan, url });
      } catch (e) {
        setPreview(null);
        notify.error(e, t('Aperçu impossible.'));
      } finally {
        setPreviewLoading(false);
      }
    },
    [message, notify, t],
  );

  const closePreview = useCallback(() => {
    setPreview((p) => {
      if (p?.url) URL.revokeObjectURL(p.url);
      return null;
    });
  }, []);

  // Sous 768 px : une seule colonne, chaque ligne empile le fichier, la date de scan et les deux
  // actions (trois colonnes + « Enregistrer » ne tiennent pas entre 576 et 767 px). À partir de
  // 768 px, trois colonnes. (`screens.md` est indéfini avant la mesure : on reste alors sur la
  // disposition large.)
  const screens = Grid.useBreakpoint();
  const compact = screens.md === false;

  // Cibles de 40 px (action de ligne), 44 px en disposition étroite ; « Enregistrer » est un seul
  // lien (un seul arrêt de tabulation), navigué sans rechargement au clic simple.
  const renderActions = (r: ScannedDocumentRow, minHeight: number) => (
    <Space wrap>
      <Button
        type="link"
        style={{ minHeight }}
        loading={previewLoading && preview?.scan.mailScannedDocumentId === r.mailScannedDocumentId}
        disabled={previewLoading}
        onClick={() => void openPreview(r)}
      >
        {t('Consulter')}
      </Button>
      <LinkButton
        style={{ minHeight }}
        href={`/courriers/enregistrement?scanId=${r.mailScannedDocumentId}`}
        icon={<icons.add size={15} />}
      >
        {t('Enregistrer')}
      </LinkButton>
    </Space>
  );

  const columns: TableColumnsType<ScannedDocumentRow> = compact
    ? [
        {
          title: t('Fichier'),
          key: 'fileName',
          render: (_, r) => (
            <Space direction="vertical" size={4} style={{ width: '100%' }}>
              {/* Chasse fixe : la coupure est permise à l'intérieur du nom. */}
              <span className="da-mono" style={{ overflowWrap: 'anywhere' }}>
                {r.fileName ?? '—'}
              </span>
              <Typography.Text type="secondary">
                {format.dateTime(r.dateScanned)}
              </Typography.Text>
              {renderActions(r, 44)}
            </Space>
          ),
        },
      ]
    : [
        {
          title: t('Fichier'),
          dataIndex: 'fileName',
          key: 'fileName',
          // Le nom passe à la ligne : d'un seul tenant, il poussait les actions hors écran.
          render: (v: string | null) =>
            v ? (
              <span className="da-mono" style={{ overflowWrap: 'anywhere' }}>
                {v}
              </span>
            ) : (
              '—'
            ),
        },
        {
          title: t('Scanné le'),
          dataIndex: 'dateScanned',
          key: 'dateScanned',
          width: 170,
          render: (v: string) => format.dateTime(v),
        },
        {
          title: '',
          key: 'actions',
          width: 260,
          align: dir === 'rtl' ? 'left' : 'right',
          render: (_, r) => renderActions(r, 40),
        },
      ];

  const onChange = (pagination: TablePaginationConfig) => {
    setPage(pagination.current ?? 1);
    setPageSize(pagination.pageSize ?? 25);
  };

  return (
    <div>
      <PageHeader
        title={t('Documents scannés')}
        actions={
          // Rangée qui se replie : la phrase passe à la ligne si la place manque (`flex: 1 1 auto`,
          // `minWidth: 0`), le bouton reste entier (`flexShrink: 0`).
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', minWidth: 0 }}>
            <span
              id="depot-formats"
              style={{
                flex: '1 1 auto',
                minWidth: 0,
                fontSize: fontSize.sm,
                color: 'var(--ant-color-text-secondary)',
              }}
            >
              {t('Formats acceptés : PDF, JPG, PNG, TIFF. Plusieurs fichiers à la fois.')}
            </span>
            <span style={{ flexShrink: 0, display: 'inline-flex' }}>
            <Upload
              accept={ACCEPT}
              multiple
              disabled={uploading}
              showUploadList={false}
              beforeUpload={(file, fileList) => {
                // Appelé une fois par fichier déposé : seul le premier lance le dépôt de toute la
                // sélection (un par un, dans l'ordre).
                if (file === fileList[0]) void doUpload(fileList as unknown as File[]);
                return Upload.LIST_IGNORE; // dépôt géré à la main : pas de requête AntD ni de liste
              }}
            >
              <Button
                type="primary"
                loading={uploading}
                aria-describedby="depot-formats"
                icon={<icons.add size={16} />}
              >
                {t('Déposer un document')}
              </Button>
            </Upload>
            </span>
          </div>
        }
      />
      <Card
        className="da-flush-card"
        styles={{ body: { padding: 0 } }}
        title={
          firstLoad && loading ? (
            t('Chargement…')
          ) : loadFailed && rows.length === 0 ? (
            t('Documents en attente')
          ) : (
            <CountBadge
              value={format.number(total)}
              label={tn(total, 'document en attente', 'documents en attente')}
            />
          )
        }
        extra={
          <Button icon={<icons.refresh size={15} />} onClick={() => void load()}>
            {t('Rafraîchir')}
          </Button>
        }
      >
        {firstLoad && loading ? (
          <TableSkeleton rows={6} columns={3} />
        ) : forbidden ? (
          <AccessDenied />
        ) : loadFailed && rows.length === 0 ? (
          <LoadFailure
            title={t('La file des documents scannés n’a pas pu être chargée.')}
            onRetry={load}
          />
        ) : total === 0 && !loading ? (
          <EmptyState icon="scan" title={t('Aucun document scanné en attente')} />
        ) : (
          // Un seul niveau d'explication : la description de page (et le rappel des formats près
          // du dépôt) disent déjà à quoi sert « Enregistrer » — pas de rappel au-dessus de la
          // table.
          <>
            {loadFailed && (
              <LoadFailure
                variant="inline"
                title={t('L’actualisation de la file a échoué. La liste affichée peut ne plus être à jour.')}
                onRetry={load}
              />
            )}
            <Table<ScannedDocumentRow>
              rowKey="mailScannedDocumentId"
              columns={columns}
              dataSource={rows}
              loading={loading && !firstLoad}
              // Écran de production : densité resserrée.
              size="small"
              scroll={compact ? undefined : { x: 640 }}
              pagination={{
                current: page,
                pageSize,
                total,
                showSizeChanger: true,
                pageSizeOptions: [10, 25, 50, 100],
                showTotal: (n) =>
                  tn(n, '{count} document', '{count} documents', { count: format.number(n) }),
              }}
              onChange={onChange}
            />
          </>
        )}
      </Card>

      {/*
        Aperçu inline du dépôt (§07) — consultation avant enregistrement. Même cadrage que le
        tiroir d'aperçu du détail courrier (`MailDetailPage`) : la visionneuse occupe toute la
        surface, bord à bord, et suit la hauteur de la fenêtre. La hauteur figée précédente
        (`calc(100vh - 240px)` sur un `<div>` intérieur) laissait ~66 px de fenêtre inutilisés
        quelle que soit la taille de l'écran, et amputait la zone de lecture d'un tiers.
      */}
      <Modal
        open={preview != null}
        onCancel={closePreview}
        width="min(1100px, 96vw)"
        style={{ top: 24 }}
        destroyOnHidden
        title={preview?.scan.fileName ?? t('Document scanné')}
        // Pas de pied : la croix et Échap ferment déjà, comme dans le tiroir — et les 57 px
        // gagnés reviennent à la lecture.
        footer={null}
        styles={{
          // Le padding est déplacé du conteneur vers l'en-tête : le corps peut ainsi aller d'un
          // bord à l'autre, comme le `Drawer` dont le body est déjà en `padding: 0`.
          // La fenêtre est calée sur la hauteur d'écran (moins les 24 px de marge haute et basse)
          // et le corps prend simplement ce que l'en-tête laisse : pas de constante à réajuster
          // si celui-ci change de taille, ni de titre long qui ferait déborder.
          content: {
            padding: 0,
            overflow: 'hidden',
            height: 'calc(100vh - 48px)',
            display: 'flex',
            flexDirection: 'column',
          },
          header: {
            flex: 'none',
            padding: '16px 24px',
            marginBottom: 0,
            borderBottom: '1px solid var(--ant-color-border-secondary)',
          },
          body: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <PdfViewer
          src={preview?.url ?? null}
          loading={previewLoading}
          fileName={preview?.scan.fileName ?? 'document.pdf'}
          style={{ flex: 1, minHeight: 0, border: 'none', borderRadius: 0 }}
          empty={<EmptyState compact icon="document" title={t('Aperçu indisponible')} />}
        />
      </Modal>
    </div>
  );
}
