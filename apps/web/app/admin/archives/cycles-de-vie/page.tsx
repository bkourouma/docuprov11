'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  InputNumber,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tooltip,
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
import {
  parseYearsInput,
  saveBlockReason,
  validateLifeCycle,
  yearsToMonths,
} from './lifecycle-form';
import { icons } from '../../../theme/icons';
import { fontSize, space } from '../../../theme/tokens';
import {
  destructionModesApi,
  finalFatesApi,
  lifeCyclesApi,
  lookups,
  type DestructionModeRow,
  type DocumentTypeLifeCycleRow,
  type DocumentTypeOption,
  type FinalFateRow,
} from '../../../lib/archives';
import { InfoTooltip } from '../../../components/InfoTooltip';
import { isForbidden } from '../../../components/archives/forbidden';
import { selectionLabels } from '../../../components/archives/selection';
import { useT } from '../../../i18n/LocaleProvider';
import type { TFunction, TnFunction } from '../../../i18n/types';

/**
 * Le serveur stocke et calcule les échéances en MOIS (`domain/dua.ts`, SQL `make_interval`,
 * inchangés) : cet écran est le seul point du système à travailler en ANNÉES, converties à sa
 * frontière. `Math.round` protège l'affichage si jamais une valeur non multiple de 12 arrivait
 * (écriture directe par l'API) ; en écriture, l'écran n'envoie toujours que des multiples de 12.
 */
const monthsToYears = (months: number): number => Math.round(months / 12);

/**
 * Saisie des deux durées en années entières : `precision={0}` arrondit à la sortie du champ, qui
 * montre ainsi l'entier envoyé ; l'analyseur lit la virgule comme le point.
 */
const yearsInputProps = {
  min: 0,
  precision: 0,
  // Le composant attend un nombre, mais accepte le texte : vide, il doit rester vide.
  parser: (input: string | undefined) => parseYearsInput(input) as unknown as number,
};

/** « 0 » → immédiat, sinon accord singulier/pluriel — plus de mélange mois/ans à formatter. */
function humanYears(years: number, t: TFunction, tn: TnFunction): string {
  if (years === 0) return t('immédiat');
  return tn(years, '{count} an', '{count} ans');
}

interface FormState {
  documentTypeId: number | null;
  /** `null` = champ obligatoire vidé : bloque l'enregistrement (jamais converti en 0). */
  usefulnessLifespanYears: number | null;
  complianceLifespanYears: number | null;
  finalFateId: number | null;
  destructionModeId: number | null;
}

/**
 * Conséquences énoncées dans les confirmations (« verbe + objet + conséquence ») : sans règle, un
 * type de document n'a plus d'échéance calculable — il sort de l'écran « DUA expirés ».
 */
const EFFET_UNE =
  'Les documents de ce type n’auront plus d’échéance de conservation et cesseront de remonter dans « DUA expirés ».';
const EFFET_PLUSIEURS =
  'Les documents de ces types n’auront plus d’échéance de conservation et cesseront de remonter dans « DUA expirés ».';

const EMPTY: FormState = {
  documentTypeId: null,
  usefulnessLifespanYears: 5,
  complianceLifespanYears: 10,
  finalFateId: null,
  destructionModeId: null,
};

/**
 * §3 — Règles de conservation par type de document : durée d'utilité administrative (DUA), durée
 * de conformité, sort final et mode de destruction. Saisies et affichées en ANNÉES ; c'est de ces
 * règles que l'écran « DUA expirés » tire sa liste.
 *
 * Layout aligné sur « Paramétrage des types de documents » : bouton en haut à droite de
 * l'en-tête, formulaire ouvert AU-DESSUS du tableau, champs deux par ligne.
 */
export default function LifeCyclesPage() {
  const notify = useNotify();
  const { t, tn, locale } = useT();
  const [rows, setRows] = useState<DocumentTypeLifeCycleRow[]>([]);
  const [documentTypes, setDocumentTypes] = useState<DocumentTypeOption[]>([]);
  const [finalFates, setFinalFates] = useState<FinalFateRow[]>([]);
  const [destructionModes, setDestructionModes] = useState<DestructionModeRow[]>([]);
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
      const [lc, dt, ff, dm] = await Promise.all([
        lifeCyclesApi.list(),
        lookups.documentTypes(),
        finalFatesApi.list(),
        destructionModesApi.list(),
      ]);
      setRows(lc);
      setDocumentTypes(dt);
      setFinalFates(ff);
      setDestructionModes(dm);
      setLoaded(true);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      // Un échec ne se lit jamais comme « aucune règle » : l'écran le dit et propose de réessayer.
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
  const fateOptions = useMemo(
    () => finalFates.map((f) => ({ value: f.finalFateId, label: f.label })),
    [finalFates],
  );
  const modeOptions = useMemo(
    () => destructionModes.map((m) => ({ value: m.destructionModeId, label: m.label })),
    [destructionModes],
  );

  /** Charge la règle existante d'un type (mois → années), ou repart sur les valeurs par défaut. */
  const formFor = (documentTypeId: number | null): FormState => {
    const existing = rows.find((r) => r.documentTypeId === documentTypeId);
    return existing
      ? {
          documentTypeId,
          usefulnessLifespanYears: monthsToYears(existing.usefulnessLifespan),
          complianceLifespanYears: monthsToYears(existing.complianceLifespan),
          finalFateId: existing.finalFateId,
          destructionModeId: existing.destructionModeId,
        }
      : { ...EMPTY, documentTypeId };
  };
  const selectType = (documentTypeId: number | null) => setForm(formFor(documentTypeId));

  /** Ouvre le formulaire chargé de la règle de cette ligne (bouton crayon du tableau). */
  const editRow = (documentTypeId: number) => {
    const loadedForm = formFor(documentTypeId);
    setForm(loadedForm);
    setBaseline(loadedForm);
    setFormOpen(true);
    // Réclame le défilement même si le panneau était déjà ouvert (clic sur une 2e ligne).
    setFocusSignal((n) => n + 1);
  };

  const errors = validateLifeCycle(form, t);
  const blockReason = saveBlockReason(errors);
  const dirty = isDirty(form, baseline);

  const save = async () => {
    if (
      form.documentTypeId == null ||
      form.complianceLifespanYears == null ||
      form.usefulnessLifespanYears == null
    )
      return;
    const typeLabel = documentTypes.find((dt) => dt.documentTypeId === form.documentTypeId)?.label;
    setBusy(true);
    try {
      await lifeCyclesApi.save({
        documentTypeId: form.documentTypeId,
        usefulnessLifespan: yearsToMonths(form.usefulnessLifespanYears),
        complianceLifespan: yearsToMonths(form.complianceLifespanYears),
        finalFateId: form.finalFateId,
        destructionModeId: form.destructionModeId,
      });
      await load();
      notify.success(
        typeLabel
          ? t('Cycle de vie enregistré pour « {type} »', { type: typeLabel })
          : t('Cycle de vie enregistré'),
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
      await lifeCyclesApi.remove(ids);
      setSelected((s) => s.filter((id) => !ids.includes(id)));
      await load();
      notify.success(tn(ids.length, 'Règle supprimée', '{count} règles supprimées'));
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

  const columns: TableColumnsType<DocumentTypeLifeCycleRow> = [
    {
      title: t('Type de document'),
      key: 'documentType',
      render: (_, r) => <Typography.Text strong>{r.documentType.label}</Typography.Text>,
      sorter: (a, b) => a.documentType.label.localeCompare(b.documentType.label, locale),
    },
    {
      title: t('Conformité'),
      key: 'complianceLifespan',
      width: 130,
      sorter: (a, b) => a.complianceLifespan - b.complianceLifespan,
      render: (_, r) => humanYears(monthsToYears(r.complianceLifespan), t, tn),
    },
    {
      title: 'DUA',
      key: 'usefulnessLifespan',
      width: 130,
      sorter: (a, b) => a.usefulnessLifespan - b.usefulnessLifespan,
      render: (_, r) => (
        <InfoTooltip
          title={t(
            "Durée d'utilité administrative — au-delà, le document apparaît dans « DUA expirés ».",
          )}
        >
          <span>{humanYears(monthsToYears(r.usefulnessLifespan), t, tn)}</span>
        </InfoTooltip>
      ),
    },
    { title: t('Sort final'), key: 'finalFate', render: (_, r) => r.finalFate?.label ?? dash },
    {
      title: t('Mode de destruction'),
      key: 'destructionMode',
      render: (_, r) => r.destructionMode?.label ?? dash,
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
              aria-label={t('Charger cette règle dans le formulaire')}
              icon={<icons.edit size={16} />}
              onClick={() => editRow(r.documentTypeId)}
            />
          </Tooltip>
          <Popconfirm
            title={t('Supprimer cette règle ?')}
            description={t(EFFET_UNE)}
            okText={t('Supprimer')}
            okButtonProps={{ danger: true }}
            cancelText={t('Annuler')}
            onConfirm={() => void remove([r.documentTypeLifeCycleId])}
          >
            <RestDangerButton
              aria-label={t('Supprimer cette règle')}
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
        title={t('Cycles de vie des documents')}
        actions={<FormAboveTrigger open={formOpen} label={t('Nouvelle règle')} onClick={toggleForm} />}
      />

      <FormAbovePanel
        open={formOpen}
        title={t('Définir un cycle de vie')}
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
                  {t("Ce type a déjà une règle : l'enregistrement la remplacera.")}
                </Typography.Text>
              )}
          </Col>
          <Col xs={24} md={12}>
            <NewItemField label={t('Durée de conformité (années)')} required error={errors.compliance}>
              <InputNumber
                style={{ width: '100%' }}
                {...yearsInputProps}
                value={form.complianceLifespanYears}
                onChange={(v) => setForm((f) => ({ ...f, complianceLifespanYears: v }))}
              />
            </NewItemField>
          </Col>
          <Col xs={24} md={12}>
            <NewItemField
              label={t('Durée d’utilité administrative (années)')}
              required
              error={errors.usefulness}
            >
              <InputNumber
                style={{ width: '100%' }}
                {...yearsInputProps}
                value={form.usefulnessLifespanYears}
                onChange={(v) => setForm((f) => ({ ...f, usefulnessLifespanYears: v }))}
              />
            </NewItemField>
          </Col>
          <Col xs={24} md={12}>
            <NewItemField label={t('Sort final')}>
              <Select
                style={{ width: '100%' }}
                value={form.finalFateId ?? undefined}
                onChange={(v) => setForm((f) => ({ ...f, finalFateId: (v as number) ?? null }))}
                options={fateOptions}
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t('Sélectionner un sort final')}
              />
            </NewItemField>
          </Col>
          <Col xs={24} md={12}>
            <NewItemField label={t('Mode de destruction')}>
              <Select
                style={{ width: '100%' }}
                value={form.destructionModeId ?? undefined}
                onChange={(v) =>
                  setForm((f) => ({ ...f, destructionModeId: (v as number) ?? null }))
                }
                options={modeOptions}
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t('Sélectionner un mode de destruction')}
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
            disabled={blockReason != null}
            aria-describedby={blockReason ? 'cycle-save-reason' : undefined}
            onClick={() => void save()}
          >
            {t('Enregistrer')}
          </Button>
          {blockReason && (
            <Typography.Text
              id="cycle-save-reason"
              type="secondary"
              style={{ fontSize: fontSize.xs }}
            >
              {blockReason}
            </Typography.Text>
          )}
        </div>
      </FormAbovePanel>

      <Card
        title={t('Règles de cycle de vie')}
        className="da-flush-card"
        styles={{ body: { padding: 0 } }}
      >
        <ListBody
          loading={loading}
          loaded={loaded}
          failed={loadFailed}
          accessDenied={denied}
          onRetry={load}
          columns={6}
          failureTitle={t('Les règles n’ont pas pu être chargées')}
        >
          {/* Emplacement RÉSERVÉ (même parti pris que BulkRefPage) : la barre de lot poussait la
              table vers le bas à chaque coche. Le conteneur garde la hauteur d'un bouton par
              défaut (36) et se contente d'échanger son contenu. La gouttière de 16 px × 24 px
              vient de `.da-flush-card`. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: space.sm, minHeight: 36 }}>
            {selected.length > 0 ? (
              <Popconfirm
                title={t('Supprimer ces {count} règles ?', { count: selected.length })}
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
                {t('Cochez des lignes pour supprimer plusieurs règles.')}
              </Typography.Text>
            )}
          </div>
          {/*
            Wrapper à défilement horizontal — même motif que `parametrage-types`, et pour la même
            raison : `scroll={{ x: 'max-content' }}` figerait chaque colonne à la largeur de son
            contenu, ce qui a déjà été écarté sur ce type de tableau. Sans ce wrapper, les
            7 colonnes (573 px) débordaient de la page entière sur un écran de 360 : la mesure
            donnait un `scrollWidth` de 598 px, l'en-tête et la barre supérieure partaient de
            travers, et la colonne « Sort final » restait inatteignable. Le wrapper capture le
            débordement ici, au lieu de le laisser gagner toute la page.
          */}
          {/* `margin: 0` : le tableau va bord à bord, sans la gouttière de `.da-flush-card`. */}
          <div style={{ overflowX: 'auto', margin: 0 }}>
            <Table<DocumentTypeLifeCycleRow>
              rowKey="documentTypeLifeCycleId"
              dataSource={rows}
              columns={columns}
              size="middle"
              rowSelection={{
                ...selectionLabels<DocumentTypeLifeCycleRow>(t, (r) => r.documentType.label),
                selectedRowKeys: selected,
                onChange: (keys) => setSelected(keys as number[]),
              }}
              locale={{
                emptyText: (
                  <EmptyState compact icon="document" title={t('Aucune règle pour le moment')} />
                ),
              }}
              pagination={{
                pageSize: 10,
                showSizeChanger: true,
                showTotal: (total) => tn(total, '{count} règle', '{count} règles'),
              }}
            />
          </div>
        </ListBody>
      </Card>
    </div>
  );
}
