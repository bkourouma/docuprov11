'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, Input, Popconfirm, Select, Space, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { apiJson } from '../../../lib/api';
import { filterByLabel, normalizeText } from '../../../lib/filters';
import { EmptyState } from '../../../components/EmptyState';
import { FormField } from '../../../components/FieldLabel';
import { useNotify } from '../../../components/feedback';
import { LoadFailure } from '../../../components/LoadFailure';
import { PageHeader } from '../../../components/PageHeader';
import { TableSkeleton } from '../../../components/skeletons';
import { icons } from '../../../theme/icons';
import { useT } from '../../../i18n/LocaleProvider';
import {
  clearSelection,
  libelleConfirmation,
  nombreMasques,
  purgerSelection,
  selectVisible,
  selectVisibleLabel,
  utilisateurs,
} from './selection';

const { Text } = Typography;

interface UserRow {
  userId: number;
  username: string;
  fullName: string | null;
  confidentialiteId: number | null;
  confidentialite: { confidentialiteId: number; label: string; rank: number } | null;
}

/** Compte super-admin protégé (seed) : `PATCH /users/:id` le rejette toujours, donc il n'a pas sa place ici. */
const PROTECTED_ADMIN = 'admin';

interface ConfidentialiteOption {
  confidentialiteId: number;
  label: string;
  rank: number;
}

/**
 * Sécurité Documentaire — « Confidentialité des utilisateurs » : affecte un niveau de
 * confidentialité à plusieurs utilisateurs en une seule opération (legacy `UpdateConfidentiality`).
 * `/admin/users` sait déjà éditer ce champ, mais un utilisateur à la fois — cet écran couvre le
 * geste en masse que le legacy propose.
 *
 * Écrit via `PATCH /users/confidentialite` (endpoint dédié) et NON via `PATCH /users/:id` : ce
 * dernier reste réservé au menu « Utilisateurs » car il touche aussi `isAdmin`, `roleId` et le mot
 * de passe. L'endpoint dédié n'expose que le champ de cet écran, et accepte donc ce menu-ci.
 */
export default function ConfidentialiteUtilisateursPage() {
  const notify = useNotify();
  const { t, tn } = useT();
  const i18n = { t, tn };
  const [users, setUsers] = useState<UserRow[]>([]);
  const [niveaux, setNiveaux] = useState<ConfidentialiteOption[]>([]);
  const [loading, setLoading] = useState(true);
  // Échec de lecture : la table ne doit pas s'annoncer « Aucun compte à habiliter ».
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [choix, setChoix] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [u, n] = await Promise.all([
        apiJson<UserRow[]>('/users'),
        apiJson<ConfidentialiteOption[]>('/referentials/confidentialites'),
      ]);
      const comptes = u.filter((row) => row.username !== PROTECTED_ADMIN);
      setUsers(comptes);
      // Un compte supprimé entre-temps ne doit pas rester compté dans « Appliquer (n) ».
      setSelectedIds((cur) =>
        purgerSelection(
          cur,
          comptes.map((c) => c.userId),
        ),
      );
      setNiveaux(n);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const apply = async () => {
    if (selectedIds.length === 0) {
      notify.warning(t('Sélectionnez au moins un utilisateur.'));
      return;
    }
    setBusy(true);
    try {
      const { updated } = await apiJson<{ updated: number }>('/users/confidentialite', {
        method: 'PATCH',
        body: JSON.stringify({ userIds: selectedIds, confidentialiteId: choix }),
      });
      notify.success(t('Niveau appliqué à {users}.', { users: utilisateurs(updated, i18n) }));
      setSelectedIds([]);
      await load();
    } catch (e) {
      notify.error(e, t('Mise à jour impossible.'));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Recherche d'appoint : elle restreint l'affichage ET la portée de « Sélectionner tout le
   * monde », dont le libellé chiffre les comptes affichés.
   */
  const visibleUsers = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return users;
    return users.filter(
      (u) => normalizeText(u.fullName ?? '').includes(q) || normalizeText(u.username).includes(q),
    );
  }, [users, query]);

  const masques = nombreMasques(
    selectedIds,
    visibleUsers.map((u) => u.userId),
  );
  const choixLabel = niveaux.find((n) => n.confidentialiteId === choix)?.label ?? null;

  const columns: TableColumnsType<UserRow> = [
    { title: t('Utilisateur'), key: 'label', render: (_, r) => r.fullName || r.username },
    {
      // Deux homonymes ne se distinguent que par leur identifiant de connexion : il devient
      // une colonne à part entière, en chasse fixe comme partout où l'on compare des codes.
      title: t('Identifiant'),
      dataIndex: 'username',
      key: 'username',
      width: 220,
      render: (v: string) => <span className="da-mono">{v}</span>,
    },
    {
      title: t('Confidentialité actuelle'),
      key: 'confidentialite',
      width: 240,
      // Le niveau est une donnée de classement, pas un état : texte simple.
      render: (_, r) =>
        r.confidentialite ? r.confidentialite.label : <Text type="secondary">{t('Aucune')}</Text>,
    },
  ];

  return (
    <div>
      <PageHeader title={t('Confidentialité des utilisateurs')} />

      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        {/* Enfants directs de la carte : `.da-flush-card` leur donne la gouttière de 16 × 24 px. */}
        <div>
          <Space wrap align="end" size="middle">
          <FormField label={t('Niveau à appliquer')}>
            <Select
              id="conf-niveau"
              style={{ minWidth: 260 }}
              value={choix ?? undefined}
              onChange={(v) => setChoix((v as number) ?? null)}
              options={niveaux.map((n) => ({ value: n.confidentialiteId, label: n.label }))}
              allowClear
              showSearch
              filterOption={filterByLabel}
              placeholder={t('Aucun — retirer l’habilitation')}
            />
          </FormField>
          <FormField label={t('Rechercher')}>
            <Input
              id="conf-recherche"
              allowClear
              style={{ minWidth: 240 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              prefix={<icons.search size={14} />}
              placeholder={t('Nom ou identifiant')}
            />
          </FormField>
          <Button
            icon={<icons.check size={16} />}
            disabled={visibleUsers.length === 0}
            onClick={() =>
              setSelectedIds((cur) =>
                selectVisible(
                  cur,
                  visibleUsers.map((u) => u.userId),
                ),
              )
            }
          >
            {selectVisibleLabel(visibleUsers.length, i18n)}
          </Button>
          <Button disabled={selectedIds.length === 0} onClick={() => setSelectedIds(clearSelection())}>
            {t('Tout désélectionner')}
          </Button>
          {/* L'opération écrase une habilitation existante sans retour possible : elle passe
              par une confirmation qui chiffre la portée et énonce la conséquence. */}
          <Popconfirm
            title={libelleConfirmation(selectedIds.length, masques, i18n)}
            description={
              choixLabel
                ? t('Leur habilitation actuelle sera remplacée par « {niveau} ».', { niveau: choixLabel })
                : t('Leur habilitation sera retirée : ils n’atteindront plus aucun document porteur d’un niveau.')
            }
            okText={choixLabel ? t('Appliquer') : t('Retirer')}
            cancelText={t('Annuler')}
            okButtonProps={{ danger: !choixLabel }}
            disabled={selectedIds.length === 0}
            onConfirm={() => void apply()}
          >
            <Button
              type="primary"
              icon={<icons.check size={16} />}
              loading={busy}
              disabled={selectedIds.length === 0}
            >
              {t('Appliquer ({n})', { n: selectedIds.length })}
            </Button>
          </Popconfirm>
          </Space>
        </div>

        {/* La sémantique destructive du niveau vide était portée par le seul placeholder :
            elle s'affiche dès qu'une sélection est prête à partir sans niveau. */}
        {!choix && selectedIds.length > 0 && (
          <Alert
            type="warning"
            showIcon
            message={t('Aucun niveau sélectionné')}
            description={t(
              'Appliquer maintenant RETIRERA l’habilitation de {users}, qui perdront l’accès à tout document porteur d’un niveau de confidentialité.',
              { users: utilisateurs(selectedIds.length, i18n) },
            )}
          />
        )}

        {loading && users.length === 0 && !loadFailed ? (
          <TableSkeleton rows={6} columns={3} />
        ) : loadFailed && users.length === 0 ? (
          <LoadFailure onRetry={load} />
        ) : (
          <>
            {loadFailed && <LoadFailure variant="inline" onRetry={load} />}
            <Table<UserRow>
              rowKey="userId"
              dataSource={visibleUsers}
              columns={columns}
              size="middle"
              scroll={{ x: 'max-content' }}
              locale={{
                emptyText: (
                  <EmptyState
                    icon="users"
                    compact
                    title={query ? t('Aucun utilisateur trouvé') : t('Aucun compte à habiliter')}
                  />
                ),
              }}
              rowSelection={{
                selectedRowKeys: selectedIds,
                // Les comptes cochés puis masqués par la recherche restent cochés : le compteur
                // « Appliquer (n) » les compte.
                preserveSelectedRowKeys: true,
                onChange: (keys) => setSelectedIds(keys as number[]),
              }}
              pagination={{
                pageSize: 20,
                showSizeChanger: true,
                showTotal: (total) => tn(total, '{count} utilisateur', '{count} utilisateurs'),
              }}
            />
          </>
        )}
      </Card>
    </div>
  );
}
