'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button, Card, Col, Drawer, Row, Space, Tabs, Tooltip, Typography } from 'antd';
import { fetchDocumentBlobUrl } from '../../lib/courriers';
import {
  documentsApi,
  metaDataDocumentTypesApi,
  type DocumentDetail,
  type MetaDataField,
} from '../../lib/archives';
import type { MetaValues } from '../../components/MetaDataFields';
import { MetaDataDisplay } from '../../components/MetaDataDisplay';
import { InfoCard, InfoRow } from '../../components/InfoCard';
import { AccessTab } from '../../components/documents/AccessTab';
import { HistoryTab } from '../../components/documents/HistoryTab';
import { VersionsTab } from '../../components/documents/VersionsTab';
import { SecurityTab } from '../../components/documents/SecurityTab';
import { IndexationTab } from '../../components/documents/IndexationTab';
import { LifeCycleTab } from '../../components/documents/LifeCycleTab';
import { StateTag } from '../../components/documents/shared';
import { PageHeader } from '../../components/PageHeader';
import { LinkButton } from '../../components/LinkButton';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { AccessDenied } from '../../components/AccessDenied';
import { DetailSkeleton } from '../../components/skeletons';
import { PdfViewer } from '../../components/viewer/PdfViewer';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';
import { PERMISSION_LEVEL } from '../../lib/security';
import { isCollabDocument } from '../../lib/editeur';
import { classifyDetailError, type DetailLoadIssue } from '../../lib/doc-detail';
import { backButtonLabel, goBackOr, readBackContext } from '../../lib/back-navigation';
import { useT } from '../../i18n/LocaleProvider';

const { Text } = Typography;

/** Libellés (clés françaises, traduites à l'affichage) du niveau de permission EFFECTIF — mêmes noms que
 * le référentiel (`permission_level`), en dur ici pour ne pas recharger toute la liste juste pour ce badge. */
const PERMISSION_LEVEL_LABEL: Record<number, string> = {
  [PERMISSION_LEVEL.CONSULTATION]: 'Consultation',
  [PERMISSION_LEVEL.MODIFICATION]: 'Modification',
  [PERMISSION_LEVEL.ADMINISTRATION]: 'Administration',
  [PERMISSION_LEVEL.ARCHIVISTIQUE]: 'Archivistique',
};

/**
 * Page de consultation d'un document archivé, en onglets — reprise du `DocumentViewer` du module
 * source, adaptée à V6 :
 *  - « Information » fond en un seul onglet la fiche et ses métadonnées (le source les séparait
 *    entre deux blocs d'un même onglet « Informations ») ;
 *  - « Indexation » réindexe complètement (classement + métadonnées), comme `UpdateDocument` ;
 *  - « Cycle de vie » oppose la règle du type à la dérogation propre au document ;
 *  - « Accès » et « Historique » reprennent les onglets homonymes.
 *
 * Deux onglets du source restent hors de portée faute de support en base, et non par choix :
 * « Accès par Profil » (`document_permission` ne porte qu'un `user_group_id`, pas de groupe) et
 * « Sécurité et Conformité » (aucune colonne `hash`/`signature`/`date_last_verified` sur
 * `document` — le source en câblait d'ailleurs déjà deux valeurs sur six en dur).
 */
export default function DocumentDetailPage() {
  const { t, format, dir } = useT();
  const fmt = (iso: string | null) => (iso ? format.date(iso) : '—');
  const params = useParams<{ documentId: string }>();
  const router = useRouter();
  const idNum = Number(params.documentId);
  const documentId = Number.isFinite(idNum) ? idNum : null;

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<DocumentDetail | null>(null);
  // Cause de l'absence de fiche : 404 = introuvable, 403 = refusé, sinon panne (se réessaie).
  const [issue, setIssue] = useState<DetailLoadIssue | null>(null);
  const [fields, setFields] = useState<MetaDataField[]>([]);
  const [fieldsFailed, setFieldsFailed] = useState(false);
  const [activeTab, setActiveTab] = useState('document');

  const [docOpen, setDocOpen] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [viewerLoading, setViewerLoading] = useState(false);
  const [viewerFailed, setViewerFailed] = useState(false);

  const load = useCallback(async () => {
    if (documentId == null) {
      setIssue('not-found');
      setLoading(false);
      return;
    }
    setLoading(true);
    setIssue(null);
    setFieldsFailed(false);
    try {
      const d = await documentsApi.detail(documentId);
      setDetail(d);
      // Champs du type SEULEMENT s'il y en a un : un document sans type n'a pas de métadonnées.
      // Un échec de lecture des champs ne passe pas pour « aucun champ » : il est dit et se relance.
      let typeFields: MetaDataField[] = [];
      if (d.documentTypeId != null) {
        try {
          typeFields = await metaDataDocumentTypesApi.fields(d.documentTypeId);
        } catch {
          setFieldsFailed(true);
        }
      }
      setFields(typeFields);
    } catch (e) {
      setDetail(null);
      setIssue(classifyDetailError(e));
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    void load();
  }, [load]);

  const openViewer = useCallback(async () => {
    setDocOpen(true);
    if (viewerUrl || !detail) return; // déjà chargé
    const file = detail.currentVersion?.files[0];
    if (!file) return;
    setViewerFailed(false);
    setViewerLoading(true);
    try {
      // `null` = le binaire n'a pas pu être lu : un échec à relancer, pas un « sans aperçu ».
      const url = await fetchDocumentBlobUrl(detail.documentId, file.fileId);
      if (url) setViewerUrl(url);
      else setViewerFailed(true);
    } catch {
      setViewerFailed(true);
    } finally {
      setViewerLoading(false);
    }
  }, [detail, viewerUrl]);

  useEffect(() => {
    // Le blob n'a de sens que pour CE document : le révoquer évite une fuite mémoire au démontage.
    return () => {
      if (viewerUrl) URL.revokeObjectURL(viewerUrl);
    };
  }, [viewerUrl]);

  // Retour là d'où l'on vient (recherche, espace, gouvernance…) quand l'historique le permet,
  // sinon la recherche (route de repli, qui reste aussi le lien du fil d'Ariane).
  const backToList = () => goBackOr(router, '/search');
  // Libellé calculé après l'hydratation (le navigateur n'est pas lu pendant le rendu).
  const [backLabel, setBackLabel] = useState('Retour à la recherche');
  useEffect(() => {
    setBackLabel(backButtonLabel(readBackContext(), '/search', t));
  }, [t]);

  if (loading) {
    return <DetailSkeleton label={t('Chargement du document')} />;
  }

  if (!detail) {
    // 404 (id invalide, document supprimé, URL périmée) : sortie propre. 403 : accès refusé.
    // Toute autre erreur est une panne de lecture : elle ne se déguise pas en « introuvable ».
    const notFound = issue === 'not-found' || issue === null;
    return (
      <div>
        <PageHeader
          title={notFound ? t('Document introuvable') : t('Document #{id}', { id: documentId ?? '' })}
          breadcrumb={[
            { label: t('Recherche'), href: '/search' },
            { label: notFound ? t('Introuvable') : `#${documentId ?? ''}` },
          ]}
          actions={<Button onClick={backToList}>{t(backLabel)}</Button>}
        />
        <Card>
          {notFound ? (
            <EmptyState icon="document" title={t('Document introuvable')} />
          ) : issue === 'forbidden' ? (
            <AccessDenied title={t('Accès refusé. Votre niveau d’accès ne permet pas de consulter ce document.')} />
          ) : (
            <LoadFailure title={t('Le document n’a pas pu être chargé')} onRetry={load} />
          )}
        </Card>
      </div>
    );
  }

  const metaValues: MetaValues = Object.fromEntries(
    detail.metadataValues.map((v) => [v.metaDataId, v]),
  );
  const filledMetaCount = fields.filter((f) => {
    const v = metaValues[f.metaDataId];
    return v && (v.metaDataListItemId != null || (v.value ?? '').trim() !== '');
  }).length;

  // Niveau EFFECTIF (2026-08-04) : déjà résolu côté serveur (admin/créateur/droits explicites
  // confondus, cf. `DocumentsService.getEffectivePermissionLevel`) — la page n'a plus qu'à comparer
  // aux seuils pour montrer/masquer ce que ce niveau autorise. Repli Consultation si absent (cas
  // limite du document disparu entre la vérification d'accès et le calcul).
  const level = detail.effectivePermissionLevel ?? PERMISSION_LEVEL.CONSULTATION;
  const canIndex = level >= PERMISSION_LEVEL.MODIFICATION;
  const canManageAccess = level >= PERMISSION_LEVEL.ADMINISTRATION;
  // Onglet « Sécurité et conformité » (2026-09-15) : vérifier l'intégrité écrit un verdict et pose
  // l'empreinte de référence — c'est une modification, pas une lecture ; sceller fonde la valeur
  // probante et relève donc du même niveau que le cycle de vie.
  const canSeal = level >= PERMISSION_LEVEL.ARCHIVISTIQUE;

  return (
    <div>
      {/* Pas le libellé du document en titre d'écran (retiré le 2026-09-15) : il est déjà donné
          par la ligne « Libellé » de l'onglet Information, et sur deux lignes il repoussait le
          contenu utile vers le bas. L'en-tête garde un titre — `PageHeader` en exige un et une
          page sans `<h1>/<h2>` n'est plus navigable au lecteur d'écran — mais un titre stable,
          qui identifie la fiche par son numéro. */}
      <PageHeader
        title={t('Document #{id}', { id: detail.documentId })}
        breadcrumb={[{ label: t('Recherche'), href: '/search' }, { label: `#${detail.documentId}` }]}
        actions={<Button onClick={backToList}>{t(backLabel)}</Button>}
      />

      {/* Les deux états majeurs de la fiche sur une seule ligne, au-dessus des actions : le gel
          et le niveau EFFECTIF de l'utilisateur courant conditionnent tout ce que la page
          autorise ensuite. En badges PLEINS — en Tag pâles, deux informations décisives se
          lisaient comme des étiquettes de plus. Volontairement pas repris dans l'en-tête du
          tiroir d'aperçu : une fois est suffisant. */}
      <Space wrap size={space.xl} style={{ marginBottom: space.lg }}>
        <Space wrap size={space.sm}>
          {detail.isFrozen && <StateTag tone="danger">{t('Gelé')}</StateTag>}
          <Tooltip title={t('Vos droits sur ce document')}>
            <StateTag tone="brand">
              {t('Vos droits : {level}', { level: PERMISSION_LEVEL_LABEL[level] ? t(PERMISSION_LEVEL_LABEL[level]) : level })}
            </StateTag>
          </Tooltip>
        </Space>

        {/* L'aperçu est le geste attendu de l'écran : il porte seul l'accent primaire, le retour à
            la recherche restant une action secondaire de l'en-tête. Les deux blocs sont dans le
            même `Space` (un `Space` est en ligne : deux voisins se touchaient), 24 px entre eux. */}
        {isCollabDocument(detail.currentVersion?.files) ? (
          /* Texte natif : la pièce .ydoc n'est pas un PDF, l'éditeur (lecture ou écriture selon
             les droits, décidé par le serveur) remplace l'aperçu. */
          <LinkButton type="primary" icon={<icons.edit size={16} />} href={`/editeur/${detail.documentId}`}>
            {t('Ouvrir le document')}
          </LinkButton>
        ) : (
          <Button type="primary" icon={<icons.view size={16} />} onClick={() => void openViewer()}>
            {t('Visualiser le document')}
          </Button>
        )}
      </Space>

      <Card>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'document',
              label: t('Information'),
              children: (
                <Row gutter={[space.lg, space.lg]}>
                  <Col xs={24} lg={12}>
                    <InfoCard icon="document" title={t('Document')}>
                      <InfoRow label={t('Libellé')} value={detail.label || '—'} />
                      <InfoRow label={t('Type de document')} value={detail.documentType?.label || '—'} />
                      <InfoRow label={t('Enregistré le')} value={fmt(detail.createdAt)} />
                      <InfoRow label={t('Dossier')} value={detail.dossier?.label || '—'} />
                      {/* Libellé seul : la cote du plan n'aide pas en consultation. */}
                      <InfoRow label={t('Plan de classement')} value={detail.plan?.label || '—'} />
                      <InfoRow
                        label={t('Niveau de confidentialité')}
                        value={
                          detail.confidentialite ? (
                            <StateTag tone="info">{detail.confidentialite.label}</StateTag>
                          ) : (
                            '—'
                          )
                        }
                      />
                    </InfoCard>
                  </Col>
                  <Col xs={24} lg={12}>
                    <InfoCard
                      icon="documentType"
                      title={t('Métadonnées')}
                      extra={
                        fields.length > 0 && (
                          <Text type="secondary" style={{ fontSize: fontSize.xs, fontWeight: 400 }}>
                            {t('{filled}/{total} renseignées', {
                              filled: format.number(filledMetaCount),
                              total: format.number(fields.length),
                            })}
                          </Text>
                        )
                      }
                    >
                      {detail.documentTypeId == null ? (
                        <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                          {t('Ce document n’a pas de type : aucune métadonnée n’est attendue.')}
                        </Text>
                      ) : fieldsFailed ? (
                        <LoadFailure
                          compact
                          title={t('Les métadonnées n’ont pas pu être chargées')}
                          onRetry={load}
                        />
                      ) : fields.length === 0 ? (
                        <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                          {t('Ce type de document n’attend aucun champ supplémentaire.')}
                        </Text>
                      ) : (
                        <MetaDataDisplay fields={fields} values={metaValues} />
                      )}
                    </InfoCard>
                  </Col>
                </Row>
              ),
            },
            // Masqué sous le niveau 3 « Modification » (2026-08-04) : Consultation seule ne donne
            // pas accès à l'écriture des attributs/métadonnées (le PATCH est de toute façon refusé
            // côté serveur, cf. `DocumentsService.indexDocument` — ce n'est pas qu'un habillage).
            ...(canIndex
              ? [
                  {
                    key: 'indexation',
                    label: t('Indexation'),
                    children: (
                      <IndexationTab
                        detail={detail}
                        onSaved={() => {
                          void load();
                          setActiveTab('document');
                        }}
                      />
                    ),
                  },
                ]
              : []),
            {
              key: 'lifecycle',
              label: t('Cycle de vie'),
              children: (
                <LifeCycleTab
                  documentId={detail.documentId}
                  documentTypeLabel={detail.documentType?.label ?? null}
                />
              ),
            },
            {
              key: 'access-user',
              label: t('Accès par utilisateur'),
              children: (
                <AccessTab
                  documentId={detail.documentId}
                  canManage={canManageAccess}
                  scope="user"
                />
              ),
            },
            {
              key: 'access-group',
              label: t('Accès par profil'),
              children: (
                <AccessTab
                  documentId={detail.documentId}
                  canManage={canManageAccess}
                  scope="group"
                />
              ),
            },
            {
              key: 'security',
              label: t('Sécurité et conformité'),
              children: (
                <SecurityTab
                  documentId={detail.documentId}
                  canVerify={canIndex}
                  canSeal={canSeal}
                />
              ),
            },
            {
              // Dépôt et restauration réservés au niveau Modification, comme l'onglet Indexation.
              key: 'versions',
              label: t('Versions'),
              children: (
                <VersionsTab
                  documentId={detail.documentId}
                  canEdit={canIndex}
                  onChanged={() => void load()}
                />
              ),
            },
            {
              key: 'history',
              label: t('Historique'),
              children: <HistoryTab documentId={detail.documentId} />,
            },
          ]}
        />
      </Card>

      <Drawer
        title={t('Aperçu du document')}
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
        extra={
          <Space size={space.sm}>
            {/* Taille par défaut (36 px) et non `small` (28 px) : c'est une action pointée à la
                souris, à côté de la croix de fermeture. */}
            <Button
              icon={<icons.view size={16} />}
              disabled={!viewerUrl}
              onClick={() => viewerUrl && window.open(viewerUrl, '_blank')}
            >
              {t('Nouvel onglet')}
            </Button>
          </Space>
        }
      >
        <PdfViewer
          src={viewerUrl}
          loading={viewerLoading}
          fileName={`${detail.label || `document-${detail.documentId}`}.pdf`}
          style={{ flex: 1, border: 'none', borderRadius: 0 }}
          empty={
            viewerFailed ? (
              <LoadFailure
                compact
                title={t('L’aperçu n’a pas pu être chargé')}
                onRetry={() => openViewer()}
              />
            ) : (
              <EmptyState compact icon="document" title={t('Aucun aperçu')} />
            )
          }
        />
      </Drawer>
    </div>
  );
}
