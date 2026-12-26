'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Popconfirm,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import type { Dayjs } from 'dayjs';
import { apiJson } from '../../lib/api';
import { lookups, type DocumentTypeOption } from '../../lib/archives';
import { actorTotalLabel, rightsCountLabel, typePermissionsApi, type TypePermissionRow } from '../../lib/security';
import { filterByLabel } from '../../lib/filters';
import { useT } from '../../i18n/LocaleProvider';
import { PageHeader } from '../PageHeader';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { useNotify } from '../feedback';
import { TableSkeleton } from '../skeletons';
import { icons, type IconName } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';
import { actionsColumnPin } from '../table-pin';

const { Text } = Typography;

/**
 * Champ de la barre d'octroi. Le libellé est PERSISTANT : le placeholder seul disparaissait dès
 * la première valeur choisie, emportant avec lui la mention « facultatif » des deux dates — la
 * barre finissait alignée sur six contrôles que plus rien n'identifiait. `htmlFor` vise l'`id`
 * du contrôle AntD, qui le pose sur son input interne.
 */
function GrantField({
  htmlFor,
  label,
  hint,
  children,
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: space.sm }}>
      <label htmlFor={htmlFor} style={{ fontSize: fontSize.base }}>
        {label}
        {hint && <Text type="secondary"> {hint}</Text>}
      </label>
      {children}
    </div>
  );
}

interface LevelRow {
  permissionLevelId: number;
  name: string;
}
interface ActorRow {
  value: number;
  label: string;
}

/** Un groupe = un bénéficiaire (acteur ou rôle) et les droits qui lui sont accordés. */
interface ActorGroup {
  key: string;
  actor: string;
  items: TypePermissionRow[];
}

/**
 * Largeur FIXE des sélections multiples : avec `minWidth`, `maxTagCount="responsive"` dans un
 * `Space wrap` fait dépendre la largeur des étiquettes affichées, et la barre oscille sans fin.
 */
const GRANT_MULTI_WIDTH = 260;

/**
 * Sécurité Documentaire — droits par TYPE de document, un seul composant paramétré par `scope` :
 * « Sécurité type document par utilisateur » et « par rôle » lisent et écrivent la MÊME table
 * (`document_type_permission`), au bénéficiaire près — même patron que `AccessTab` pour les droits
 * par document. `actorsLoader` fournit les options du bénéficiaire (acteurs nommés ou rôles).
 *
 * L'octroi porte sur un produit cartésien acteurs × types : pas d'endpoint bulk dédié, une boucle
 * client suffit (volumes réalistes ici — quelques acteurs, quelques types).
 *
 * Le tableau est un ACCORDÉON, une ligne d'en-tête par bénéficiaire à déplier pour voir ses droits
 * — même patron que « Métadonnées par type de document »
 * (`app/admin/archives/metadonnees-types/page.tsx`). C'est justement le produit cartésien qui rend
 * la liste à plat pénible à lire, le même nom s'y répétant sur autant de lignes que de types.
 */
export function TypeSecurityPage({
  scope,
  icon,
  title,
  actorLabel,
  actorPlaceholder,
  actorsLoader,
}: {
  scope: 'user' | 'role';
  icon: IconName;
  title: string;
  actorLabel: string;
  actorPlaceholder: string;
  actorsLoader: () => Promise<ActorRow[]>;
}) {
  const notify = useNotify();
  const { t, tn, locale, format } = useT();
  const fmt = (iso: string | null) => (iso ? format.date(iso) : '—');
  // Fond des lignes de groupe : le ton d'en-tête de table, identique au fond de carte dans les
  // deux thèmes (theadBg === bgContainer) : la variable du thème suffit, sans branche claire/sombre.
  const groupBg = 'var(--ant-color-bg-container)';

  const [rows, setRows] = useState<TypePermissionRow[]>([]);
  const [types, setTypes] = useState<DocumentTypeOption[]>([]);
  const [actors, setActors] = useState<ActorRow[]>([]);
  const [levels, setLevels] = useState<LevelRow[]>([]);
  const [loading, setLoading] = useState(true);
  // Échecs de lecture : les droits (tableau) et les listes de choix (barre d'octroi) se disent
  // séparément et se relancent, au lieu de laisser un tableau ou des listes vides.
  const [loadFailed, setLoadFailed] = useState(false);
  const [lookupsFailed, setLookupsFailed] = useState(false);

  const [actorIds, setActorIds] = useState<number[]>([]);
  const [typeIds, setTypeIds] = useState<number[]>([]);
  const [levelId, setLevelId] = useState<number | null>(null);
  const [startDate, setStartDate] = useState<Dayjs | null>(null);
  const [endDate, setEndDate] = useState<Dayjs | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await typePermissionsApi.list();
      setRows(all.filter((r) => r.scope === scope));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  const loadLookups = useCallback(async () => {
    const results = await Promise.allSettled([
      lookups.documentTypes(),
      actorsLoader(),
      apiJson<LevelRow[]>('/referentials/permission-levels'),
    ]);
    if (results[0].status === 'fulfilled') setTypes(results[0].value);
    if (results[1].status === 'fulfilled') setActors(results[1].value);
    if (results[2].status === 'fulfilled') setLevels(results[2].value);
    setLookupsFailed(results.some((r) => r.status === 'rejected'));
    // `actorsLoader` est stable côté appelant (fonction module-level) : ne pas le mettre en
    // dépendance éviterait une boucle si un appelant en passait une nouvelle à chaque rendu.
  }, []);

  useEffect(() => {
    void load();
    void loadLookups();
  }, [load, loadLookups]);

  const grant = async () => {
    if (actorIds.length === 0 || typeIds.length === 0 || levelId == null) {
      notify.warning(t('Choisissez au moins un bénéficiaire, un type et un niveau.'));
      return;
    }
    setBusy(true);
    try {
      await Promise.all(
        actorIds.flatMap((actorId) =>
          typeIds.map((documentTypeId) =>
            typePermissionsApi.grant({
              documentTypeId,
              permissionLevelId: levelId,
              ...(scope === 'role' ? { roleId: actorId } : { userGroupId: actorId }),
              ...(startDate ? { startDate: startDate.format('YYYY-MM-DD') } : {}),
              ...(endDate ? { endDate: endDate.format('YYYY-MM-DD') } : {}),
            }),
          ),
        ),
      );
      notify.success(t('Droit accordé ({actors} × {types}).', { actors: actorIds.length, types: typeIds.length }));
      setActorIds([]);
      setTypeIds([]);
      setLevelId(null);
      setStartDate(null);
      setEndDate(null);
      await load();
    } catch (e) {
      notify.error(e, t('Octroi impossible.'));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Retrait, d'un droit ou de tous ceux d'un bénéficiaire. Une boucle client, comme l'octroi : le
   * back n'expose que le retrait unitaire, et les volumes en jeu ne le justifient pas.
   */
  const revoke = async (ids: number[]) => {
    try {
      await Promise.all(ids.map((id) => typePermissionsApi.revoke(id)));
      notify.success(tn(ids.length, 'Droit retiré.', '{count} droits retirés.'));
      await load();
    } catch (e) {
      notify.error(e, t('Retrait impossible.'));
    }
  };

  /**
   * Regroupement par bénéficiaire. La clé est `roleId`/`userGroupId`, pas le libellé : rien
   * n'impose l'unicité du nom d'un rôle, et deux homonymes doivent rester deux groupes.
   */
  const groupedByActor: ActorGroup[] = useMemo(() => {
    const groups = new Map<string, ActorGroup>();
    for (const r of rows) {
      const key = `g${r.roleId ?? r.userGroupId ?? r.label}`;
      const group = groups.get(key) ?? { key, actor: r.label, items: [] };
      group.items.push(r);
      groups.set(key, group);
    }
    const byLabel = (a: string, b: string) => a.localeCompare(b, locale);
    const list = [...groups.values()].sort((a, b) => byLabel(a.actor, b.actor));
    list.forEach((g) => g.items.sort((a, b) => byLabel(a.documentTypeLabel, b.documentTypeLabel)));
    return list;
  }, [rows, locale]);

  /** Ligne d'en-tête (accordéon) : le bénéficiaire et le nombre de droits qu'il détient. */
  const outerColumns: TableColumnsType<ActorGroup> = [
    {
      title: actorLabel,
      key: 'actor',
      render: (_, g) => (
        <Space>
          <Text strong>{g.actor}</Text>
          <Text type="secondary">{rightsCountLabel(g.items.length, tn)}</Text>
        </Space>
      ),
    },
    {
      title: '',
      key: 'actions',
      width: 160,
      align: 'end',
      // Épinglée côté fin : le tableau défile horizontalement sur écran étroit, et sans cela il
      // fallait faire défiler toute la ligne pour atteindre l'action.
      fixed: actionsColumnPin(),
      render: (_, g) => (
        <Popconfirm
          title={tn(
            g.items.length,
            'Retirer le droit de ce bénéficiaire ?',
            'Retirer les {count} droits de ce bénéficiaire ?',
          )}
          description={t('Il perdra l’accès aux types de documents concernés.')}
          okText={t('Tout retirer')}
          okButtonProps={{ danger: true }}
          cancelText={t('Annuler')}
          onConfirm={() => void revoke(g.items.map((i) => i.documentTypePermissionId))}
        >
          <Button danger icon={<icons.delete size={14} />}>
            {t('Tout retirer')}
          </Button>
        </Popconfirm>
      ),
    },
  ];

  /** Contenu déplié : le détail des droits de ce bénéficiaire, retrait individuel possible. */
  const innerColumns: TableColumnsType<TypePermissionRow> = [
    { title: t('Type de document'), key: 'type', render: (_, r) => r.documentTypeLabel },
    {
      title: t('Niveau'),
      key: 'level',
      width: 190,
      // Le niveau est une donnée de classement, pas un état : texte simple, sans étiquette pleine.
      render: (_, r) => r.permissionLevelName,
    },
    {
      title: t('Période'),
      key: 'period',
      width: 210,
      render: (_, r) =>
        r.startDate || r.endDate ? (
          <span style={{ whiteSpace: 'nowrap' }}>
            {fmt(r.startDate)} → {fmt(r.endDate)}
          </span>
        ) : (
          <Text type="secondary">{t('Sans limite')}</Text>
        ),
    },
    {
      title: '',
      key: 'actions',
      width: 56,
      align: 'center',
      render: (_, r) => (
        <Popconfirm
          title={t('Retirer ce droit ?')}
          description={t('Le bénéficiaire perdra l’accès à ce type de document.')}
          okText={t('Retirer')}
          okButtonProps={{ danger: true }}
          cancelText={t('Annuler')}
          onConfirm={() => void revoke([r.documentTypePermissionId])}
        >
          <Button
            type="text"
            danger
            aria-label={t('Retirer ce droit')}
            // Cible portée par la boîte du bouton, pas par la taille de l'icône.
            style={{ height: 40, minWidth: 40 }}
            icon={<icons.delete size={16} />}
          />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={title} />
      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {/* Les libellés alignent leurs contrôles par le BAS (`align="end"`) : le bouton, qui
              n'en porte pas, reste sur la même ligne de base que les champs. */}
          <Space wrap align="end" size={[space.lg, space.md]} style={{ width: '100%' }}>
            <GrantField htmlFor="grant-actors" label={scope === 'role' ? t('Rôles') : t('Utilisateurs')}>
              <Select
                id="grant-actors"
                mode="multiple"
                style={{ width: GRANT_MULTI_WIDTH }}
                value={actorIds}
                onChange={(v) => setActorIds(v as number[])}
                options={actors.map((a) => ({ value: a.value, label: a.label }))}
                showSearch
                filterOption={filterByLabel}
                placeholder={actorPlaceholder}
                maxTagCount="responsive"
              />
            </GrantField>
            <GrantField htmlFor="grant-types" label={t('Types de document')}>
              <Select
                id="grant-types"
                mode="multiple"
                style={{ width: GRANT_MULTI_WIDTH }}
                value={typeIds}
                onChange={(v) => setTypeIds(v as number[])}
                options={types.map((t) => ({ value: t.documentTypeId, label: t.label }))}
                showSearch
                filterOption={filterByLabel}
                placeholder={t('Types de document…')}
                maxTagCount="responsive"
              />
            </GrantField>
            <GrantField htmlFor="grant-level" label={t('Niveau de permission')}>
              <Select
                id="grant-level"
                style={{ minWidth: 200 }}
                value={levelId ?? undefined}
                onChange={(v) => setLevelId((v as number) ?? null)}
                options={levels.map((l) => ({ value: l.permissionLevelId, label: l.name }))}
                allowClear
                placeholder={t('Niveau…')}
              />
            </GrantField>
            <GrantField htmlFor="grant-start" label={t('Début')} hint={t('(facultatif)')}>
              <DatePicker
                id="grant-start"
                value={startDate}
                onChange={setStartDate}
                format="DD/MM/YYYY"
                placeholder={t('JJ/MM/AAAA')}
              />
            </GrantField>
            <GrantField htmlFor="grant-end" label={t('Fin')} hint={t('(facultatif)')}>
              <DatePicker
                id="grant-end"
                value={endDate}
                onChange={setEndDate}
                format="DD/MM/YYYY"
                placeholder={t('JJ/MM/AAAA')}
              />
            </GrantField>
            <Button
              type="primary"
              icon={<icons.add size={16} />}
              loading={busy}
              onClick={() => void grant()}
            >
              {t('Accorder')}
            </Button>
          </Space>

          {/* Un échec de lecture ne s'annonce jamais « Aucun droit » : il se dit et se relance. */}
          {lookupsFailed && (
            <LoadFailure
              compact
              title={t('Les listes de choix n’ont pas pu être chargées')}
              onRetry={loadLookups}
            />
          )}

          {loading && rows.length === 0 && !loadFailed ? (
            <TableSkeleton rows={6} columns={2} />
          ) : loadFailed && rows.length === 0 ? (
            <LoadFailure onRetry={load} />
          ) : rows.length === 0 ? (
            <EmptyState compact icon={icon} title={t('Aucun droit')} />
          ) : (
            // La table est enfant direct de son élément d'espace : `.da-flush-card` la porte alors
            // bord à bord. `scroll.x` suffit à contenir la largeur cumulée des colonnes.
            <>
              {loadFailed && <LoadFailure variant="inline" onRetry={load} />}
              {/* Un bénéficiaire = une ligne d'en-tête repliée par défaut ; on déplie ceux qu'on
                  veut inspecter, plutôt que d'imposer tous les droits d'un coup. */}
              <Table<ActorGroup>
                rowKey="key"
                dataSource={groupedByActor}
                columns={outerColumns}
                size="middle"
                scroll={{ x: 'max-content' }}
                onRow={() => ({ style: { background: groupBg } })}
                pagination={{
                  pageSize: 20,
                  showSizeChanger: true,
                  // La pagination porte sur les lignes d'EN-TÊTE, donc sur les bénéficiaires et non
                  // sur les droits — le total le dit, sinon « 3 droits » pour trente lignes
                  // dépliées serait faux.
                  showTotal: (total) => actorTotalLabel(total, scope, rows.length, t, tn),
                }}
                expandable={{
                  expandedRowRender: (g) => (
                    <Table<TypePermissionRow>
                      rowKey="documentTypePermissionId"
                      dataSource={g.items}
                      columns={innerColumns}
                      size="small"
                      pagination={false}
                      showHeader
                    />
                  ),
                }}
              />
            </>
          )}
        </Space>
      </Card>
    </div>
  );
}
