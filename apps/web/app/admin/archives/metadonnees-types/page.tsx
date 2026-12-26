'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Card, Col, Popconfirm, Row, Select, Space, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { CountBadge } from '../../../components/CountBadge';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';
import { ListBody } from '../../../components/archives/ListBody';
import { RestDangerButton } from '../../../components/archives/RestDangerButton';
import { NewItemField } from '../../../components/RefLayout';
import { useNotify } from '../../../components/feedback';
import { icons } from '../../../theme/icons';
import { fontSize } from '../../../theme/tokens';
import {
  metaDataDocumentTypesApi,
  metaDatasApi,
  lookups,
  MetaDataType,
  METADATA_TYPE_LABELS,
  type DocumentTypeOption,
  type MetaDataDocumentTypeRow,
  type MetaDataRow,
} from '../../../lib/archives';
import { isForbidden } from '../../../components/archives/forbidden';
import { useT } from '../../../i18n/LocaleProvider';

/**
 * Conséquence énoncée dans les confirmations (« verbe + objet + conséquence ») : délier ne touche
 * qu'au formulaire d'indexation à venir ; le serveur ne supprime que les lignes de liaison.
 */
const EFFET_DELIAISON =
  'Les champs correspondants disparaîtront du formulaire d’indexation de ce type. Les valeurs déjà saisies sur les documents restent en base.';

/**
 * §7 — Association métadonnées ↔ types de documents : ce sont ces liens qui composent le
 * formulaire dynamique d'indexation d'un type.
 *
 * Deux gestes, volontairement distincts (le source les mélangeait sous le même écran) :
 *  - ASSOCIER : ajoute le produit cartésien types × métadonnées, sans rien retirer. C'est le
 *    geste de masse (« ces trois métadonnées sur ces cinq types »).
 *  - REMPLACER : fixe la liste exacte des métadonnées d'UN type. C'est le geste de correction ;
 *    tout ce qui n'est pas coché est délié, d'où un seul type à la fois.
 */
export default function MetaDataDocumentTypesPage() {
  const notify = useNotify();
  const { t, tn, locale } = useT();
  /** Libellés du type de saisie (clés françaises du paquet partagé), traduits à l'affichage. */
  const typeLabel = (dataType: number) =>
    t(METADATA_TYPE_LABELS[dataType as MetaDataType] ?? METADATA_TYPE_LABELS[MetaDataType.Aucun]);
  const [links, setLinks] = useState<MetaDataDocumentTypeRow[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeOption[]>([]);
  const [metaDatas, setMetaDatas] = useState<MetaDataRow[]>([]);

  // Formulaire « associer » (masse)
  const [linkTypeIds, setLinkTypeIds] = useState<number[]>([]);
  const [linkMetaIds, setLinkMetaIds] = useState<number[]>([]);
  // Formulaire « remplacer » (un type)
  const [editTypeId, setEditTypeId] = useState<number | null>(null);
  const [editMetaIds, setEditMetaIds] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [l, dt, md] = await Promise.all([
        metaDataDocumentTypesApi.list(),
        lookups.documentTypes(),
        metaDatasApi.list(),
      ]);
      setLinks(l);
      setDocumentTypes(dt);
      setMetaDatas(md);
      setLoaded(true);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      // Un échec ne se lit jamais comme « aucune association » : l'écran le dit et propose de réessayer.
      setLoadFailed(true);
      setDenied(isForbidden(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const typeOptions = useMemo(
    () => documentTypes.map((dt) => ({ value: dt.documentTypeId, label: dt.label })),
    [documentTypes],
  );
  const metaOptions = useMemo(
    () =>
      metaDatas.map((m) => ({
        value: m.metaDataId,
        label: `${m.label} — ${t(METADATA_TYPE_LABELS[m.dataType as MetaDataType] ?? METADATA_TYPE_LABELS[MetaDataType.Aucun])}`,
      })),
    [metaDatas, t],
  );

  /**
   * Liens REGROUPÉS par type de document — une ligne « en-tête » par type, à plier/déplier
   * (comme un accordéon) pour révéler ses métadonnées. Remplace l'ancien tableau plat à cellule
   * fusionnée : sur 20 types, l'accordéon laisse fermé ce qui n'intéresse pas l'utilisateur du
   * moment, plutôt que d'imposer 87 lignes à l'écran. Remplace aussi l'ancien « Récapitulatif »
   * séparé, qui montrait la même information sans les actions.
   */
  const groupedByType = useMemo(() => {
    const parType = new Map<
      number,
      { documentTypeId: number; documentTypeLabel: string; items: MetaDataDocumentTypeRow[] }
    >();
    for (const link of links) {
      const groupe = parType.get(link.documentTypeId) ?? {
        documentTypeId: link.documentTypeId,
        documentTypeLabel: link.documentType.label,
        items: [],
      };
      groupe.items.push(link);
      parType.set(link.documentTypeId, groupe);
    }
    const groupes = [...parType.values()];
    groupes.forEach((g) =>
      g.items.sort((a, b) => a.metaData.label.localeCompare(b.metaData.label, locale)),
    );
    groupes.sort((a, b) => a.documentTypeLabel.localeCompare(b.documentTypeLabel, locale));
    return groupes;
  }, [links, locale]);

  /**
   * Nombre de liaisons que « Enregistrer la liste » RETIRERAIT en l'état : c'est le chiffre que la
   * confirmation annonce, le geste étant un remplacement et non un ajout.
   */
  const deliaisons = useMemo(
    () =>
      editTypeId == null
        ? 0
        : links.filter(
            (l) => l.documentTypeId === editTypeId && !editMetaIds.includes(l.metaDataId),
          ).length,
    [links, editTypeId, editMetaIds],
  );

  /** Charger un type dans le formulaire « remplacer » pré-coche ses métadonnées actuelles. */
  const selectEditType = (documentTypeId: number | null) => {
    setEditTypeId(documentTypeId);
    setEditMetaIds(
      documentTypeId == null
        ? []
        : links.filter((l) => l.documentTypeId === documentTypeId).map((l) => l.metaDataId),
    );
  };

  const associate = async () => {
    if (!linkTypeIds.length || !linkMetaIds.length) return;
    setBusy(true);
    try {
      const r = await metaDataDocumentTypesApi.link(linkTypeIds, linkMetaIds);
      await load();
      const created = tn(r.created, '{count} association créée', '{count} associations créées');
      notify.success(
        r.alreadyLinked > 0
          ? t('{created} — {count} déjà en place', { created, count: r.alreadyLinked })
          : created,
      );
      setLinkTypeIds([]);
      setLinkMetaIds([]);
    } catch (e) {
      notify.error(e, t('Association impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const replace = async () => {
    if (editTypeId == null) return;
    setBusy(true);
    try {
      await metaDataDocumentTypesApi.setForType(editTypeId, editMetaIds);
      await load();
      const typeLabelText = documentTypes.find((dt) => dt.documentTypeId === editTypeId)?.label;
      notify.success(
        typeLabelText
          ? t('Liste des métadonnées mise à jour pour « {type} »', { type: typeLabelText })
          : t('Liste des métadonnées mise à jour'),
      );
    } catch (e) {
      notify.error(e, t('Mise à jour impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const unlink = async (ids: number[]) => {
    try {
      await metaDataDocumentTypesApi.unlink(ids);
      await load();
      notify.success(tn(ids.length, 'Association supprimée', '{count} associations supprimées'));
    } catch (e) {
      notify.error(e, t('Suppression impossible.'));
    }
  };

  /** Un groupe = un type de document et ses associations (voir `groupedByType`). */
  interface TypeGroup {
    documentTypeId: number;
    documentTypeLabel: string;
    items: MetaDataDocumentTypeRow[];
  }

  /** Ligne d'en-tête (accordéon) : le type et le nombre de métadonnées qui lui sont associées. */
  const outerColumns: TableColumnsType<TypeGroup> = [
    {
      title: t('Type de document'),
      key: 'documentType',
      render: (_, g) => (
        <Space>
          <Typography.Text strong>{g.documentTypeLabel}</Typography.Text>
          <CountBadge value={g.items.length} label={tn(g.items.length, 'métadonnée', 'métadonnées')} />
        </Space>
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 180,
      // Alignement logique (fin de ligne) : `align: 'right'` d'AntD resterait physique en RTL.
      render: (_, g) => (
        <div style={{ textAlign: 'end' }}>
          <Popconfirm
            title={t('Retirer les {count} métadonnées de ce type ?', { count: g.items.length })}
            description={t(EFFET_DELIAISON)}
            okText={t('Tout retirer')}
            okButtonProps={{ danger: true }}
            cancelText={t('Annuler')}
            onConfirm={() => void unlink(g.items.map((i) => i.metaDataDocumentTypeId))}
          >
            <RestDangerButton icon={<icons.delete size={14} />}>{t('Tout retirer')}</RestDangerButton>
          </Popconfirm>
        </div>
      ),
    },
  ];

  /** Contenu déplié : le détail des métadonnées de ce type, retrait individuel possible. */
  const innerColumns: TableColumnsType<MetaDataDocumentTypeRow> = [
    { title: t('Métadonnée'), key: 'metaData', render: (_, r) => r.metaData.label },
    {
      title: t('Type de saisie'),
      key: 'dataType',
      width: 160,
      render: (_, r) => typeLabel(r.metaData.dataType),
    },
    {
      title: '',
      key: 'actions',
      width: 56,
      align: 'center',
      render: (_, r) => (
        <Popconfirm
          title={t('Retirer cette métadonnée de ce type ?')}
          description={t(EFFET_DELIAISON)}
          okText={t('Retirer')}
          okButtonProps={{ danger: true }}
          cancelText={t('Annuler')}
          onConfirm={() => void unlink([r.metaDataDocumentTypeId])}
        >
          <RestDangerButton
            aria-label={t('Retirer cette métadonnée de ce type')}
            icon={<icons.delete size={16} />}
          />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t('Métadonnées par type de document')} />

      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={15}>
          <Card title={t('Associations')} className="da-flush-card" styles={{ body: { padding: 0 } }}>
            <ListBody
              loading={loading}
              loaded={loaded}
              failed={loadFailed}
              accessDenied={denied}
              onRetry={load}
              columns={2}
              failureTitle={t('Les associations n’ont pas pu être chargées')}
            >
            {/* Un type = une ligne d'en-tête repliée par défaut ; on déplie ceux qu'on veut
                inspecter, plutôt que d'imposer les 87 associations d'un coup. */}
            <Table<TypeGroup>
              rowKey="documentTypeId"
              dataSource={groupedByType}
              columns={outerColumns}
              size="middle"
              scroll={{ x: 'max-content' }}
              pagination={false}
              locale={{
                emptyText: (
                  <EmptyState compact icon="document" title={t('Aucune association pour le moment')} />
                ),
              }}
              // Ligne de GROUPE posée sur le fond de layout : sans elle, l'en-tête d'accordéon et
              // son contenu déplié formaient une nappe uniforme où le regroupement se devinait.
              onRow={() => ({ style: { background: 'var(--ant-color-bg-layout)' } })}
              expandable={{
                expandedRowRender: (g) => (
                  <Table<MetaDataDocumentTypeRow>
                    rowKey="metaDataDocumentTypeId"
                    dataSource={g.items}
                    columns={innerColumns}
                    size="small"
                    pagination={false}
                    showHeader
                  />
                ),
              }}
            />
            </ListBody>
          </Card>
        </Col>

        <Col xs={24} lg={9}>
          <Card title={t('Associer')}>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <NewItemField label={t('Types de documents')} required>
                <Select
                  mode="multiple"
                  style={{ width: '100%' }}
                  value={linkTypeIds}
                  onChange={setLinkTypeIds}
                  options={typeOptions}
                  showSearch
                  optionFilterProp="label"
                  placeholder={t('Un ou plusieurs types')}
                />
              </NewItemField>
              <NewItemField label={t('Métadonnées')} required>
                <Select
                  mode="multiple"
                  style={{ width: '100%' }}
                  value={linkMetaIds}
                  onChange={setLinkMetaIds}
                  options={metaOptions}
                  showSearch
                  optionFilterProp="label"
                  placeholder={t('Une ou plusieurs métadonnées')}
                />
              </NewItemField>
              <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t(
                  'Chaque type sélectionné reçoit chaque métadonnée sélectionnée. Cela s’ajoute aux champs déjà associés : rien n’est retiré.',
                )}
              </Typography.Text>
              <Button
                type="primary"
                block
                loading={busy}
                disabled={!linkTypeIds.length || !linkMetaIds.length}
                onClick={() => void associate()}
              >
                {t('Associer')}
              </Button>
            </Space>
          </Card>

          <Card title={t('Remplacer la liste d’un type')} style={{ marginTop: 16 }}>
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              <NewItemField label={t('Type de document')} required>
                <Select
                  style={{ width: '100%' }}
                  value={editTypeId ?? undefined}
                  onChange={(v) => selectEditType((v as number) ?? null)}
                  options={typeOptions}
                  showSearch
                  optionFilterProp="label"
                  placeholder={t('Sélectionner un type')}
                />
              </NewItemField>
              <NewItemField label={t('Métadonnées de ce type')}>
                <Select
                  mode="multiple"
                  style={{ width: '100%' }}
                  value={editMetaIds}
                  onChange={setEditMetaIds}
                  options={metaOptions}
                  showSearch
                  optionFilterProp="label"
                  placeholder={t('Aucune')}
                  disabled={editTypeId == null}
                />
              </NewItemField>
              {/* `type="warning"` retombe sur `colorWarning`, le dérivé fort qui passe le
                    contraste AA : le warning vif ne porte jamais de texte (règle d'or §4.1). */}
              <Typography.Text type="warning" style={{ fontSize: fontSize.xs }}>
                {t('Les métadonnées retirées de cette liste seront déliées de ce type.')}
              </Typography.Text>
              {/* Geste de REMPLACEMENT : il délie tout ce qui n'est plus coché. Il porte donc le
                    poids visuel d'une action primaire, vire au danger dès qu'il retire quelque
                    chose, et annonce le nombre de déliaisons avant de partir. Pas d'`onClick` sur
                    le bouton : Popconfirm relaie déjà le clic de son enfant, l'action se
                    déclencherait avant la confirmation. */}
              <Popconfirm
                title={
                  deliaisons > 0
                    ? tn(
                        deliaisons,
                        'Retirer {count} métadonnée de ce type ?',
                        'Retirer {count} métadonnées de ce type ?',
                      )
                    : t('Enregistrer la liste de ce type ?')
                }
                description={
                  deliaisons > 0
                    ? t(EFFET_DELIAISON)
                    : t('Les métadonnées cochées composeront le formulaire d’indexation de ce type.')
                }
                okText={t('Enregistrer')}
                okButtonProps={{ danger: deliaisons > 0 }}
                cancelText={t('Annuler')}
                onConfirm={() => void replace()}
              >
                <Button
                  type="primary"
                  danger={deliaisons > 0}
                  block
                  loading={busy}
                  disabled={editTypeId == null}
                >
                  {t('Enregistrer la liste')}
                </Button>
              </Popconfirm>
            </Space>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
