'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Card, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '../../../components/PageHeader';
import { EditableLocation, type TreeOption } from '../../../components/editable';
import { AccessDenied } from '../../../components/AccessDenied';
import { LoadFailure } from '../../../components/LoadFailure';
import { StateMark } from '../../../components/StateMark';
import { useNotify } from '../../../components/feedback';
import { TableSkeleton } from '../../../components/skeletons';
import {
  assignRoleOrganigramme,
  listOrganigramme,
  listRoleAssignments,
  type OrganigrammeNode,
  type RoleAssignmentRow,
} from '../../../lib/courriers';
import { ApiError } from '../../../lib/api';
import { useT } from '../../../i18n/LocaleProvider';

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

export default function RoleOrganigrammePage() {
  const notify = useNotify();
  const { t, tn } = useT();
  const [roles, setRoles] = useState<RoleAssignmentRow[]>([]);
  const [nodes, setNodes] = useState<OrganigrammeNode[]>([]);
  const [loading, setLoading] = useState(true);
  // Échec de lecture mémorisé : l'écran ne doit jamais l'annoncer comme « aucun rôle ».
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [r, n] = await Promise.all([listRoleAssignments(), listOrganigramme()]);
      setRoles(r);
      setNodes(n);
      setLoadFailed(false);
      setForbidden(false);
    } catch (e) {
      // Pas de message flottant : l'échec est dit dans la carte.
      setLoadFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const tree = useMemo(() => buildTree(nodes), [nodes]);

  const assign = async (roleId: number, organigrammeId: number | null) => {
    try {
      await assignRoleOrganigramme(roleId, organigrammeId);
      await load();
      notify.success(t('Assignation enregistrée'));
    } catch (e) {
      notify.error(e, t('Assignation impossible'));
      await load();
    }
  };

  const columns: TableColumnsType<RoleAssignmentRow> = [
    { title: t('Rôle'), dataIndex: 'name', key: 'name' },
    {
      title: t('Organigramme assigné'),
      key: 'organigramme',
      width: 320,
      render: (_, r) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <EditableLocation
            currentId={r.organigrammeId}
            currentLabel={r.organigramme?.label ?? ''}
            options={tree}
            onSave={(v) => assign(r.roleId, v)}
            emptyLabel={t('Non rattaché')}
          />
          {r.organigrammeId == null && (
            // Un rôle non rattaché produit des courriers sans organigramme : le tiret d'une
            // cellule vide ne le disait pas. C'est un état : marque d'état, pas une étiquette pleine.
            <StateMark tone="warning" title={t("Aucun nœud d'organigramme n'est assigné à ce rôle.")}>
              {t('Non rattaché')}
            </StateMark>
          )}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t('Rôles ↔ organigramme')} />
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message={t('À quoi sert ce rattachement ?')}
        description={t(
          "À l'enregistrement d'un courrier, l'organigramme est dérivé du rôle de son destinataire. Il n'existe pas de table dédiée : l'assignation est portée par une colonne du rôle.",
        )}
      />
      <Card title={t('Rôles')} className="da-flush-card" styles={{ body: { padding: 0 } }}>
        {loading && roles.length === 0 && !loadFailed ? (
          <div>
            <TableSkeleton rows={6} columns={2} />
          </div>
        ) : forbidden ? (
          <AccessDenied />
        ) : loadFailed && roles.length === 0 ? (
          <LoadFailure title={t('Les rôles n’ont pas pu être chargés')} onRetry={load} />
        ) : (
          <>
            {loadFailed && <LoadFailure variant="inline" onRetry={load} />}
            <Typography.Paragraph type="secondary">
              {t('Un rôle sans organigramme laisse le courrier sans rattachement organisationnel.')}
            </Typography.Paragraph>
            <Table<RoleAssignmentRow>
              rowKey="roleId"
              dataSource={roles}
              columns={columns}
              size="middle"
              loading={loading}
              scroll={{ x: 'max-content' }}
              pagination={{ pageSize: 20, showTotal: (total) => tn(total, '{count} rôle', '{count} rôles') }}
            />
          </>
        )}
      </Card>
    </div>
  );
}
