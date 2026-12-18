'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Col,
  DatePicker,
  Input,
  Row,
  Select,
  Skeleton,
  Space,
  TreeSelect,
  Typography,
} from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import {
  documentsApi,
  lookups,
  metaDataDocumentTypesApi,
  type ConfidentialiteOption,
  type DocumentDetail,
  type DocumentTypeOption,
  type DossierOption,
  type MetaDataField,
  type PlanOption,
} from '../../lib/archives';
import { filterByLabel, filterByTitle } from '../../lib/filters';
import { MetaDataFields, type MetaValues } from '../MetaDataFields';
import { InfoCard } from '../InfoCard';
import { useNotify } from '../feedback';
import { FormField } from '../FieldLabel';
import { LoadFailure } from '../LoadFailure';
import { TabSkeleton } from './shared';
import { labelError, saveBlockReason } from './indexationState';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';

const { Text } = Typography;

interface TreeOpt {
  value: number;
  title: string;
  children?: TreeOpt[];
}

/** Arborescence antd depuis une liste plate reliée par `parentId`. */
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

/**
 * Onglet « Indexation » : réindexation COMPLÈTE d'un document déjà archivé — classement et
 * métadonnées en une seule opération, comme le formulaire `UpdateDocument` du module source.
 *
 * Les champs de métadonnées suivent le type SÉLECTIONNÉ dans le formulaire, pas celui enregistré :
 * changer le type doit montrer immédiatement les champs qu'il attend, avant même d'enregistrer.
 * Les valeurs d'une métadonnée partagée par les deux types sont conservées (le serveur applique
 * la même règle et purge celles qui deviennent hors-type).
 */
export function IndexationTab({
  detail,
  onSaved,
}: {
  detail: DocumentDetail;
  onSaved: () => void;
}) {
  const notify = useNotify();
  const { t } = useT();

  const [types, setTypes] = useState<DocumentTypeOption[]>([]);
  const [dossiers, setDossiers] = useState<DossierOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [confidentialites, setConfidentialites] = useState<ConfidentialiteOption[]>([]);
  const [refsLoading, setRefsLoading] = useState(true);

  const [label, setLabel] = useState(detail.label);
  const [typeId, setTypeId] = useState<number | null>(detail.documentTypeId);
  const [dossierId, setDossierId] = useState<number | null>(detail.dossierId);
  const [planId, setPlanId] = useState<number | null>(detail.planId);
  // Confidentialité : affichée ici avec le reste du classement, mais enregistrée par sa propre
  // route (cf. `documentsApi.setConfidentialite`).
  const [confidentialiteId, setConfidentialiteId] = useState<number | null>(detail.confidentialiteId);
  // `documentDate` reste `null` tant que personne n'a indexé le document (le worker ne la pose
  // jamais à la création) : à défaut, on affiche la date d'enregistrement (`createdAt`, toujours
  // renseignée) plutôt qu'un champ vide qui laisserait croire qu'aucune date n'existe.
  const [date, setDate] = useState<Dayjs | null>(dayjs(detail.documentDate ?? detail.createdAt));

  const [fields, setFields] = useState<MetaDataField[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [values, setValues] = useState<MetaValues>(() =>
    Object.fromEntries(detail.metadataValues.map((v) => [v.metaDataId, v])),
  );
  const [saving, setSaving] = useState(false);
  // Échecs de lecture mémorisés : ils ne se lisent jamais « sans champ » ni comme une liste vide,
  // et l'enregistrement reste fermé tant qu'ils durent (il effacerait des valeurs).
  const [refsFailed, setRefsFailed] = useState(false);
  const [fieldsFailed, setFieldsFailed] = useState(false);
  const [fieldsReload, setFieldsReload] = useState(0);
  // L'erreur du libellé n'apparaît qu'après une tentative d'envoi.
  const [submitted, setSubmitted] = useState(false);

  const loadRefs = useCallback(async () => {
    setRefsFailed(false);
    try {
      const [ty, d, p, c] = await Promise.all([
        lookups.documentTypes(),
        lookups.dossiers(),
        lookups.plans(),
        lookups.confidentialites(),
      ]);
      setTypes(ty);
      setDossiers(d);
      setPlans(p);
      setConfidentialites(c);
    } catch {
      setRefsFailed(true);
    } finally {
      setRefsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  // Champs du type SÉLECTIONNÉ — rechargés à chaque changement pour que le formulaire reflète
  // immédiatement ce que le nouveau type attend.
  useEffect(() => {
    setFieldsFailed(false);
    if (typeId == null) {
      setFields([]);
      return;
    }
    let cancelled = false;
    setFieldsLoading(true);
    void metaDataDocumentTypesApi
      .fields(typeId)
      .then((f) => {
        if (!cancelled) setFields(f);
      })
      .catch(() => {
        if (!cancelled) {
          setFields([]);
          setFieldsFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setFieldsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [typeId, fieldsReload]);

  const typeOptions = useMemo(
    () => types.map((ty) => ({ value: ty.documentTypeId, label: ty.label })),
    [types],
  );
  // Référentiel ORDONNÉ par `rank` (du plus ouvert au plus restreint) : l'ordre du serveur est
  // conservé tel quel, il porte la règle d'accès.
  const confidentialiteOptions = useMemo(
    () => confidentialites.map((c) => ({ value: c.confidentialiteId, label: c.label })),
    [confidentialites],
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
  // Libellé seul, sans la cote : cohérent avec l'affichage du plan ailleurs dans l'écran.
  const planTree = useMemo(
    () =>
      buildTree(
        plans,
        (p) => p.planId,
        (p) => p.label,
      ),
    [plans],
  );

  const labelErr = labelError(label, submitted, t);
  const blockReason = saveBlockReason({ refsFailed, fieldsLoading, fieldsFailed }, t);

  const save = async () => {
    if (saving || blockReason) return;
    setSubmitted(true);
    if (!label.trim()) return;
    setSaving(true);
    try {
      await documentsApi.index(detail.documentId, {
        label: label.trim(),
        documentTypeId: typeId,
        dossierId,
        planId,
        documentDate: date ? date.format('YYYY-MM-DD') : null,
        // Envoi EXHAUSTIF des champs du type : un champ vidé à l'écran doit effacer sa valeur.
        metadataValues: fields.map((f) => ({
          metaDataId: f.metaDataId,
          value: values[f.metaDataId]?.value ?? null,
          metaDataListItemId: values[f.metaDataId]?.metaDataListItemId ?? null,
        })),
      });
      // Seconde route, et seulement si la valeur a bougé : le PATCH d'indexation refuse ce champ.
      if (confidentialiteId !== detail.confidentialiteId) {
        await documentsApi.setConfidentialite(detail.documentId, confidentialiteId);
      }
      notify.success(t('Indexation enregistrée.'));
      onSaved();
    } catch (e) {
      notify.error(e, t('L’indexation n’a pas pu être enregistrée.'));
    } finally {
      setSaving(false);
    }
  };

  if (refsLoading) {
    return <TabSkeleton rows={6} />;
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      {refsFailed && (
        <LoadFailure
          compact
          title={t('Les listes de choix (types, dossiers, plans, confidentialités) n’ont pas pu être chargées')}
          onRetry={loadRefs}
        />
      )}
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <InfoCard icon="document" title={t('Document')}>
            <Space direction="vertical" size={14} style={{ width: '100%' }}>
              <FormField label={t('Libellé')} required error={labelErr}>
                <Input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={t('Libellé du document')}
                />
              </FormField>
              <FormField label={t('Type de document')}>
                <Select
                  style={{ width: '100%' }}
                  value={typeId ?? undefined}
                  onChange={(v) => setTypeId((v as number) ?? null)}
                  options={typeOptions}
                  allowClear
                  showSearch
                  filterOption={filterByLabel}
                  placeholder={t('Sélectionner un type')}
                />
              </FormField>
              <FormField label={t('Enregistré le')}>
                <DatePicker
                  style={{ width: '100%' }}
                  value={date}
                  onChange={(d) => setDate(d)}
                  format="DD/MM/YYYY"
                  placeholder={t('JJ/MM/AAAA')}
                />
              </FormField>
              <FormField label={t('Dossier')}>
                <TreeSelect
                  style={{ width: '100%' }}
                  value={dossierId ?? undefined}
                  onChange={(v) => setDossierId((v as number) ?? null)}
                  treeData={dossierTree}
                  treeDefaultExpandAll
                  allowClear
                  showSearch
                  filterTreeNode={filterByTitle}
                  placeholder={t('Sélectionner un dossier')}
                />
              </FormField>
              <FormField label={t('Plan de classement')}>
                <TreeSelect
                  style={{ width: '100%' }}
                  value={planId ?? undefined}
                  onChange={(v) => setPlanId((v as number) ?? null)}
                  treeData={planTree}
                  treeDefaultExpandAll
                  allowClear
                  showSearch
                  filterTreeNode={filterByTitle}
                  placeholder={t('Sélectionner un plan')}
                />
              </FormField>
              <FormField label={t('Confidentialité')}>
                <Select
                  style={{ width: '100%' }}
                  value={confidentialiteId ?? undefined}
                  onChange={(v) => setConfidentialiteId((v as number) ?? null)}
                  options={confidentialiteOptions}
                  allowClear
                  showSearch
                  filterOption={filterByLabel}
                  placeholder={t('Sélectionner un niveau')}
                />
              </FormField>
            </Space>
          </InfoCard>
        </Col>
        <Col xs={24} lg={12}>
          <InfoCard
            icon="documentType"
            title={t('Métadonnées')}
            extra={
              typeId != null && (
                <Text type="secondary" style={{ fontSize: fontSize.xs, fontWeight: 400 }}>
                  {types.find((ty) => ty.documentTypeId === typeId)?.label ?? ''}
                </Text>
              )
            }
          >
            {fieldsLoading ? (
              // Squelette et non spinner : changer de type recharge les champs, et une carte qui
              // se vide puis se remplit ferait sauter la colonne de gauche à chaque essai.
              <Skeleton active title={false} paragraph={{ rows: 3 }} />
            ) : fieldsFailed ? (
              <LoadFailure
                compact
                title={t('Les champs de ce type n’ont pas pu être chargés')}
                onRetry={() => setFieldsReload((n) => n + 1)}
              />
            ) : typeId == null ? (
              <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t('Choisissez un type de document pour voir ses champs.')}
              </Text>
            ) : fields.length === 0 ? (
              <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t('Ce type de document n’attend aucun champ supplémentaire.')}
              </Text>
            ) : (
              <MetaDataFields
                fields={fields}
                values={values}
                onChange={(metaDataId, value) =>
                  setValues((prev) => ({ ...prev, [metaDataId]: value }))
                }
              />
            )}
          </InfoCard>
        </Col>
      </Row>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: space.md,
        }}
      >
        {blockReason && (
          <Text type="secondary" style={{ fontSize: fontSize.sm }}>
            {blockReason}
          </Text>
        )}
        <Button
          type="primary"
          loading={saving}
          disabled={blockReason != null}
          icon={<icons.check size={16} />}
          onClick={() => void save()}
        >
          {t('Enregistrer l’indexation')}
        </Button>
      </div>
    </Space>
  );
}
