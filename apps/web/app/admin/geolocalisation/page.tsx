'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Input, Popconfirm, Table, TreeSelect } from 'antd';
import type { TableColumnsType } from 'antd';
import { apiJson } from '../../lib/api';
import { RefLayout, NewItemField, NewItemForm } from '../../components/RefLayout';
import { EditableText } from '../../components/editable';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { isForbidden } from '../../components/archives/forbidden';

/**
 * Conséquence énoncée dans la confirmation (« verbe + objet + conséquence ») : la suppression est
 * une DÉSACTIVATION en cascade côté serveur (la branche entière passe à `isActive = false`), jamais
 * un effacement des documents qui y sont localisés.
 * Clé du dictionnaire (traduite à l'affichage, jamais au niveau du module).
 */
const EFFET_SUPPRESSION =
  'Les sous-éléments partent avec lui. Les documents déjà localisés restent lisibles, mais l’emplacement ne sera plus proposé.';

interface Loc {
  locationId: number;
  parentId: number | null;
  label: string;
  code: string | null;
  depth: number;
  path: string;
}
interface LocNode extends Loc {
  children?: LocNode[];
}
interface TreeOpt {
  value: number;
  title: string;
  children?: TreeOpt[];
}

function buildTree(rows: Loc[]): LocNode[] {
  const byId = new Map<number, LocNode>();
  rows.forEach((r) => byId.set(r.locationId, { ...r }));
  const roots: LocNode[] = [];
  byId.forEach((node) => {
    const parent = node.parentId != null ? byId.get(node.parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  return roots;
}

function toTreeSelect(nodes: LocNode[]): TreeOpt[] {
  return nodes.map((n) => ({
    value: n.locationId,
    title: n.code ? `${n.label} (${n.code})` : n.label,
    children: n.children ? toTreeSelect(n.children) : undefined,
  }));
}

export default function GeolocalisationPage() {
  const { t, tn } = useT();
  const { message } = App.useApp();
  const [rows, setRows] = useState<Loc[]>([]);
  const [expandedKeys, setExpandedKeys] = useState<number[]>([]);
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [highlightId, setHighlightId] = useState<number | null>(null);

  // Premier chargement (squelette, jamais « vide ») et échec de lecture (« Réessayer ») : cf. RefLayout.
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setDenied(false);
    try {
      const data = await apiJson<Loc[]>('/referentials/locations');
      setRows(data);
      setExpandedKeys(data.map((r) => r.locationId)); // org-chart view: fully expanded
    } catch (e) {
      setLoadFailed(true);
      setDenied(isForbidden(e));
      message.error(e instanceof Error ? e.message : t('Erreur de chargement'));
    } finally {
      setLoading(false);
    }
  }, [message, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const tree = useMemo(() => buildTree(rows), [rows]);
  const parentOptions = useMemo(() => toTreeSelect(tree), [tree]);

  const flash = (id: number) => {
    setHighlightId(id);
    setTimeout(() => setHighlightId(null), 1400);
  };

  const create = async (close: () => void) => {
    setBusy(true);
    try {
      const created = await apiJson<Loc>('/referentials/locations', {
        method: 'POST',
        body: JSON.stringify({
          label: label.trim(),
          code: code.trim(),
          parentId: parentId ?? undefined,
        }),
      });
      setLabel('');
      setCode('');
      setParentId(null);
      await load();
      if (created?.locationId) flash(created.locationId);
      message.success(t('Élément créé'));
      close();
    } catch (e) {
      message.error(e instanceof Error ? e.message : t('Création impossible'));
    } finally {
      setBusy(false);
    }
  };

  const save = async (id: number, patch: { label?: string; code?: string }) => {
    try {
      await apiJson(`/referentials/locations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await load();
      message.success(t('Modifié'));
    } catch (e) {
      message.error(e instanceof Error ? e.message : t('Modification impossible'));
      await load();
    }
  };

  const remove = async (id: number) => {
    try {
      await apiJson(`/referentials/locations/${id}`, { method: 'DELETE' });
      await load();
      message.success(t('Élément désactivé'));
    } catch (e) {
      message.error(e instanceof Error ? e.message : t('Désactivation impossible'));
    }
  };

  const columns: TableColumnsType<LocNode> = [
    {
      title: t('Nom de l’élément'),
      dataIndex: 'label',
      key: 'label',
      render: (_, r) => (
        // Texte primaire sur la ligne retenue comme parent : le fond seul (10 % de primaire) ne se
        // distingue pas d'un survol une fois le pointeur ailleurs.
        <span style={r.locationId === parentId ? { color: 'var(--ant-color-primary)' } : undefined}>
          <EditableText value={r.label} required onSave={(v) => save(r.locationId, { label: v })} />
        </span>
      ),
    },
    {
      title: t('Code'),
      dataIndex: 'code',
      key: 'code',
      width: 200,
      render: (_, r) => (
        <EditableText
          value={r.code}
          required
          mono
          onSave={(v) => save(r.locationId, { code: v })}
        />
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 56,
      align: 'center',
      render: (_, r) => (
        <Popconfirm
          title={t('Désactiver cet élément et ses sous-éléments ?')}
          description={t(EFFET_SUPPRESSION)}
          okText={t('Désactiver')}
          okButtonProps={{ danger: true }}
          cancelText={t('Annuler')}
          onConfirm={() => void remove(r.locationId)}
        >
          <Button
            type="text"
            className="da-ref-remove"
            size="small"
            aria-label={t('Désactiver cet élément')}
            icon={<icons.disable size={16} />}
          />
        </Popconfirm>
      ),
    },
  ];

  return (
    <RefLayout
      loading={loading && rows.length === 0}
      loadFailed={loadFailed && rows.length === 0}
      accessDenied={denied && rows.length === 0}
      onRetry={load}
      icon="geolocalisation"
      title={t('Gestion de la géolocalisation')}
      // Écran hors menu : pas de fil d'Ariane ici (la prop `breadcrumb` de RefLayout existe), faute
      // de rubrique de menu à nommer ; l'en-tête de page porte seul le titre de l'écran.
      exportPath="/referentials/locations/export"
      exportFilename="geolocalisation"
      tableTitle={t('Éléments de géolocalisation')}
      formTitle={t('Nouvel élément')}
      tableSpan={16}
      table={
        <Table<LocNode>
          rowKey="locationId"
          dataSource={tree}
          columns={columns}
          size="middle"
          scroll={{ x: 'max-content' }}
          // `ant-table-row-selected` : la teinte de sélection d'AntD vaut déjà le primaire à ~10 %
          // exigé par la grille — la poser ici évite d'inventer une seconde couleur de surlignage.
          rowClassName={(r) =>
            [
              r.locationId === highlightId ? 'da-row-flash' : '',
              r.locationId === parentId ? 'ant-table-row-selected' : '',
            ]
              .filter(Boolean)
              .join(' ')
          }
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            // La pagination porte sur les RACINES : l'arbre étant déplié, « 10 » peut couvrir
            // beaucoup plus de lignes à l'écran — le compteur le dit plutôt que de le masquer.
            showTotal: (total) => tn(total, '{count} racine', '{count} racines'),
          }}
          expandable={{
            expandedRowKeys: expandedKeys,
            onExpandedRowsChange: (keys) => setExpandedKeys(keys as number[]),
          }}
        />
      }
      renderForm={(close) => (
        // Ordre Nom → Code → Parent, identique aux deux autres arbres (plan de classement,
        // dossiers) : l'identité de l'élément d'abord, son emplacement ensuite.
        <NewItemForm>
          <NewItemField label={t('Nom de l’élément')} required>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onPressEnter={() => label.trim() && code.trim() && void create(close)}
              placeholder={t('Ex. Direction des Archives')}
            />
          </NewItemField>
          <NewItemField label={t('Code')} required>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onPressEnter={() => label.trim() && code.trim() && void create(close)}
              placeholder={t('Ex. DA')}
            />
          </NewItemField>
          <NewItemField label={t('Élément parent')}>
            <TreeSelect
              style={{ width: '100%' }}
              value={parentId ?? undefined}
              onChange={(v) => setParentId((v as number) ?? null)}
              treeData={parentOptions}
              treeDefaultExpandAll
              allowClear
              showSearch
              treeNodeFilterProp="title"
              placeholder={t('Aucun (élément racine)')}
            />
          </NewItemField>
          <Button
            type="primary"
            block
            loading={busy}
            disabled={!label.trim() || !code.trim()}
            onClick={() => void create(close)}
          >
            {t('Ajouter')}
          </Button>
        </NewItemForm>
      )}
    />
  );
}
