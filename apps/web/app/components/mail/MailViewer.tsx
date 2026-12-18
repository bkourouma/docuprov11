'use client';

import {
  Alert,
  Button,
  Col,
  Descriptions,
  Grid,
  List,
  Modal,
  Row,
  Space,
  Tabs,
  Timeline,
  Typography,
} from 'antd';
import { AccessDenied } from '../AccessDenied';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { StateMark } from '../StateMark';
import { DetailSkeleton } from '../skeletons';
import { PdfViewer } from '../viewer/PdfViewer';
import { icons } from '../../theme/icons';
import { radii, space } from '../../theme/tokens';
import { ApiError } from '../../lib/api';
import { destinataireLabel, treatRecipient } from '../../lib/courriers';
import { DeadlineAlert } from './DeadlineAlert';
import { MailStatusTag, MailTypeTag } from './tags';
import { ImputationForm } from './ImputationForm';
import { useMailWorkflow } from './useMailWorkflow';
import { DeadlineValue, fmt, fmtDt, imputationHistory } from './mailFormat';
import { useT } from '../../i18n/LocaleProvider';

/** Hauteur de la cible d'un bouton d'action de ligne (R9 : 40 px). */
const ROW_ACTION_HEIGHT = 40;

/**
 * Visionneuse de courrier (MailViewer, §08) : document à gauche, panneau à onglets à droite
 * (« Courrier » = indexation, « Imputations » = historique + création), actions de workflow en
 * pied. Les actions proposées dépendent de l'état du courrier (drapeaux + dates, §03.2) ; le back
 * applique en plus le garde de menu.
 *
 * Le contrôle bureau d'ordre (§06) n'a pas de bouton : le back le déclenche automatiquement quand
 * le destinataire principal impute le courrier (`autoValiderOnImputation`).
 *
 * `autoTreatOnOpen` reproduit la validation automatique à la lecture du parapheur (§03.1) :
 * les imputations de type « suivi » sont traitées à l'ouverture.
 *
 * `allowArchive` : l'archivage (§03.1) clôt le courrier. Il n'a de sens qu'en fin de chaîne — le
 * bureau d'ordre (§06) le masque, sans quoi on pourrait clore un courrier avant même son contrôle.
 *
 * Popup générique utilisée par Parapheur, Suivi, Validation, Départ, Intégration décharge et
 * Recherche. Le Contrôle (§06), lui, a sa propre page complète (`controle/[mailId]/page.tsx`) qui
 * réutilise la même logique via `useMailWorkflow`.
 */
export function MailViewer({
  mailId,
  onClose,
  onChanged,
  autoTreatOnOpen = false,
  allowArchive = true,
  canTreatImputations = true,
}: {
  mailId: number | null;
  onClose: () => void;
  onChanged?: () => void;
  autoTreatOnOpen?: boolean;
  allowArchive?: boolean;
  /**
   * Même règle que `MailDetailPage` : bouton « Traiter » et état (« Traitée » / « En attente »)
   * sur chaque imputation. `true` par défaut, pour conserver le comportement historique de la
   * popup ; à passer à `false` là où le traitement se fait ailleurs (Contrôle).
   */
  canTreatImputations?: boolean;
}) {
  const { t, tn, locale, format } = useT();
  const wf = useMailWorkflow({ mailId, autoTreatOnOpen, allowArchive, onChanged });
  const { mail, loadError, notFound, reload, busy, viewerUrl, viewerLoading, actions } = wf;
  const { act, actorLabel } = wf;
  // `lg === false` = écran étroit (< 992 px). Avant la première mesure la valeur est indéfinie :
  // on garde alors la mise en page large (même prudence que MailWorklist).
  const stacked = Grid.useBreakpoint().lg === false;
  const forbidden = loadError instanceof ApiError && loadError.status === 403;

  return (
    <Modal
      open={mailId != null}
      onCancel={onClose}
      // Pleine largeur sous 768 px : 88 % d'un écran de 360 perdait 12 % de la place pour rien
      // (une largeur en pourcentage n'est jamais relevée sur mobile). Inchangé au-dessus.
      width={{ xs: '100%', md: '88%' }}
      style={{ top: space.lg }}
      destroyOnHidden
      // Surface flottante de la grille §4.2 : rayon des modales et ombre de popover. La popup
      // reste une popup — la basculer en page changerait la route du menu Validation.
      // Sous 992 px le contenu s'empile et dépasse la hauteur de l'écran : le corps défile.
      styles={{
        content: { borderRadius: radii.lg, boxShadow: 'var(--da-shadow-popover)' },
        body: stacked ? { maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' } : undefined,
      }}
      title={<span className="da-display">{mail?.title ?? t('Courrier')}</span>}
      footer={
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: space.md,
            flexWrap: 'wrap',
          }}
        >
          <Space wrap>
            {actions.map((a) => (
              <Button
                key={a.key}
                type={a.type}
                loading={busy === a.key}
                onClick={() => wf.runAction(a)}
              >
                {a.label}
              </Button>
            ))}
          </Space>
          {/* Jamais primaire : la seule action primaire est celle du workflow (`a.type`). */}
          <Button onClick={onClose}>{t('Fermer')}</Button>
        </div>
      }
    >
      {!mail ? (
        // Pas de courrier : lecture en cours (squelette), courrier absent, accès refusé ou panne
        // (avec « Réessayer »). Jamais d'attente sans fin. Le courrier déjà affiché, lui, n'est
        // jamais démonté pendant une actualisation : la saisie d'imputation reste en place.
        loadError == null ? (
          <DetailSkeleton label={t('Chargement du courrier…')} />
        ) : notFound ? (
          <EmptyState compact icon="document" title={t('Courrier introuvable')} />
        ) : forbidden ? (
          <AccessDenied compact />
        ) : (
          <LoadFailure compact title={t('Le courrier n’a pas pu être chargé.')} onRetry={reload} />
        )
      ) : (
        <>
          {/* Statut + échéance : absents jusqu'ici de la popup, alors que la worklist d'origine les
              montre tous les deux — un utilisateur ouvrant cette fiche n'avait aucun repère. */}
          <Space size={space.sm} style={{ marginBottom: space.sm }}>
            <MailTypeTag mailType={mail.mailType} />
            <MailStatusTag status={mail.status} />
          </Space>
          {/* Actualisation manquée : le courrier affiché peut ne plus être à jour. */}
          {loadError != null && <LoadFailure variant="inline" onRetry={reload} />}
          <DeadlineAlert dateButoire={mail.dateButoire} treated={mail.dateTraited != null} />

          {/* Large (≥ 992 px) : deux colonnes à hauteur fixe, chacune défile. Étroit : empilement
              naturel, c'est le corps de la modale qui défile (sinon le panneau d'imputation
              sortirait du champ). */}
          <Row gutter={space.lg} style={stacked ? undefined : { height: 'calc(100vh - 220px)' }}>
            {/* Gauche : aperçu du document lié */}
            <Col xs={24} lg={14} style={{ height: stacked ? undefined : '100%', marginBottom: space.md }}>
              <PdfViewer
                height={stacked ? 'max(360px, 60vh)' : '100%'}
                src={viewerUrl}
                loading={viewerLoading}
                fileName={`${mail.nReference || `courrier-${mail.mailId}`}.pdf`}
                empty={<EmptyState compact icon="document" title={t('Aucun aperçu')} />}
              />
            </Col>

            {/* Droite : panneau à onglets — indexation d'un côté, imputations de l'autre. */}
            <Col xs={24} lg={10} style={stacked ? undefined : { height: '100%', overflow: 'auto' }}>
              <Tabs
                defaultActiveKey="courrier"
                items={[
                  {
                    key: 'courrier',
                    label: t('Courrier'),
                    children: (
                      <>
                        <Descriptions column={1} size="small" bordered>
                          <Descriptions.Item label={t('N° enregistrement')}>
                            {mail.nReference ? (
                              <span className="da-mono">{mail.nReference}</span>
                            ) : (
                              '—'
                            )}
                          </Descriptions.Item>
                          <Descriptions.Item label={t('Date du courrier')}>
                            {fmt(mail.date, locale)}
                          </Descriptions.Item>
                          <Descriptions.Item label={t('Date butoir')}>
                            <DeadlineValue
                              iso={mail.dateButoire}
                              treated={mail.dateTraited != null}
                            />
                          </Descriptions.Item>
                          <Descriptions.Item label={t('Enregistré le')}>
                            {fmtDt(mail.dateEnregistrementCourrier, locale)}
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
                      </>
                    ),
                  },
                  {
                    key: 'imputations',
                    label: t('Imputations ({count})', { count: mail.inputations.length }),
                    children: (
                      <>
                        {!wf.impOpen && (
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'flex-end',
                              marginBottom: space.md,
                            }}
                          >
                            <Button
                              style={{ height: ROW_ACTION_HEIGHT }}
                              icon={<icons.add size={16} />}
                              onClick={() => wf.setImpOpen(true)}
                            >
                              {t('Ajouter une imputation')}
                            </Button>
                          </div>
                        )}
                        {mail.inputations.length === 0 ? (
                          <EmptyState compact icon="users" title={t('Aucune imputation')} />
                        ) : (
                          <List
                            size="small"
                            dataSource={[...mail.inputations].sort(
                              (a, b) => a.mailInputationId - b.mailInputationId,
                            )}
                            renderItem={(i) => (
                              <List.Item
                                actions={
                                  // §10 : traitement des imputations d'un destinataire, sans forcer
                                  // le statut du courrier (à la différence de « Marquer traité »,
                                  // qui traite tout).
                                  !canTreatImputations || i.dateTreated
                                    ? undefined
                                    : [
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
                                }
                              >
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
                            )}
                          />
                        )}

                        {wf.impOpen && (
                          <div style={{ marginTop: space.md }}>
                            <ImputationForm wf={wf} idPrefix="mv" layout="stack" showTime />
                          </div>
                        )}
                      </>
                    ),
                  },
                ]}
              />
            </Col>
          </Row>
        </>
      )}
    </Modal>
  );
}
