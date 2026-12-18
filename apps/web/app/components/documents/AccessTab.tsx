'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Popconfirm,
  Select,
  Space,
  Table,
  Tooltip,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import {
  documentsApi,
  lookups,
  type ActorOption,
  type DocumentPermissionRow,
} from '../../lib/archives';
import { apiJson } from '../../lib/api';
import { filterByLabel } from '../../lib/filters';
import { personName } from '../mail/mailFormat';
import { useNotify } from '../feedback';
import { EmptyState } from '../EmptyState';
import { FieldLabel, FormField } from '../FieldLabel';
import { LoadFailure } from '../LoadFailure';
import { StateTag } from './shared';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';

const { Text } = Typography;

/**
 * Cible pointable de l'unique action destructrice de l'onglet : 40 px, là où le `size="small"`
 * d'AntD tombe à 28 px — écart d'autant moins tenable que le geste retire un droit et n'est pas
 * rattrapable en un clic.
 *
 * La marge négative reprend exactement le `cellPaddingBlockSM` du thème (7 px de part et
 * d'autre) : le bouton déborde dans le rembourrage de sa cellule au lieu de l'allonger, ce qui
 * garde la ligne au gabarit des autres tables annexes de la fiche au lieu de l'étirer à 55 px.
 */
const ROW_ACTION_SIZE = 40;
const ROW_ACTION_BLEED = -7;

interface LevelRow {
  permissionLevelId: number;
  name: string;
}
interface GroupRow {
  groupId: number;
  name: string;
}

/**
 * Onglets « Accès par Utilisateur » et « Accès par Profil » — un seul composant paramétré par
 * `scope` : les deux listent la même table (`document_permission`), au bénéficiaire près. Les
 * dupliquer aurait fait diverger deux écrans identiques à un champ de formulaire près.
 *
 * Depuis le 2026-08-04, le niveau accordé ici est RÉELLEMENT appliqué (cf. mémo
 * `docupro-v6-permission-levels-enforcement`) : Consultation (2, plancher de quiconque peut ouvrir
 * la fiche) ne donne accès qu'à la lecture, Modification (3) déverrouille l'onglet Indexation,
 * Administration (4) — géré ici via `canManage`, calculé par la page appelante à partir du niveau
 * effectif — permet d'accorder/retirer ces droits, Archivistique (5) déverrouille en plus le cycle
 * de vie et la création d'un nouveau prêt. « Denied » n'apparaît jamais dans la liste des niveaux :
 * l'absence de droit EST le refus.
 */
export function AccessTab({
  documentId,
  canManage,
  scope,
}: {
  documentId: number;
  canManage: boolean;
  scope: 'user' | 'group';
}) {
  const notify = useNotify();
  const { t, dir, format } = useT();
  const fmt = (iso: string | null) => (iso ? format.date(iso) : '—');
  const isGroup = scope === 'group';

  const [rows, setRows] = useState<DocumentPermissionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actors, setActors] = useState<ActorOption[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [targetId, setTargetId] = useState<number | null>(null);
  const [levelId, setLevelId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Dayjs | null>(null);
  const [endDate, setEndDate] = useState<Dayjs | null>(null);
  const [busy, setBusy] = useState(false);
  // Échecs de lecture mémorisés : ils ne se lisent jamais « Aucun droit explicite » ni comme une
  // liste de choix vide.
  const [failed, setFailed] = useState(false);
  const [choicesLoading, setChoicesLoading] = useState(true);
  const [choicesFailed, setChoicesFailed] = useState(false);
  // Les erreurs de champ n'apparaissent qu'après une tentative d'envoi : pas d'alerte avant la saisie.
  const [submitted, setSubmitted] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const all = await documentsApi.permissions(documentId);
      setRows(all.filter((r) => r.scope === scope));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [documentId, scope]);

  // Niveaux + candidats (utilisateurs ou profils) : sans eux le formulaire ne peut rien proposer.
  const loadChoices = useCallback(async () => {
    setChoicesLoading(true);
    setChoicesFailed(false);
    try {
      const [lv, candidates] = await Promise.all([
        apiJson<LevelRow[]>('/referentials/permission-levels'),
        // Lookup déjà exposé pour l'administration des utilisateurs — pas de second endpoint à créer.
        isGroup ? apiJson<GroupRow[]>('/users/groups/all') : lookups.actors(),
      ]);
      setLevels(lv);
      if (isGroup) setGroups(candidates as GroupRow[]);
      else setActors(candidates as ActorOption[]);
    } catch {
      setChoicesFailed(true);
    } finally {
      setChoicesLoading(false);
    }
  }, [isGroup]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadChoices();
  }, [loadChoices]);

  const targetError =
    submitted && targetId == null
      ? isGroup
        ? t('Choisissez un profil.')
        : t('Choisissez un utilisateur.')
      : undefined;
  const levelError = submitted && levelId == null ? t('Choisissez un niveau.') : undefined;
  const endError =
    startDate && endDate && endDate.isBefore(startDate, 'day')
      ? t('La date de fin précède la date de début.')
      : undefined;
  // Raison affichée sur le bouton quand il est inactif (liste de choix absente).
  const blockedReason = choicesLoading
    ? t('Chargement des choix en cours.')
    : choicesFailed
      ? t('Les choix n’ont pas pu être chargés.')
      : null;

  const grant = async () => {
    setSubmitted(true);
    if (targetId == null || levelId == null || endError) return;
    setBusy(true);
    try {
      await documentsApi.grantPermission(documentId, {
        ...(isGroup ? { groupId: targetId } : { userGroupId: targetId }),
        permissionLevelId: levelId,
        ...(startDate ? { startDate: startDate.format('YYYY-MM-DD') } : {}),
        ...(endDate ? { endDate: endDate.format('YYYY-MM-DD') } : {}),
      });
      notify.success(t('Droit accordé.'));
      setSubmitted(false);
      setTargetId(null);
      setLevelId(null);
      setStartDate(null);
      setEndDate(null);
      await load();
    } catch (e) {
      notify.error(e, t('Le droit n’a pas pu être accordé.'));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (permissionId: number) => {
    try {
      await documentsApi.revokePermission(documentId, permissionId);
      notify.success(t('Droit retiré.'));
      await load();
    } catch (e) {
      notify.error(e, t('Le droit n’a pas pu être retiré.'));
    }
  };

  const columns: TableColumnsType<DocumentPermissionRow> = [
    {
      // Nom sur UNE ligne : « Admin Système » se coupait en deux dans une colonne étroite. Le
      // débordement éventuel part dans le défilement horizontal de la table (`scroll.x`).
      title: isGroup ? t('Profil') : t('Utilisateur'),
      key: 'label',
      render: (_, r) => <span style={{ whiteSpace: 'nowrap' }}>{r.label}</span>,
    },
    {
      title: t('Niveau'),
      key: 'level',
      width: 190,
      render: (_, r) => <StateTag tone="brand">{r.permissionLevelName}</StateTag>,
    },
    {
      title: t('Accordé le'),
      key: 'grantedAt',
      width: 140,
      render: (_, r) => format.date(r.grantedAt),
    },
    {
      title: t('Période'),
      key: 'period',
      width: 210,
      render: (_, r) =>
        r.startDate || r.endDate ? (
          <span style={{ whiteSpace: 'nowrap' }}>
            {fmt(r.startDate)} {dir === 'rtl' ? '←' : '→'} {fmt(r.endDate)}
          </span>
        ) : (
          <Text type="secondary">{t('Sans limite')}</Text>
        ),
    },
    ...(canManage
      ? [
          {
            title: '',
            key: 'actions',
            width: 64,
            align: 'center' as const,
            render: (_: unknown, r: DocumentPermissionRow) => (
              <Popconfirm
                title={t('Retirer ce droit ?')}
                description={
                  isGroup
                    ? t('Le profil perdra l’accès nominatif à ce document.')
                    : t('L’utilisateur perdra l’accès nominatif à ce document.')
                }
                okText={t('Retirer')}
                okButtonProps={{ danger: true }}
                cancelText={t('Annuler')}
                onConfirm={() => void revoke(r.documentPermissionId)}
              >
                <Tooltip title={t('Retirer ce droit')}>
                  <Button
                    type="text"
                    danger
                    aria-label={t('Retirer ce droit')}
                    icon={<icons.delete size={16} />}
                    style={{
                      width: ROW_ACTION_SIZE,
                      height: ROW_ACTION_SIZE,
                      marginBlock: ROW_ACTION_BLEED,
                    }}
                  />
                </Tooltip>
              </Popconfirm>
            ),
          },
        ]
      : []),
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {canManage && (
        <>
          {choicesFailed && (
            <LoadFailure
              compact
              title={
                isGroup
                  ? t('Les profils et les niveaux n’ont pas pu être chargés')
                  : t('Les utilisateurs et les niveaux n’ont pas pu être chargés')
              }
              onRetry={loadChoices}
            />
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: space.sm, width: '100%' }}>
            <FormField
              label={isGroup ? t('Profil') : t('Utilisateur')}
              required
              error={targetError}
              style={{ flex: '1 1 260px', minWidth: 260 }}
            >
              <Select
                style={{ width: '100%' }}
                value={targetId ?? undefined}
                onChange={(v) => setTargetId((v as number) ?? null)}
                options={
                  isGroup
                    ? groups.map((g) => ({ value: g.groupId, label: g.name }))
                    : // `Actor.label` vaut « Nom — Groupe » : on ne garde que la personne, le groupe
                      // n'étant plus affiché nulle part sur cet onglet (colonne retirée le 2026-09-08).
                      actors.map((a) => ({ value: a.userGroupId, label: personName(a.label) }))
                }
                showSearch
                allowClear
                filterOption={filterByLabel}
                loading={choicesLoading}
                placeholder={isGroup ? t('Choisir un profil') : t('Choisir un utilisateur')}
              />
            </FormField>
            <FormField label={t('Niveau')} required error={levelError} style={{ minWidth: 200 }}>
              <Select
                style={{ width: '100%' }}
                value={levelId ?? undefined}
                onChange={(v) => setLevelId((v as number) ?? null)}
                options={levels.map((l) => ({ value: l.permissionLevelId, label: l.name }))}
                allowClear
                loading={choicesLoading}
                placeholder={t('Choisir un niveau')}
              />
            </FormField>
            <FormField label={t('Date de début')} optional>
              <DatePicker
                value={startDate}
                onChange={setStartDate}
                format="DD/MM/YYYY"
                placeholder={t('JJ/MM/AAAA')}
              />
            </FormField>
            <FormField label={t('Date de fin')} optional error={endError}>
              <DatePicker
                value={endDate}
                onChange={setEndDate}
                format="DD/MM/YYYY"
                placeholder={t('JJ/MM/AAAA')}
              />
            </FormField>
            <div>
              {/* Même hauteur qu'un libellé de champ : le bouton s'aligne sur les champs, pas sur
                  leurs messages d'erreur éventuels. */}
              <FieldLabel>
                <span aria-hidden>&nbsp;</span>
              </FieldLabel>
              {/* Une seule action primaire par écran : « Accorder » reste secondaire, le primaire
                  de la fiche est « Visualiser le document ». Inactif, il dit pourquoi. */}
              <Tooltip title={blockedReason}>
                <span style={{ display: 'inline-block' }}>
                  <Button
                    icon={<icons.add size={16} />}
                    loading={busy}
                    disabled={blockedReason != null}
                    onClick={() => void grant()}
                  >
                    {t('Accorder')}
                  </Button>
                </span>
              </Tooltip>
            </div>
          </div>
        </>
      )}

      {failed ? (
        <LoadFailure compact title={t('Les droits n’ont pas pu être chargés')} onRetry={load} />
      ) : !loading && rows.length === 0 ? (
        <EmptyState compact icon={isGroup ? 'roles' : 'users'} title={t('Aucun droit explicite')} />
      ) : (
        <Table<DocumentPermissionRow>
          rowKey="documentPermissionId"
          dataSource={rows}
          columns={columns}
          loading={loading}
          size="small"
          scroll={{ x: 'max-content' }}
          pagination={false}
        />
      )}
      <Text type="secondary" style={{ fontSize: fontSize.xs }}>
        {t('Les droits par TYPE de document se gèrent dans l’administration, pas ici.')}
      </Text>
    </Space>
  );
}
