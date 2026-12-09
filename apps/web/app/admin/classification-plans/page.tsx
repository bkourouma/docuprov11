'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Input, Popconfirm, Table, TreeSelect } from 'antd';
import type { TableColumnsType } from 'antd';
import { apiJson, errorMessage } from '../../lib/api';
import { RefLayout, NewItemField, NewItemForm } from '../../components/RefLayout';
import { EditableText } from '../../components/editable';
import { useT } from '../../i18n/LocaleProvider';
import { intlTag } from '../../i18n/config';
import { icons } from '../../theme/icons';
import { isForbidden } from '../../components/archives/forbidden';

/**
 * Conséquence énoncée dans la confirmation (« verbe + objet + conséquence ») : la suppression est
 * une DÉSACTIVATION en cascade côté serveur (la branche entière passe à `isActive = false`), jamais
 * un effacement des documents qui la citent.
 * Clé du dictionnaire (traduite à l'affichage, jamais au niveau du module).
 */
const EFFET_SUPPRESSION =
  'Les sous-éléments partent avec lui. Les documents déjà classés restent lisibles, mais la rubrique ne sera plus proposée au classement.';

interface Plan {
  planId: number;
  parentId: number | null;
  label: string;
  code: string | null;
  depth: number;
  path: string;
}
interface PlanNode extends Plan {
  children?: PlanNode[];
}
interface TreeOpt {
  value: number;
  title: string;
  children?: TreeOpt[];
}

/**
 * Tri d'affichage : par COTE, en comparaison naturelle (`numeric`), puis par libellé pour les
 * éléments non cotés — qui passent en dernier.
 *
 * Le serveur trie par `path`, or un chemin est une CHAÎNE : « /10/ » y précède « /2/ ». Sur un
 * plan à cotation décimale, les rubriques sortaient donc dans le désordre (3, 4, 1, 5, 6, 2).
 * Le tri se fait ici plutôt que côté serveur : `path` reste l'ordre naturel des arborescences
 * non cotées (dossiers, géolocalisation), et c'est bien le plan de classement — seul référentiel
 * dont la cote porte l'ordre — qui a besoin d'être présenté autrement.
 */
function compareParCote(a: Plan, b: Plan, tag: string): number {
  if (a.code && b.code) return a.code.localeCompare(b.code, tag, { numeric: true });
  if (a.code) return -1;
  if (b.code) return 1;
  return a.label.localeCompare(b.label, tag);
}

function buildTree(rows: Plan[], tag: string): PlanNode[] {
  const byId = new Map<number, PlanNode>();
  rows.forEach((r) => byId.set(r.planId, { ...r }));
  const roots: PlanNode[] = [];
  byId.forEach((node) => {
    const parent = node.parentId != null ? byId.get(node.parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  const trier = (nodes: PlanNode[]): void => {
    nodes.sort((a, b) => compareParCote(a, b, tag));
    nodes.forEach((n) => n.children && trier(n.children));
  };
  trier(roots);
  return roots;
}

function toTreeSelect(nodes: PlanNode[]): TreeOpt[] {
  return nodes.map((n) => ({
    value: n.planId,
    title: n.code ? `${n.label} (${n.code})` : n.label,
    children: n.children ? toTreeSelect(n.children) : undefined,
  }));
}

export default function ClassificationPlansPage() {
  const { t, tn, locale } = useT();
  const { message } = App.useApp();
  const [rows, setRows] = useState<Plan[]>([]);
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
      const data = await apiJson<Plan[]>('/referentials/plans');
      setRows(data);
      setExpandedKeys(data.map((r) => r.planId)); // org-chart view: fully expanded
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

  const tree = useMemo(() => buildTree(rows, intlTag(locale)), [rows, locale]);
  const parentOptions = useMemo(() => toTreeSelect(tree), [tree]);

  const flash = (id: number) => {
    setHighlightId(id);
    setTimeout(() => setHighlightId(null), 1400);
  };

  const create = async (close: () => void) => {
    setBusy(true);
    try {
      const created = await apiJson<Plan>('/referentials/plans', {
        method: 'POST',
        // `?? undefined` et non `null` : le schéma zod du serveur déclare `parentId` optionnel,
        // ce qui accepte l'absence de clé mais REFUSE un null explicite. Envoyer `null` ferait
        // échouer en 400 toute création d'élément racine.
        body: JSON.stringify({
          label: label.trim(),
          parentId: parentId ?? undefined,
          code: code.trim() || undefined,
        }),
      });
      setLabel('');
      setCode('');
      setParentId(null);
      await load();
      if (created?.planId) flash(created.planId);
      message.success(t('Élément créé'));
      close();
    } catch (e) {
      message.error(errorMessage(e, t('Création impossible'), t));
    } finally {
      setBusy(false);
    }
  };

  const save = async (id: number, patch: { label?: string; code?: string }) => {
    try {
      await apiJson(`/referentials/plans/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      await load();
      message.success(t('Modifié'));
    } catch (e) {
      message.error(errorMessage(e, t('Modification impossible'), t));
      await load();
    }
  };

  const remove = async (id: number) => {
    try {
      await apiJson(`/referentials/plans/${id}`, { method: 'DELETE' });
      await load();
      message.success(t('Élément désactivé'));
    } catch (e) {
      message.error(errorMessage(e, t('Désactivation impossible'), t));
    }
  };

  const columns: TableColumnsType<PlanNode> = [
    {
      title: t('Nom de l’élément'),
      dataIndex: 'label',
      key: 'label',
      render: (_, r) => (
        // Texte primaire sur la ligne retenue comme parent : le fond seul (10 % de primaire) ne se
        // distingue pas d'un survol une fois le pointeur ailleurs.
        <span style={r.planId === parentId ? { color: 'var(--ant-color-primary)' } : undefined}>
          <EditableText value={r.label} required onSave={(v) => save(r.planId, { label: v })} />
        </span>
      ),
    },
    {
      title: t('Code'),
      dataIndex: 'code',
      key: 'code',
      width: 200,
      render: (_, r) => (
        <EditableText value={r.code} mono onSave={(v) => save(r.planId, { code: v })} />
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
          onConfirm={() => void remove(r.planId)}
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
      icon="classification"
      title={t('Plan de classement')}
      exportPath="/referentials/plans/export"
      exportFilename="plan-classement"
      tableTitle={t('Éléments du plan')}
      formTitle={t('Nouvel élément')}
      tableSpan={16}
      table={
        <Table<PlanNode>
          rowKey="planId"
          dataSource={tree}
          columns={columns}
          size="middle"
          scroll={{ x: 'max-content' }}
          // `ant-table-row-selected` : la teinte de sélection d'AntD vaut déjà le primaire à ~10 %
          // exigé par la grille — la poser ici évite d'inventer une seconde couleur de surlignage.
          rowClassName={(r) =>
            [
              r.planId === highlightId ? 'da-row-flash' : '',
              r.planId === parentId ? 'ant-table-row-selected' : '',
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
        // Ordre Nom → Code → Parent, identique aux deux autres arbres (dossiers, géolocalisation) :
        // l'identité de l'élément d'abord, son emplacement ensuite.
        <NewItemForm>
          <NewItemField label={t('Nom de l’élément')} required>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onPressEnter={() => label.trim() && void create(close)}
              placeholder={t('Ex. Ressources humaines')}
            />
          </NewItemField>
          <NewItemField label={t('Code')}>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onPressEnter={() => label.trim() && void create(close)}
              placeholder={t('Ex. RH')}
            />
          </NewItemField>
          {/* Parent FACULTATIF, comme pour les dossiers et la géolocalisation : sans cela,
              un plan vide (ou dont la racine a été désactivée) ne pouvait plus rien accueillir
              — aucun parent proposé, donc aucune création possible. */}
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
            disabled={!label.trim()}
            onClick={() => void create(close)}
          >
            {t('Ajouter')}
          </Button>
        </NewItemForm>
      )}
    />
  );
}
