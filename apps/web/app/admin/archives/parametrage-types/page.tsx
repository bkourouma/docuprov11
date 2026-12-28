'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tooltip,
  TreeSelect,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';
import {
  FormAbovePanel,
  FormAboveTrigger,
  useFormAboveToggle,
} from '../../../components/archives/FormAbovePanel';
import { ListBody } from '../../../components/archives/ListBody';
import { RestDangerButton } from '../../../components/archives/RestDangerButton';
import { isDirty } from '../../../components/archives/form-dirty';
import { NewItemField } from '../../../components/RefLayout';
import { useNotify } from '../../../components/feedback';
import { type TreeOption } from '../../../components/editable';
import { icons } from '../../../theme/icons';
import { fontSize, space } from '../../../theme/tokens';
import { apiJson } from '../../../lib/api';
import { filterByLabel } from '../../../lib/filters';
import {
  documentTypeSettingsApi,
  lookups,
  type ConfidentialiteOption,
  type DocumentTypeOption,
  type DocumentTypeSettingRow,
  type DossierOption,
  type PlanOption,
} from '../../../lib/archives';
import { isForbidden } from '../../../components/archives/forbidden';
import { selectionLabels } from '../../../components/archives/selection';
import type { Locale } from '../../../i18n/config';
import { useT } from '../../../i18n/LocaleProvider';

interface TreeNode {
  id: number;
  parentId: number | null;
  label: string;
  /** Sert UNIQUEMENT au tri (ordre naturel des cotes) ; jamais affiché. */
  code?: string | null;
  children?: TreeNode[];
}

/** Reconstruit une arborescence à partir d'une liste plate (dossiers, plan de classement). */
function buildTree(rows: TreeNode[]): TreeNode[] {
  const byId = new Map<number, TreeNode>();
  rows.forEach((r) => byId.set(r.id, { ...r }));
  const roots: TreeNode[] = [];
  byId.forEach((node) => {
    const parent = node.parentId != null ? byId.get(node.parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  return roots;
}

/**
 * Tri par COTE en comparaison naturelle, comme l'écran « Plan de classement » : le serveur trie
 * par `path`, une chaîne où « /10/ » précède « /2/ ». Sans cela, les rubriques cotées
 * apparaîtraient dans le désordre dans le sélecteur — la cote pilote l'ordre mais ne s'affiche pas.
 */
function sortTree(nodes: TreeNode[], locale: Locale): TreeNode[] {
  const cmp = (a: TreeNode, b: TreeNode): number => {
    if (a.code && b.code) return a.code.localeCompare(b.code, locale, { numeric: true });
    if (a.code) return -1;
    if (b.code) return 1;
    return a.label.localeCompare(b.label, locale);
  };
  nodes.sort(cmp);
  nodes.forEach((n) => n.children && sortTree(n.children, locale));
  return nodes;
}

/** Options de sélection : LIBELLÉ SEUL, sans la cote — l'indentation de l'arbre suffit à lire la hiérarchie. */
function toOptions(nodes: TreeNode[]): TreeOption[] {
  return nodes.map((n) => ({
    value: n.id,
    title: n.label,
    children: n.children ? toOptions(n.children) : undefined,
  }));
}

/** Valeurs du formulaire — un paramétrage entièrement vide est légitime (« aucun défaut »). */
interface FormState {
  documentTypeId: number | null;
  dossierId: number | null;
  planId: number | null;
  confidentialiteId: number | null;
  ocr: boolean;
  cryptage: boolean;
  tauxCompression: number | null;
  profilScanner: string;
  routines: string;
}

/**
 * Conséquences énoncées dans les confirmations (« verbe + objet + conséquence ») : supprimer un
 * paramétrage ne touche ni au type de document ni aux pièces déjà classées — il retire seulement
 * le pré-remplissage appliqué aux prochaines.
 */
const EFFET_UN =
  'Le type de document n’aura plus de dossier, de plan de classement ni de confidentialité par défaut : les prochains documents de ce type arriveront sans pré-remplissage.';
const EFFET_PLUSIEURS =
  'Ces types de documents n’auront plus de dossier, de plan de classement ni de confidentialité par défaut : leurs prochains documents arriveront sans pré-remplissage.';

const EMPTY: FormState = {
  documentTypeId: null,
  dossierId: null,
  planId: null,
  confidentialiteId: null,
  ocr: false,
  cryptage: false,
  tauxCompression: null,
  profilScanner: '',
  routines: '',
};

/**
 * §1 — Rangement de chaque type de document : le DOSSIER où la pièce est classée, le PLAN DE
 * CLASSEMENT dont elle relève, et sa CONFIDENTIALITÉ par défaut. Ces valeurs pré-remplissent le
 * formulaire d'indexation dès qu'un type est choisi (et, pour la confidentialité, sont posées sur
 * le document dès sa création par le worker).
 *
 * La consigne de numérisation (OCR, cryptage, compression, profil de scanner) existe toujours en
 * base (`document_type_setting`) mais n'est plus éditable depuis cet écran ni affichée nulle part
 * — retirée de l'interface, pas du modèle : le formulaire continue de renvoyer ses valeurs telles
 * que chargées, sans les modifier.
 *
 * Un paramétrage par type (la clé métier est le type lui-même) : sélectionner un type déjà
 * paramétré charge ses valeurs, et l'enregistrement les remplace. Le module source autorisait
 * plusieurs lignes par type sans dire laquelle l'emportait, ce qui rendait le pré-remplissage
 * imprévisible.
 *
 * Layout : bouton en haut à droite de l'en-tête, le formulaire s'ouvre AU-DESSUS du tableau (pas de panneau
 * latéral) avec ses champs disposés deux par ligne.
 */
export default function DocumentTypeSettingsPage() {
  const notify = useNotify();
  const { t, tn, locale } = useT();
  const [rows, setRows] = useState<DocumentTypeSettingRow[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeOption[]>([]);
  const [dossiers, setDossiers] = useState<DossierOption[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [confidentialites, setConfidentialites] = useState<ConfidentialiteOption[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  /** État d'origine du formulaire (vide, ou la ligne chargée) : sert à repérer une saisie non enregistrée. */
  const [baseline, setBaseline] = useState<FormState>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  /** Ancre de recentrage : le formulaire s'ouvre en haut de page, loin de la ligne cliquée. */
  const [focusSignal, setFocusSignal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, dt, dos, pl, conf] = await Promise.all([
        documentTypeSettingsApi.list(),
        lookups.documentTypes(),
        lookups.dossiers(),
        lookups.plans(),
        apiJson<ConfidentialiteOption[]>('/referentials/confidentialites'),
      ]);
      setRows(s);
      setDocumentTypes(dt);
      setDossiers(dos);
      setPlans(pl);
      setConfidentialites(conf);
      setLoaded(true);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      // Un échec ne se lit jamais comme « aucun paramétrage » : l'écran le dit et propose de réessayer.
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
  const dossierOptions = useMemo(
    () =>
      toOptions(
        sortTree(
          buildTree(
            dossiers.map((d) => ({
              id: d.dossierId,
              parentId: d.parentId,
              label: d.label,
              code: d.code,
            })),
          ),
          locale,
        ),
      ),
    [dossiers, locale],
  );
  const planOptions = useMemo(
    () =>
      toOptions(
        sortTree(
          buildTree(
            plans.map((p) => ({
              id: p.planId,
              parentId: p.parentId,
              label: p.label,
              code: p.code,
            })),
          ),
          locale,
        ),
      ),
    [plans, locale],
  );

  /** Charge le paramétrage existant d'un type, ou repart à vide s'il n'en a pas encore. */
  const formFor = (documentTypeId: number | null): FormState => {
    const existing = rows.find((r) => r.documentTypeId === documentTypeId);
    return existing
      ? {
          documentTypeId,
          dossierId: existing.dossierId,
          planId: existing.planId,
          confidentialiteId: existing.confidentialiteId,
          ocr: existing.ocr,
          cryptage: existing.cryptage,
          tauxCompression: existing.tauxCompression,
          profilScanner: existing.profilScanner ?? '',
          routines: existing.routines ?? '',
        }
      : { ...EMPTY, documentTypeId };
  };
  const selectType = (documentTypeId: number | null) => setForm(formFor(documentTypeId));

  /** Ouvre le formulaire chargé du paramétrage de cette ligne (bouton crayon du tableau). */
  const editRow = (documentTypeId: number) => {
    const loadedForm = formFor(documentTypeId);
    setForm(loadedForm);
    setBaseline(loadedForm);
    setFormOpen(true);
    // Réclame le défilement même si le panneau était déjà ouvert (clic sur une 2e ligne).
    setFocusSignal((n) => n + 1);
  };

  const dirty = isDirty(form, baseline);

  const save = async () => {
    if (form.documentTypeId == null) return;
    const typeLabel = documentTypes.find((dt) => dt.documentTypeId === form.documentTypeId)?.label;
    setBusy(true);
    try {
      await documentTypeSettingsApi.save({
        documentTypeId: form.documentTypeId,
        dossierId: form.dossierId,
        planId: form.planId,
        confidentialiteId: form.confidentialiteId,
        ocr: form.ocr,
        cryptage: form.cryptage,
        tauxCompression: form.tauxCompression,
        // Chaîne vide = champ vidé : le serveur la ramène à `null`.
        profilScanner: form.profilScanner.trim() || null,
        routines: form.routines.trim() || null,
      });
      await load();
      notify.success(
        typeLabel
          ? t('Paramétrage enregistré pour « {type} »', { type: typeLabel })
          : t('Paramétrage enregistré'),
      );
      setForm(EMPTY);
      setBaseline(EMPTY);
      setFormOpen(false);
    } catch (e) {
      notify.error(e, t('Enregistrement impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (ids: number[]) => {
    try {
      await documentTypeSettingsApi.remove(ids);
      setSelected((s) => s.filter((id) => !ids.includes(id)));
      await load();
      notify.success(tn(ids.length, 'Paramétrage supprimé', '{count} paramétrages supprimés'));
    } catch (e) {
      notify.error(e, t('Suppression impossible.'));
    }
  };

  const toggleForm = useFormAboveToggle({
    open: formOpen,
    dirty,
    onToggle: () => {
      if (formOpen) {
        setForm(EMPTY);
        setBaseline(EMPTY);
      }
      setFormOpen((v) => !v);
    },
  });

  const dash = <Typography.Text type="secondary">—</Typography.Text>;
  /** Libellé seul, sans la cote — demandé pour rester lisible dans le tableau. */
  const cellLabel = (ref: { label: string } | null) => (ref ? ref.label : dash);

  const columns: TableColumnsType<DocumentTypeSettingRow> = [
    {
      title: t('Type de document'),
      key: 'documentType',
      render: (_, r) => <Typography.Text strong>{r.documentType.label}</Typography.Text>,
      sorter: (a, b) => a.documentType.label.localeCompare(b.documentType.label, locale),
    },
    { title: t('Dossier'), key: 'dossier', render: (_, r) => cellLabel(r.dossier) },
    { title: t('Plan de classement'), key: 'plan', render: (_, r) => cellLabel(r.plan) },
    {
      title: t('Confidentialité'),
      key: 'confidentialite',
      render: (_, r) => cellLabel(r.confidentialite),
    },
    {
      title: '',
      key: 'actions',
      width: 112,
      align: 'center',
      render: (_, r) => (
        <Space size={0}>
          <Tooltip title={t('Charger dans le formulaire pour modifier')}>
            <Button
              type="text"
              aria-label={t('Charger ce paramétrage dans le formulaire')}
              icon={<icons.edit size={16} />}
              onClick={() => editRow(r.documentTypeId)}
            />
          </Tooltip>
          <Popconfirm
            title={t('Supprimer ce paramétrage ?')}
            description={t(EFFET_UN)}
            okText={t('Supprimer')}
            okButtonProps={{ danger: true }}
            cancelText={t('Annuler')}
            onConfirm={() => void remove([r.documentTypeSettingId])}
          >
            <RestDangerButton
              aria-label={t('Supprimer ce paramétrage')}
              icon={<icons.delete size={16} />}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t('Paramétrage des types de documents')}
        actions={
          <FormAboveTrigger
            open={formOpen}
            label={t('Nouveau paramétrage')}
            onClick={toggleForm}
          />
        }
      />

      <FormAbovePanel
        open={formOpen}
        title={t('Paramétrer un type')}
        focusSignal={focusSignal}
      >
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <NewItemField label={t('Type de document')} required>
              <Select
                style={{ width: '100%' }}
                value={form.documentTypeId ?? undefined}
                onChange={(v) => selectType((v as number) ?? null)}
                options={typeOptions}
                showSearch
                optionFilterProp="label"
                placeholder={t('Sélectionner un type')}
              />
            </NewItemField>
            {form.documentTypeId != null &&
              rows.some((r) => r.documentTypeId === form.documentTypeId) && (
                // `type="warning"` retombe sur `colorWarning`, le dérivé fort qui passe le
                // contraste AA : le warning vif ne porte jamais de texte (règle d'or §4.1).
                <Typography.Text
                  type="warning"
                  style={{ display: 'block', marginTop: space.xs, fontSize: fontSize.xs }}
                >
                  {t("Ce type est déjà paramétré : l'enregistrement remplacera ses valeurs.")}
                </Typography.Text>
              )}
          </Col>
          <Col xs={24} md={12}>
            <NewItemField label={t('Dossier')}>
              <TreeSelect
                style={{ width: '100%' }}
                value={form.dossierId ?? undefined}
                onChange={(v) => setForm((f) => ({ ...f, dossierId: (v as number) ?? null }))}
                treeData={dossierOptions}
                treeDefaultExpandAll
                allowClear
                showSearch
                treeNodeFilterProp="title"
                placeholder={t('Aucun')}
              />
            </NewItemField>
          </Col>
          <Col xs={24} md={12}>
            <NewItemField label={t('Plan de classement')}>
              <TreeSelect
                style={{ width: '100%' }}
                value={form.planId ?? undefined}
                onChange={(v) => setForm((f) => ({ ...f, planId: (v as number) ?? null }))}
                treeData={planOptions}
                treeDefaultExpandAll
                allowClear
                showSearch
                treeNodeFilterProp="title"
                placeholder={t('Aucun')}
              />
            </NewItemField>
          </Col>
          <Col xs={24} md={12}>
            <NewItemField label={t('Confidentialité')}>
              <Select
                style={{ width: '100%' }}
                value={form.confidentialiteId ?? undefined}
                onChange={(v) =>
                  setForm((f) => ({ ...f, confidentialiteId: (v as number) ?? null }))
                }
                options={confidentialites.map((c) => ({
                  value: c.confidentialiteId,
                  label: c.label,
                }))}
                allowClear
                showSearch
                filterOption={filterByLabel}
                placeholder={t('Aucune')}
              />
            </NewItemField>
          </Col>
        </Row>

        <div
          style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
        >
          <Button
            type="primary"
            loading={busy}
            disabled={form.documentTypeId == null}
            aria-describedby={form.documentTypeId == null ? 'param-save-reason' : undefined}
            onClick={() => void save()}
          >
            {t('Enregistrer')}
          </Button>
          {form.documentTypeId == null && (
            <Typography.Text
              id="param-save-reason"
              type="secondary"
              style={{ fontSize: fontSize.xs }}
            >
              {t('Choisissez un type de document.')}
            </Typography.Text>
          )}
        </div>
      </FormAbovePanel>

      <Card title={t('Paramétrages')} className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <ListBody
          loading={loading}
          loaded={loaded}
          failed={loadFailed}
          accessDenied={denied}
          onRetry={load}
          columns={5}
          failureTitle={t('Les paramétrages n’ont pas pu être chargés')}
        >
          {/* Emplacement RÉSERVÉ (même parti pris que BulkRefPage) : la barre de lot poussait la
              table vers le bas à chaque coche. Le conteneur garde la hauteur d'un bouton par
              défaut (36) et se contente d'échanger son contenu. La gouttière de 16 px × 24 px
              vient de `.da-flush-card`. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: space.sm, minHeight: 36 }}>
            {selected.length > 0 ? (
              <Popconfirm
                title={t('Supprimer ces {count} paramétrages ?', { count: selected.length })}
                description={t(EFFET_PLUSIEURS)}
                okText={t('Supprimer')}
                okButtonProps={{ danger: true }}
                cancelText={t('Annuler')}
                onConfirm={() => void remove(selected)}
              >
                <Button danger icon={<icons.delete size={14} />}>
                  {t('Supprimer la sélection ({count})', { count: selected.length })}
                </Button>
              </Popconfirm>
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t('Cochez des lignes pour supprimer plusieurs paramétrages.')}
              </Typography.Text>
            )}
          </div>
          {/*
            Le `<Table>` reste sans `scroll={{ x: 'max-content' }}` : comme l'explique le
            commentaire d'origine, ce mode fige chaque colonne à sa largeur de contenu et rejetait
            « Plan de classement » hors du cadre sur un écran courant. Sans lui, les colonnes se
            partagent 100 % de la largeur et leur texte s'enroule — le comportement voulu.
            Sur un très petit écran, ce texte enroulé + les deux boutons d'action de la dernière
            colonne peuvent quand même dépasser 100 % : ce wrapper capture alors CE débordement
            avec son propre défilement horizontal, au lieu de le laisser gagner toute la page
            (ce qui décalait jusqu'à l'en-tête, hors de tout rapport avec ce tableau).
          */}
          {/* `margin: 0` : le tableau va bord à bord, sans la gouttière de `.da-flush-card`. */}
          <div style={{ overflowX: 'auto', margin: 0 }}>
            <Table<DocumentTypeSettingRow>
              rowKey="documentTypeSettingId"
              dataSource={rows}
              columns={columns}
              size="middle"
              rowSelection={{
                ...selectionLabels<DocumentTypeSettingRow>(t, (r) => r.documentType.label),
                selectedRowKeys: selected,
                onChange: (keys) => setSelected(keys as number[]),
              }}
              locale={{
                emptyText: (
                  <EmptyState compact icon="document" title={t('Aucun paramétrage pour le moment')} />
                ),
              }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
                showTotal: (total) => tn(total, '{count} paramétrage', '{count} paramétrages'),
              }}
            />
          </div>
        </ListBody>
      </Card>
    </div>
  );
}
