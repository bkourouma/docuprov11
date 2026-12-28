'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Input, Popconfirm, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import { NewItemField, NewItemForm, RefLayout } from '../RefLayout';
import { EditableText } from '../editable';
import type { Crumb } from '../PageHeader';
import { LoadFailure } from '../LoadFailure';
import { useNotify } from '../feedback';
import { ApiError } from '../../lib/api';
import { icons, type IconName } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import { actionsColumnPin } from '../table-pin';

export interface RefApi<T> {
  list: () => Promise<T[]>;
  create: (body: Record<string, unknown>) => Promise<T>;
  update: (id: number, body: Record<string, unknown>) => Promise<T>;
  remove: (id: number) => Promise<unknown>;
}

/**
 * Page de référentiel courrier « libellé seul » (natures, types de départ, types d'entité externe,
 * confidentialités). Reprend le patron V6 : RefLayout + édition inline + désactivation
 * (is_active=false ; aucune suppression physique). `canEdit=false` pour les référentiels sans PATCH.
 *
 * Table de CONSULTATION (`size="middle"`, volumes faibles) ; formulaire de création en
 * la densité standard (champs 36 px), avec un vrai libellé associé au champ.
 */
export function MailRefPage<T extends { label: string }>({
  icon,
  title,
  formTitle,
  placeholder,
  confirmLabel,
  api,
  idOf,
  canEdit = true,
  breadcrumb,
}: {
  icon: IconName;
  title: string;
  formTitle: string;
  placeholder: string;
  /** Ex. « cette nature » — utilisé dans la confirmation de désactivation. */
  confirmLabel: string;
  api: RefApi<T>;
  idOf: (row: T) => number;
  canEdit?: boolean;
  /** Fil d'Ariane de l'en-tête : pour un écran hors menu, seul repère de localisation. */
  breadcrumb?: Crumb[];
}) {
  const notify = useNotify();
  const { t, tn } = useT();
  const [rows, setRows] = useState<T[]>([]);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [highlightId, setHighlightId] = useState<number | null>(null);

  // Échec du chargement : le référentiel ne doit pas s'annoncer vide (cf. RefLayout).
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : RefLayout le dit comme tel, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api.list());
      setLoadFailed(false);
      setForbidden(false);
    } catch (e) {
      // Pas de message flottant : l'échec est dit dans la carte (RefLayout) ou par le bandeau.
      setLoadFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (close: () => void) => {
    setBusy(true);
    try {
      const created = await api.create({ label: label.trim() });
      setLabel('');
      await load();
      // Repère visuel après création (motif /admin/users) : la ligne neuve clignote le temps
      // de l'animation `da-row-flash`, sinon elle se perd dans une liste triée par le serveur.
      const createdId = created ? idOf(created) : null;
      if (typeof createdId === 'number' && Number.isFinite(createdId)) {
        setHighlightId(createdId);
        setTimeout(() => setHighlightId(null), 1400);
      }
      notify.success(t('Élément créé'));
      close();
    } catch (e) {
      notify.error(e, t('Création impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const save = async (id: number, next: string) => {
    try {
      await api.update(id, { label: next });
      await load();
      notify.success(t('Modifié'));
    } catch (e) {
      notify.error(e, t('Modification impossible.'));
      await load();
    }
  };

  const remove = async (id: number) => {
    try {
      await api.remove(id);
      await load();
      notify.success(t('Élément désactivé'));
    } catch (e) {
      notify.error(e, t('Désactivation impossible.'));
    }
  };

  const columns: TableColumnsType<T> = [
    {
      title: t('Libellé'),
      dataIndex: 'label',
      key: 'label',
      render: (_, r) =>
        canEdit ? (
          <EditableText value={r.label} required onSave={(v) => save(idOf(r), v)} />
        ) : (
          r.label
        ),
    },
    {
      title: '',
      key: 'actions',
      width: 56,
      align: 'center',
      // Épinglée côté fin : le tableau défile horizontalement sur écran étroit, et sans cela il
      // fallait faire défiler toute la ligne pour atteindre l'action.
      fixed: actionsColumnPin(),
      // La cible tactile (44 px depuis le chantier mobile-first) porterait la ligne bien plus
      // haut avec le padding de la densité consultation : la cellule d'action rend son padding
      // vertical au bouton.
      onCell: () => ({ style: { paddingBlock: 0, verticalAlign: 'middle' } }),
      render: (_, r) => (
        <Popconfirm
          title={t('Désactiver {label} ?', { label: confirmLabel })}
          description={t("L'élément ne sera plus proposé ; les courriers existants le conservent.")}
          okText={t('Désactiver')}
          cancelText={t('Annuler')}
          okButtonProps={{ danger: true }}
          onConfirm={() => void remove(idOf(r))}
        >
          <Button
            type="text"
            danger
            size="small"
            aria-label={t('Désactiver {label}', { label: confirmLabel })}
            // Cible portée par la boîte du bouton, pas par la taille de l'icône.
            style={{ height: 40, minWidth: 40 }}
            icon={<icons.delete size={16} />}
          />
        </Popconfirm>
      ),
    },
  ];

  return (
    <RefLayout
      loadFailed={loadFailed && rows.length === 0}
      accessDenied={forbidden}
      onRetry={load}
      loading={loading && rows.length === 0}
      breadcrumb={breadcrumb}
      icon={icon}
      title={title}
      tableTitle={title}
      formTitle={formTitle}
      table={
        // Liste vide : l'état vide de RefLayout (« Ce référentiel est vide » + « Nouvel
        // élément » sous 992 px). Premier chargement et échec : RefLayout (`loading`, `loadFailed`).
        <>
          {/* Relecture manquée alors que des lignes sont déjà affichées : elles peuvent être périmées. */}
          {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
          <Table<T>
            rowKey={(r) => idOf(r)}
            dataSource={rows}
            columns={columns}
            loading={loading}
            size="middle"
            scroll={{ x: 'max-content' }}
            rowClassName={(r) => (idOf(r) === highlightId ? 'da-row-flash' : '')}
            pagination={{
              pageSize: 20,
              showSizeChanger: true,
              pageSizeOptions: ['10', '20', '50', '100'],
              showTotal: (total) => tn(total, '{count} élément', '{count} éléments'),
            }}
          />
        </>
      }
      renderForm={(close) => (
        <NewItemForm>
          <NewItemField label={t('Libellé')} required>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onPressEnter={() => label.trim() && void create(close)}
              placeholder={placeholder}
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
