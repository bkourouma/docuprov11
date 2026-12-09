'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, App, Button, Card, Descriptions, Drawer, List, Space, Tabs, Timeline, Typography } from 'antd';
import { PageHeader } from '../PageHeader';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { QueryState } from '../QueryState';
import { StateMark } from '../StateMark';
import { DetailSkeleton } from '../skeletons';
import { useConfirm } from '../feedback';
import { PdfViewer } from '../viewer/PdfViewer';
import { icons } from '../../theme/icons';
import { space } from '../../theme/tokens';
import { errorMessage } from '../../lib/api';
import { destinataireLabel, downloadDocument, treatRecipient } from '../../lib/courriers';
import { DeadlineAlert } from './DeadlineAlert';
import { ImputationForm } from './ImputationForm';
import { MailStatusTag, MailTypeTag } from './tags';
import { useMailWorkflow } from './useMailWorkflow';
import { DeadlineValue, fmt, fmtDt, imputationHistory } from './mailFormat';
import { choisirRetour, stockageSession } from './listeRetour';
import { useT } from '../../i18n/LocaleProvider';

/**
 * Largeur de confort des blocs de lecture (Descriptions, bandeaux). Sans plafond, sur un moniteur
 * large, la valeur s'éloigne tellement de son libellé que l'œil perd la ligne entre les deux.
 */
const CONTENT_MAX_WIDTH = 960;

/**
 * Hauteur des actions de ligne de liste. Les boutons `size="small"` d'AntD tombent à 28 px, très
 * en dessous de la cible pointable de 40 px visée par le relook (§6.9) — l'écart se paie sur les
 * listes de pièces, où l'on vise deux boutons voisins.
 */
const ROW_ACTION_HEIGHT = 40;

/**
 * Page complète de consultation d'un courrier, en onglets (indexation / imputations) — plus
 * d'espace qu'en popup. Le document ne s'affiche pas en permanence à côté : un bouton l'ouvre
 * dans un panneau coulissant, à la demande.
 *
 * Utilisée par le Contrôle (§06), le Parapheur (§08) et le Suivi (§09), chacun via sa route
 * `[mailId]` ; seuls les interrupteurs changent :
 *  - `canTreatImputations` (Parapheur, Suivi) : bouton « Traiter » + statut sur chaque imputation
 *    (§10). Le Contrôle le masque — le traitement se fait depuis le menu dédié du destinataire.
 *  - `canDeleteOwnImputations` (Contrôle) : une imputation peut être supprimée, mais seulement
 *    par son auteur (§08).
 *  - `showWorkflowActions` (Parapheur, Suivi) : actions d'état du courrier (§03.2) sous l'en-tête,
 *    comme dans le pied du `MailViewer` popup.
 */
export function MailDetailPage({
  mailId,
  listHref,
  listLabel,
  autoTreatOnOpen = false,
  allowArchive = true,
  showWorkflowActions = false,
  canTreatImputations = false,
  canDeleteOwnImputations = false,
  canAddImputations = true,
  showFilesTab = false,
  onlyMyImputations = false,
  extraActions,
}: {
  mailId: number | null;
  /** Liste d'origine — fil d'Ariane et « Retour à la liste ». */
  listHref: string;
  listLabel: string;
  /** §03.1 : traite les imputations « suivi » à l'ouverture (Parapheur). */
  autoTreatOnOpen?: boolean;
  /** §03.1 : l'archivage clôt le courrier — masqué au bureau d'ordre (§06). */
  allowArchive?: boolean;
  /** Actions d'état du courrier (§03.2) sous l'en-tête. */
  showWorkflowActions?: boolean;
  /** Bouton « Traiter » + statut sur chaque imputation (§10). */
  canTreatImputations?: boolean;
  /** Suppression d'une imputation par son auteur (§08). */
  canDeleteOwnImputations?: boolean;
  /** Bouton « Ajouter une imputation » + son formulaire. */
  canAddImputations?: boolean;
  /** Onglet « Fichiers » : toutes les pièces rattachées au courrier (§12/§13). */
  showFilesTab?: boolean;
  /**
   * §08 : n'afficher que les imputations de l'utilisateur et celles qu'il a créées. Le serveur
   * accorde la vue complète au destinataire principal du courrier (et à l'admin).
   */
  onlyMyImputations?: boolean;
  /** Boutons supplémentaires à côté de « Visualiser le courrier ». */
  extraActions?: ReactNode;
}) {
  const router = useRouter();
  const { message } = App.useApp();
  const { confirm } = useConfirm();
  const { t, tn, locale, dir, format } = useT();
  const [docOpen, setDocOpen] = useState(false);
  // État local (et non `act`) : télécharger ne mute pas le courrier, il ne faut donc ni le
  // recharger ni afficher un toast de succès — le fichier qui arrive est la confirmation.
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const downloadFile = async (mailDocumentId: number, documentId: number, label: string) => {
    setDownloadingId(mailDocumentId);
    try {
      if (!(await downloadDocument(documentId, label))) {
        message.error(t('Fichier introuvable : le binaire de ce document n’est pas disponible.'));
      }
    } catch (e) {
      message.error(errorMessage(e, t('Téléchargement impossible.'), t));
    } finally {
      setDownloadingId(null);
    }
  };

  const wf = useMailWorkflow({ mailId, autoTreatOnOpen, allowArchive, onlyMyImputations });
  const {
    mail,
    loading,
    loadError,
    notFound,
    reload,
    busy,
    viewerUrl,
    viewerLoading,
    setViewerDocumentId,
    impOpen,
    setImpOpen,
    act,
    runAction,
    deleteImputation,
    actorLabel,
    actions,
    currentUserGroupId,
  } = wf;

  // Retour à la liste avec ses filtres et sa page : la liste mémorise sa dernière adresse
  // (sessionStorage) ; sans mémoire valable, on rouvre la liste par défaut. Lu au clic seulement.
  const backToList = () => {
    router.push(choisirRetour(stockageSession(), listHref));
  };
  const backButton = <Button onClick={backToList}>{t('Retour à la liste')}</Button>;

  if (!mail) {
    // Une panne n'est pas « introuvable » (R1) : seul un 404 (ou l'absence d'identifiant) l'est.
    // Le refus d'accès (403) et la panne passent par QueryState, avec « Réessayer ».
    if (loading || (loadError != null && !notFound)) {
      return (
        <div>
          <PageHeader
            title={t('Courrier')}
            breadcrumb={[{ label: listLabel, href: listHref }, { label: t('Courrier') }]}
            actions={backButton}
          />
          <QueryState
            loading={loading}
            error={loadError}
            onRetry={reload}
            skeleton={<DetailSkeleton label={t('Chargement du courrier')} fields={6} />}
            failureTitle={t('Le courrier n’a pas pu être chargé')}
          />
        </div>
      );
    }
    // Id invalide ou courrier supprimé (404) : l'URL étant accessible en direct (favori, lien
    // périmé), ce cas est normal — on garde une porte de sortie.
    return (
      <div>
        <PageHeader
          title={t('Courrier introuvable')}
          breadcrumb={[{ label: listLabel, href: listHref }, { label: t('Introuvable') }]}
          actions={backButton}
        />
        <Card>
          <EmptyState icon="mail" title={t('Courrier introuvable')} />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={mail.title}
        breadcrumb={[
          { label: listLabel, href: listHref },
          { label: mail.nReference ?? `#${mail.mailId}` },
        ]}
        actions={backButton}
      />

      {/* Actualisation manquée : le courrier affiché reste lisible mais peut ne plus être à jour. */}
      {loadError != null && <LoadFailure variant="inline" onRetry={reload} />}

      {/* Statut courant du courrier (§8.H) — absent jusqu'ici de la page de détail, alors que la
          worklist d'origine l'affiche : un utilisateur arrivant par lien direct n'avait aucun
          moyen de le voir sans deviner depuis les onglets. */}
      <Space size={space.md} wrap style={{ marginBottom: space.md }}>
        <MailTypeTag mailType={mail.mailType} />
        <MailStatusTag status={mail.status} />
        {mail.dateButoire && (
          <span>
            {t('Date butoir :')}{' '}
            <DeadlineValue iso={mail.dateButoire} treated={mail.dateTraited != null} />
          </span>
        )}
      </Space>

      <DeadlineAlert dateButoire={mail.dateButoire} treated={mail.dateTraited != null} />

      {/* Boutons hors du PageHeader : un titre de courrier est un texte libre, potentiellement
          long, et le flex du header ne le rétrécit pas gracieusement s'il doit aussi les caser sur
          la même ligne (il finit par écraser le titre lettre par lettre). */}
      <Space wrap style={{ marginBottom: space.lg }}>
        <Button
          icon={<icons.view size={16} />}
          onClick={() => {
            setViewerDocumentId(null); // revient au document principal du courrier
            setDocOpen(true);
          }}
        >
          {t('Visualiser le courrier')}
        </Button>
        {extraActions}
        {showWorkflowActions &&
          actions.map((a) => (
            <Button
              key={a.key}
              type={a.type}
              loading={busy === a.key}
              onClick={() => runAction(a)}
            >
              {a.label}
            </Button>
          ))}
      </Space>

      <Card>
        <Tabs
          defaultActiveKey="courrier"
          items={[
            {
              key: 'courrier',
              label: t('Courrier'),
              children: (
                // Plafond de largeur : la carte occupe toute la page, mais une paire
                // libellé/valeur étirée sur 1600 px ne se lit plus.
                <div style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                  <Descriptions column={2} size="small" bordered>
                    <Descriptions.Item label={t('N° enregistrement')}>
                      {mail.nReference ? <span className="da-mono">{mail.nReference}</span> : '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('Date du courrier')}>
                      <span style={{ whiteSpace: 'nowrap' }}>{fmt(mail.date, locale)}</span>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('Enregistré le')}>
                      <span style={{ whiteSpace: 'nowrap' }}>
                        {fmtDt(mail.dateEnregistrementCourrier, locale)}
                      </span>
                    </Descriptions.Item>
                    <Descriptions.Item label={t('Correspondant')}>
                      {mail.externalEntity?.label || '—'}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('Destinataire')}>
                      {destinataireLabel(mail)}
                    </Descriptions.Item>
                    <Descriptions.Item label={t('Description')}>
                      {mail.description || '—'}
                    </Descriptions.Item>
                  </Descriptions>

                  {mail.documents.length > 1 && (
                    <Alert
                      type="info"
                      showIcon
                      style={{ marginTop: space.md }}
                      message={tn(
                        mail.documents.length,
                        "{count} document rattaché — l'aperçu affiche le premier.",
                        "{count} documents rattachés — l'aperçu affiche le premier.",
                      )}
                    />
                  )}
                </div>
              ),
            },
            {
              key: 'imputations',
              label: t('Imputations ({count})', { count: mail.inputations.length }),
              children: (
                <>
                  {canAddImputations && impOpen ? (
                    <div style={{ maxWidth: CONTENT_MAX_WIDTH }}>
                      <ImputationForm wf={wf} idPrefix="imp" />
                    </div>
                  ) : canAddImputations ? (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginBottom: space.md,
                      }}
                    >
                      <Button icon={<icons.add size={16} />} onClick={() => setImpOpen(true)}>
                        {t('Ajouter une imputation')}
                      </Button>
                    </div>
                  ) : null}
                  {mail.inputations.length === 0 ? (
                    <EmptyState compact icon="users" title={t('Aucune imputation')} />
                  ) : (
                    <List
                      size="small"
                      dataSource={[...mail.inputations].sort(
                        (a, b) => a.mailInputationId - b.mailInputationId,
                      )}
                      renderItem={(i) => {
                        const itemActions = [
                          // §10 : traitement des imputations d'un destinataire, sans forcer le
                          // statut du courrier (à la différence de « Marquer traité »).
                          ...(canTreatImputations && !i.dateTreated
                            ? [
                                <Button
                                  key="traiter"
                                  style={{ height: ROW_ACTION_HEIGHT }}
                                  loading={busy === `traiter-${i.userId}`}
                                  onClick={() =>
                                    void act(
                                      `traiter-${i.userId}`,
                                      () => treatRecipient(mail.mailId, i.userId),
                                      t('Imputations de {name} traitées.', { name: actorLabel(i.userId) }),
                                    )
                                  }
                                >
                                  {t('Traiter')}
                                </Button>,
                              ]
                            : []),
                          // Réservé à l'auteur (§08) : un destinataire ne supprime pas ce qu'un
                          // autre lui a imputé, seul celui qui l'a créée le peut.
                          ...(canDeleteOwnImputations &&
                          i.createdBy != null &&
                          i.createdBy === currentUserGroupId
                            ? [
                                <Button
                                  key="supprimer"
                                  danger
                                  style={{ height: ROW_ACTION_HEIGHT }}
                                  loading={busy === `supprimer-${i.mailInputationId}`}
                                  onClick={() =>
                                    confirm({
                                      title: t('Supprimer cette imputation ?'),
                                      content: t(
                                        'L’imputation à {name} ({type}) sera supprimée avec ses instructions et son échéance. Cette action est définitive.',
                                        { name: actorLabel(i.userId), type: i.type?.label ?? t('type inconnu') },
                                      ),
                                      kind: 'delete',
                                      onOk: async () => {
                                        await deleteImputation(i.mailInputationId);
                                      },
                                    })
                                  }
                                >
                                  {t('Supprimer')}
                                </Button>,
                              ]
                            : []),
                        ];
                        return (
                          <List.Item actions={itemActions.length ? itemActions : undefined}>
                            <List.Item.Meta
                              title={
                                <Space size={6} wrap>
                                  <Typography.Text strong>
                                    {i.type?.label ?? t('Type {id}', { id: i.mailInputationTypeId })}
                                  </Typography.Text>
                                  <Typography.Text type="secondary">
                                    {actorLabel(i.userId)}
                                  </Typography.Text>
                                  {canTreatImputations && (
                                    <StateMark tone={i.dateTreated ? 'success' : 'warning'}>
                                      {i.dateTreated ? t('Traitée') : t('En attente')}
                                    </StateMark>
                                  )}
                                </Space>
                              }
                              description={
                                <>
                                  {i.instructions && (
                                    <Typography.Paragraph
                                      style={{ marginBottom: 8 }}
                                      ellipsis={{ rows: 3, expandable: true, symbol: 'plus' }}
                                    >
                                      {i.instructions}
                                    </Typography.Paragraph>
                                  )}
                                  {/* Historique de l'imputation : création → échéance → traitement. */}
                                  <Timeline
                                    style={{ marginTop: 4, marginBottom: 0 }}
                                    items={imputationHistory(i, actorLabel, { t, format })}
                                  />
                                </>
                              }
                            />
                          </List.Item>
                        );
                      }}
                    />
                  )}
                </>
              ),
            },
            // §12/§13 : toutes les pièces rattachées — le courrier lui-même, la réponse de départ
            // qui lui a été liée, et la décharge signée intégrée. Consultation seule.
            ...(showFilesTab
              ? [
                  {
                    key: 'fichiers',
                    label: t('Fichiers ({count})', { count: mail.documents.length }),
                    children:
                      mail.documents.length === 0 ? (
                        <EmptyState compact icon="document" title={t('Aucun fichier rattaché')} />
                      ) : (
                        <List
                          size="small"
                          dataSource={mail.documents}
                          renderItem={(d) => (
                            <List.Item
                              actions={
                                d.document
                                  ? [
                                      // Cibles à 40 px : deux boutons voisins dans une ligne de
                                      // liste, la taille `small` d'AntD (28 px) les rend trop
                                      // faciles à confondre au clic comme au doigt.
                                      <Button
                                        key="voir"
                                        icon={<icons.view size={16} />}
                                        style={{ height: ROW_ACTION_HEIGHT }}
                                        onClick={() => {
                                          setViewerDocumentId(d.document!.documentId);
                                          setDocOpen(true);
                                        }}
                                      >
                                        {t('Visualiser')}
                                      </Button>,
                                      <Button
                                        key="telecharger"
                                        icon={<icons.download size={16} />}
                                        style={{ height: ROW_ACTION_HEIGHT }}
                                        loading={downloadingId === d.mailDocumentId}
                                        onClick={() =>
                                          void downloadFile(
                                            d.mailDocumentId,
                                            d.document!.documentId,
                                            d.document!.label,
                                          )
                                        }
                                      >
                                        {t('Télécharger')}
                                      </Button>,
                                    ]
                                  : undefined
                              }
                            >
                              <List.Item.Meta
                                avatar={<icons.document size={18} />}
                                title={
                                  <Space size={6} wrap>
                                    <Typography.Text>
                                      {d.document?.label ?? t('Document introuvable')}
                                    </Typography.Text>
                                    {d.decharge ? (
                                      <StateMark tone="success">{t('Décharge signée')}</StateMark>
                                    ) : (
                                      <Typography.Text type="secondary">{t('Courrier')}</Typography.Text>
                                    )}
                                  </Space>
                                }
                              />
                            </List.Item>
                          )}
                        />
                      ),
                  },
                ]
              : []),
          ]}
        />
      </Card>

      {/* Tiroir large : la visionneuse embarque sa barre d'outils (zoom, recherche, vignettes). */}
      <Drawer
        title={t('Aperçu du courrier')}
        placement={dir === 'rtl' ? 'left' : 'right'}
        width="min(1100px, 96vw)"
        open={docOpen}
        onClose={() => setDocOpen(false)}
        styles={{
          // En-tête sur le fond de layout : sans lui, le bandeau blanc du tiroir se confond avec
          // la page blanche du PDF juste en dessous et la limite de la barre d'outils disparaît.
          header: { background: 'var(--ant-color-bg-layout)' },
          body: { padding: 0, display: 'flex', flexDirection: 'column' },
        }}
      >
        <PdfViewer
          src={viewerUrl}
          loading={viewerLoading}
          fileName={`${mail?.nReference || `courrier-${mailId}`}.pdf`}
          style={{ flex: 1, border: 'none', borderRadius: 0 }}
          empty={<EmptyState compact icon="document" title={t('Aucun aperçu')} />}
        />
      </Drawer>
    </div>
  );
}
