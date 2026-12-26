'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Input, Popconfirm, Select, Space, Table, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { NewItemField, NewItemForm, RefLayout } from '../../../components/RefLayout';
import { EditableSelect, EditableText } from '../../../components/editable';
import { LinkButton } from '../../../components/LinkButton';
import { icons } from '../../../theme/icons';
import { fontSize, space } from '../../../theme/tokens';
import {
  metaDatasApi,
  MetaDataType,
  METADATA_TYPE_LABELS,
  METADATA_TYPE_OPTIONS,
  type MetaDataRow,
} from '../../../lib/archives';
import { errorMessage } from '../../../lib/api';
import { isForbidden } from '../../../components/archives/forbidden';
import { useT } from '../../../i18n/LocaleProvider';
import { bulkResultMessage } from '../bulk-message';
import { selectionLabels } from '../../../components/archives/selection';

/**
 * Conséquences énoncées dans les confirmations (« verbe + objet + conséquence ») : la
 * désactivation retire le champ des formulaires à venir, jamais les valeurs déjà saisies.
 */
const EFFET_UNE =
  'Elle disparaîtra des formulaires d’indexation. Les valeurs déjà saisies sur les documents restent en base.';
const EFFET_PLUSIEURS =
  'Elles disparaîtront des formulaires d’indexation. Les valeurs déjà saisies sur les documents restent en base.';

/**
 * §8 — Champs de métadonnées réutilisables. Chaque métadonnée porte un libellé et un TYPE DE
 * SAISIE, qui détermine le contrôle affiché dans le formulaire dynamique d'indexation. Le type
 * « Liste de valeurs » renvoie vers l'écran « Éléments des listes », où l'on saisit ses options —
 * une liste sans valeur ne proposerait rien, l'écran le signale plutôt que de le laisser deviner.
 */
export default function MetaDatasPage() {
  const { message } = App.useApp();
  const { t, tn } = useT();
  /** Libellés du type de saisie (clés françaises du paquet partagé), traduits à l'affichage. */
  const typeLabel = (dataType: number) =>
    t(METADATA_TYPE_LABELS[dataType as MetaDataType] ?? METADATA_TYPE_LABELS[MetaDataType.Aucun]);
  const typeOptions = useMemo(
    () => METADATA_TYPE_OPTIONS.map((o) => ({ ...o, label: t(o.label) })),
    [t],
  );
  const [rows, setRows] = useState<MetaDataRow[]>([]);
  const [labels, setLabels] = useState('');
  const [dataType, setDataType] = useState<number>(MetaDataType.Texte);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  // Échec du chargement : le référentiel ne doit pas s'annoncer vide (cf. RefLayout).
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  // Premier chargement (et relance) : tant que la réponse n'est pas là, pas de « vide ».
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setDenied(false);
    try {
      setRows(await metaDatasApi.list());
    } catch (e) {
      setLoadFailed(true);
      setDenied(isForbidden(e));
      message.error(errorMessage(e, t('Erreur de chargement'), t));
    } finally {
      setLoading(false);
    }
  }, [message, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (close: () => void) => {
    const label = labels.trim();
    if (!label) return;
    setBusy(true);
    try {
      const result = await metaDatasApi.create([{ label, dataType }]);
      setLabels('');
      await load();
      message.success(
        bulkResultMessage(t, tn, result, '{count} métadonnée créée', '{count} métadonnées créées'),
      );
      close();
    } catch (e) {
      message.error(errorMessage(e, t('Création impossible'), t));
    } finally {
      setBusy(false);
    }
  };

  const patch = async (id: number, body: { label?: string; dataType?: number }) => {
    try {
      await metaDatasApi.update(id, body);
      await load();
      message.success(t('Modifié'));
    } catch (e) {
      message.error(errorMessage(e, t('Modification impossible'), t));
      await load();
    }
  };

  const remove = async (ids: number[]) => {
    try {
      await metaDatasApi.remove(ids);
      setSelected((s) => s.filter((id) => !ids.includes(id)));
      await load();
      message.success(tn(ids.length, 'Métadonnée désactivée', '{count} métadonnées désactivées'));
    } catch (e) {
      message.error(errorMessage(e, t('Désactivation impossible'), t));
    }
  };

  const columns: TableColumnsType<MetaDataRow> = [
    {
      title: t('Libellé'),
      key: 'label',
      render: (_, r) => (
        <EditableText value={r.label} required onSave={(v) => patch(r.metaDataId, { label: v })} />
      ),
    },
    {
      title: t('Type de saisie'),
      key: 'dataType',
      width: 200,
      render: (_, r) => (
        <EditableSelect
          currentId={r.dataType}
          currentLabel={typeLabel(r.dataType)}
          options={typeOptions}
          onSave={async (v) => {
            if (v != null) await patch(r.metaDataId, { dataType: v });
          }}
        />
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 92,
      align: 'center',
      render: (_, r) => (
        <Space size={0}>
          {/* Une métadonnée « Liste » ne vaut rien sans ses valeurs : l'écran cible
              accepte déjà ?metaDataId=, mais rien ne l'annonçait — il fallait connaître
              l'autre écran de tête. */}
          {r.dataType === MetaDataType.Liste && (
            <Tooltip title={t('Gérer les valeurs de cette liste')}>
              <LinkButton
                type="text"
                size="small"
                aria-label={t('Gérer les valeurs de cette liste')}
                icon={<icons.folderTree size={16} />}
                href={`/admin/archives/elements-listes?metaDataId=${r.metaDataId}`}
              />
            </Tooltip>
          )}
          <Popconfirm
            title={t('Désactiver cette métadonnée ?')}
            description={t(EFFET_UNE)}
            okText={t('Désactiver')}
            okButtonProps={{ danger: true }}
            cancelText={t('Annuler')}
            onConfirm={() => void remove([r.metaDataId])}
          >
            <Button
              type="text"
              size="small"
              className="da-ref-remove"
              aria-label={t('Désactiver cette métadonnée')}
              icon={<icons.disable size={16} />}
            />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <RefLayout
      loadFailed={loadFailed && rows.length === 0}
      accessDenied={denied && rows.length === 0}
      loading={loading && rows.length === 0}
      onRetry={load}
      icon="document"
      title={t('Gestion des métadonnées')}
      tableTitle={t('Métadonnées')}
      formTitle={t('Nouvelle métadonnée')}
      table={
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {/* Emplacement RÉSERVÉ (même parti pris que BulkRefPage) : la barre de lot poussait la
              table vers le bas à chaque coche. Le conteneur garde la hauteur d'un bouton `small`
              (controlHeightSM = 28) et se contente d'échanger son contenu. */}
          <div style={{ display: 'flex', alignItems: 'center', gap: space.sm, minHeight: 28 }}>
            {selected.length > 0 ? (
              <>
                <Typography.Text type="secondary">
                  {t('{count} sélectionnée(s)', { count: selected.length })}
                </Typography.Text>
                <Popconfirm
                  title={t('Désactiver ces {count} métadonnées ?', { count: selected.length })}
                  description={t(EFFET_PLUSIEURS)}
                  okText={t('Désactiver')}
                  okButtonProps={{ danger: true }}
                  cancelText={t('Annuler')}
                  onConfirm={() => void remove(selected)}
                >
                  <Button danger size="small" icon={<icons.disable size={14} />}>
                    {t('Désactiver la sélection')}
                  </Button>
                </Popconfirm>
              </>
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t('Cochez des lignes pour les désactiver en lot.')}
              </Typography.Text>
            )}
          </div>
          <Table<MetaDataRow>
            rowKey="metaDataId"
            dataSource={rows}
            columns={columns}
            size="middle"
            scroll={{ x: 'max-content' }}
            rowSelection={{
              ...selectionLabels<MetaDataRow>(t, (r) => r.label),
              selectedRowKeys: selected,
              onChange: (keys) => setSelected(keys as number[]),
            }}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showTotal: (total) => tn(total, '{count} élément', '{count} éléments'),
            }}
          />
        </Space>
      }
      renderForm={(close) => (
        <NewItemForm>
          <NewItemField label={t('Libellé')} required>
            <Input
              value={labels}
              onChange={(e) => setLabels(e.target.value)}
              onPressEnter={() => labels.trim() && void create(close)}
              placeholder={t('Ex. Montant')}
            />
          </NewItemField>
          <NewItemField label={t('Type de saisie')} required>
            <Select
              style={{ width: '100%' }}
              value={dataType}
              onChange={setDataType}
              options={typeOptions}
            />
          </NewItemField>
          <Button
            type="primary"
            block
            loading={busy}
            disabled={!labels.trim()}
            onClick={() => void create(close)}
          >
            {t('Ajouter')}
          </Button>
        </NewItemForm>
      )}
    />
  );
}
