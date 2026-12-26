'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Input, Table, TreeSelect } from 'antd';
import type { TableColumnsType } from 'antd';
import { NewItemField, NewItemForm, RefLayout } from '../../../components/RefLayout';
import { EditableLocation, EditableText, type TreeOption } from '../../../components/editable';
import { LoadFailure } from '../../../components/LoadFailure';
import { useConfirm, useNotify } from '../../../components/feedback';
import { TableSkeleton } from '../../../components/skeletons';
import { icons } from '../../../theme/icons';
import { colors } from '../../../theme/tokens';
import {
  createOrganigramme,
  deleteOrganigramme,
  listOrganigramme,
  reparentOrganigramme,
  updateOrganigramme,
  type OrganigrammeNode,
} from '../../../lib/courriers';
import { ApiError } from '../../../lib/api';
import { useT } from '../../../i18n/LocaleProvider';

/** Construit les options TreeSelect depuis la liste plate (parentId). */
function buildTree(rows: OrganigrammeNode[]): TreeOption[] {
  const byId = new Map<number, TreeOption>();
  rows.forEach((r) => byId.set(r.organigrammeId, { value: r.organigrammeId, title: r.label }));
  const roots: TreeOption[] = [];
  rows.forEach((r) => {
    const node = byId.get(r.organigrammeId)!;
    const parent = r.parentId != null ? byId.get(r.parentId) : undefined;
    if (parent) (parent.children ??= []).push(node);
    else roots.push(node);
  });
  return roots;
}

/**
 * Gouttières de profondeur. L'arbre est rendu à plat dans une Table : sans trait vertical,
 * seul un retrait séparait un enfant de son parent — illisible dès le troisième niveau.
 * Un trait par niveau traversé, sur la couleur de séparateur du thème (donc lisible en clair
 * comme en sombre).
 */
function DepthGuides({ depth }: { depth: number }) {
  if (depth <= 0) return null;
  return (
    <>
      {Array.from({ length: depth }, (_, level) => (
        <span
          key={level}
          aria-hidden
          style={{
            width: 20,
            flex: 'none',
            // `alignSelf: stretch` : le trait prend toute la hauteur de la ligne, sinon il
            // se réduit à la hauteur du libellé et les niveaux ne se rejoignent plus.
            alignSelf: 'stretch',
            borderInlineStart: `1px solid var(--ant-color-split, ${colors.borderSecondary})`,
          }}
        />
      ))}
    </>
  );
}

export default function OrganigrammesPage() {
  const notify = useNotify();
  const { t, tn } = useT();
  const { confirm } = useConfirm();
  const [rows, setRows] = useState<OrganigrammeNode[]>([]);
  const [label, setLabel] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [firstLoad, setFirstLoad] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [highlightId, setHighlightId] = useState<number | null>(null);

  // Échec du chargement : le référentiel ne doit pas s'annoncer vide (cf. RefLayout).
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel par RefLayout, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listOrganigramme());
      setLoadFailed(false);
      setForbidden(false);
    } catch (e) {
      setLoadFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      setLoading(false);
      setFirstLoad(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const tree = useMemo(() => buildTree(rows), [rows]);
  const labelById = useMemo(() => new Map(rows.map((r) => [r.organigrammeId, r.label])), [rows]);

  const create = async (close: () => void) => {
    setBusy(true);
    try {
      const created = await createOrganigramme({
        label: label.trim(),
        parentId: parentId ?? undefined,
      });
      setLabel('');
      setParentId(null);
      await load();
      // Repère visuel : dans un arbre à plat trié par le serveur, un nœud neuf se perd.
      const createdId = created?.organigrammeId;
      if (typeof createdId === 'number') {
        setHighlightId(createdId);
        setTimeout(() => setHighlightId(null), 1400);
      }
      notify.success(t('Nœud créé'));
      close();
    } catch (e) {
      notify.error(e, t('Création impossible'));
    } finally {
      setBusy(false);
    }
  };

  const rename = async (id: number, next: string) => {
    try {
      await updateOrganigramme(id, next);
      await load();
      notify.success(t('Modifié'));
    } catch (e) {
      notify.error(e, t('Modification impossible'));
      await load();
    }
  };

  const move = async (id: number, next: number | null) => {
    try {
      await reparentOrganigramme(id, next);
      await load();
      notify.success(t('Nœud déplacé'));
    } catch (e) {
      notify.error(e, t('Déplacement impossible'));
      await load();
    }
  };

  // La désactivation ne se défait pas depuis l'écran : confirmation au verbe de l'action ; en cas
  // d'échec la modale reste ouverte et le dit (voir useConfirm).
  const remove = (r: OrganigrammeNode) =>
    confirm({
      title: t('Désactiver ce nœud ?'),
      content: t(
        'Le nœud et tout son sous-arbre seront désactivés ; les courriers existants conservent leur rattachement.',
      ),
      kind: 'deactivate',
      onOk: async () => {
        await deleteOrganigramme(r.organigrammeId);
        await load();
        notify.success(t('Nœud et son sous-arbre désactivés'));
      },
    });

  const columns: TableColumnsType<OrganigrammeNode> = [
    {
      title: t('Nœud (service / direction)'),
      dataIndex: 'label',
      key: 'label',
      render: (_, r) => (
        <span style={{ display: 'inline-flex', alignItems: 'stretch', minHeight: 26 }}>
          <DepthGuides depth={r.depth} />
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              paddingInlineStart: r.depth > 0 ? 8 : 0,
              // Les racines portent le poids de la hiérarchie sans dépendre du seul retrait.
              fontWeight: r.depth === 0 ? 600 : 400,
            }}
          >
            <EditableText value={r.label} required onSave={(v) => rename(r.organigrammeId, v)} />
          </span>
        </span>
      ),
    },
    {
      title: t('Parent'),
      key: 'parent',
      width: 260,
      render: (_, r) => (
        <EditableLocation
          currentId={r.parentId}
          currentLabel={r.parentId != null ? (labelById.get(r.parentId) ?? '') : t('— Racine —')}
          options={tree}
          onSave={(v) => move(r.organigrammeId, v)}
          emptyLabel={t('Racine')}
        />
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 56,
      align: 'center',
      // La cible tactile de 40 px porterait la ligne à 70 px avec le padding de la densité
      // consultation : la cellule d'action rend son padding vertical au bouton.
      onCell: () => ({ style: { paddingBlock: 0, verticalAlign: 'middle' } }),
      render: (_, r) => (
        <Button
          type="text"
          danger
          aria-label={t('Désactiver le nœud {label}', { label: r.label })}
          style={{ height: 40, minWidth: 40 }}
          icon={<icons.delete size={16} />}
          onClick={() => remove(r)}
        />
      ),
    },
  ];

  return (
    <RefLayout
      loadFailed={loadFailed && rows.length === 0}
      accessDenied={forbidden}
      onRetry={load}
      icon="organigramme"
      title={t('Organigrammes')}
      tableTitle={t('Organigramme')}
      formTitle={t('Nouveau nœud')}
      tableSpan={16}
      table={
        // Sans état de chargement, la table affichait « Aucune donnée » le temps du premier appel.
        firstLoad && loading ? (
          <TableSkeleton rows={6} columns={3} />
        ) : (
          <>
            {/* Relecture manquée alors que des lignes sont déjà affichées : elles peuvent être périmées. */}
            {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
            <Table<OrganigrammeNode>
              rowKey="organigrammeId"
              dataSource={rows}
              columns={columns}
              loading={loading}
              size="middle"
              scroll={{ x: 'max-content' }}
              // Sélection purement visuelle : dans une longue liste à plat, elle sert de repère
              // le temps de suivre une branche du regard (aucune incidence métier). Le fond vient
              // de la classe AntD de ligne sélectionnée (jeton de thème), pas d'un style en ligne.
              rowClassName={(r) =>
                [
                  r.organigrammeId === highlightId ? 'da-row-flash' : '',
                  r.organigrammeId === selectedId ? 'ant-table-row-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')
              }
              // Ligne atteignable au clavier (Tab, puis Entrée ou Espace) ; on ignore les touches
              // venues des champs éditables qu'elle contient.
              onRow={(r) => ({
                tabIndex: 0,
                onClick: () => setSelectedId(r.organigrammeId),
                onKeyDown: (e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedId(r.organigrammeId);
                  }
                },
                'aria-selected': r.organigrammeId === selectedId,
              })}
              pagination={{
                pageSize: 20,
                showSizeChanger: true,
                showTotal: (total) => tn(total, '{count} nœud', '{count} nœuds'),
              }}
            />
          </>
        )
      }
      renderForm={(close) => (
        <NewItemForm>
          <NewItemField label={t('Nom du nœud')} required>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onPressEnter={() => label.trim() && void create(close)}
              placeholder={t('Ex. Direction générale')}
            />
          </NewItemField>
          <NewItemField label={t('Parent (vide = racine)')}>
            <TreeSelect
              style={{ width: '100%' }}
              allowClear
              showSearch
              treeNodeFilterProp="title"
              treeDefaultExpandAll
              placeholder={t('— Racine —')}
              value={parentId ?? undefined}
              onChange={(v) => setParentId((v as number) ?? null)}
              treeData={tree}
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
