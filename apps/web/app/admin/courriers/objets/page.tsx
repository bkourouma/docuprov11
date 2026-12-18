'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Input, InputNumber, Popconfirm, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import { NewItemField, NewItemForm, RefLayout } from '../../../components/RefLayout';
import { EditableText } from '../../../components/editable';
import { LoadFailure } from '../../../components/LoadFailure';
import { useNotify } from '../../../components/feedback';
import { icons } from '../../../theme/icons';
import { colors, radii } from '../../../theme/tokens';
import { mailObjetsApi, type MailObjetRow } from '../../../lib/courriers';
import { ApiError } from '../../../lib/api';
import { useT } from '../../../i18n/LocaleProvider';

/**
 * Cellule de durée (jours) : enregistre au blur si la valeur a changé.
 *
 * L'écran mêle deux gestes d'édition en place — clic-pour-éditer sur le libellé, champ
 * toujours ouvert ici. À défaut de les fondre en un seul (le crayon partagé n'expose pas
 * de variante numérique), la sauvegarde silencieuse au blur reçoit le MÊME flash de
 * confirmation que le libellé : le geste reste distinct, le retour visuel est commun.
 */
function DurationCell({
  value,
  label,
  onSave,
}: {
  value: number;
  label: string;
  /** Rend `true` si l'enregistrement a abouti. */
  onSave: (v: number) => Promise<boolean>;
}) {
  const [v, setV] = useState(value);
  const [flash, setFlash] = useState(false);
  useEffect(() => setV(value), [value]);

  const commit = async () => {
    if (v === value) return;
    const saved = await onSave(v);
    if (!saved) {
      // Échec dit par `onSave` : la valeur affichée redevient celle qui est enregistrée.
      setV(value);
      return;
    }
    setFlash(true);
    setTimeout(() => setFlash(false), 1200);
  };

  return (
    <span
      style={
        flash
          ? {
              display: 'inline-block',
              borderRadius: radii.xs,
              transition: 'background 1.2s',
              background: `var(--ant-color-primary-bg, ${colors.primarySoft})`,
            }
          : undefined
      }
    >
      <InputNumber
        size="small"
        min={0}
        value={v}
        aria-label={label}
        style={{ width: 90 }}
        onChange={(n) => setV(Number(n ?? 0))}
        onBlur={() => void commit()}
        onPressEnter={() => void commit()}
      />
    </span>
  );
}

export default function MailObjetsPage() {
  const notify = useNotify();
  const { t, tn } = useT();
  const [rows, setRows] = useState<MailObjetRow[]>([]);
  const [label, setLabel] = useState('');
  const [ext, setExt] = useState<number>(0);
  const [int, setInt] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [highlightId, setHighlightId] = useState<number | null>(null);

  // Échec du chargement : le référentiel ne doit pas s'annoncer vide (cf. RefLayout).
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel par RefLayout, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await mailObjetsApi.list());
      setLoadFailed(false);
      setForbidden(false);
    } catch (e) {
      setLoadFailed(true);
      setForbidden(e instanceof ApiError && e.status === 403);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const create = async (close: () => void) => {
    setBusy(true);
    try {
      const created = await mailObjetsApi.create({
        label: label.trim(),
        dureeSuiviExterne: ext,
        dureeSuiviInterne: int,
      });
      setLabel('');
      setExt(0);
      setInt(0);
      await load();
      const createdId = created?.mailObjetId;
      if (typeof createdId === 'number') {
        setHighlightId(createdId);
        setTimeout(() => setHighlightId(null), 1400);
      }
      notify.success(t('Objet créé'));
      close();
    } catch (e) {
      notify.error(e, t('Création impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const patch = async (id: number, body: Record<string, unknown>): Promise<boolean> => {
    try {
      await mailObjetsApi.update(id, body);
      await load();
      notify.success(t('Modifié'));
      return true;
    } catch (e) {
      notify.error(e, t('Modification impossible.'));
      await load();
      return false;
    }
  };

  const remove = async (id: number) => {
    try {
      await mailObjetsApi.remove(id);
      await load();
      notify.success(t('Objet désactivé'));
    } catch (e) {
      notify.error(e, t('Désactivation impossible.'));
    }
  };

  const columns: TableColumnsType<MailObjetRow> = [
    {
      title: t('Libellé'),
      dataIndex: 'label',
      key: 'label',
      render: (_, r) => (
        <EditableText
          value={r.label}
          required
          onSave={async (v) => {
            await patch(r.mailObjetId, { label: v });
          }}
        />
      ),
    },
    {
      title: t('Suivi externe (j)'),
      dataIndex: 'dureeSuiviExterne',
      key: 'dureeSuiviExterne',
      width: 150,
      render: (_, r) => (
        <DurationCell
          value={r.dureeSuiviExterne}
          label={t('Durée de suivi externe en jours pour « {label} »', { label: r.label })}
          onSave={(v) => patch(r.mailObjetId, { dureeSuiviExterne: v })}
        />
      ),
    },
    {
      title: t('Suivi interne (j)'),
      dataIndex: 'dureeSuiviInterne',
      key: 'dureeSuiviInterne',
      width: 150,
      render: (_, r) => (
        <DurationCell
          value={r.dureeSuiviInterne}
          label={t('Durée de suivi interne en jours pour « {label} »', { label: r.label })}
          onSave={(v) => patch(r.mailObjetId, { dureeSuiviInterne: v })}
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
        <Popconfirm
          title={t('Désactiver cet objet ?')}
          description={t(
            "Il ne sera plus proposé à l'enregistrement ; les courriers existants le conservent, avec leur date de suivi déjà calculée.",
          )}
          okText={t('Désactiver')}
          cancelText={t('Annuler')}
          okButtonProps={{ danger: true }}
          onConfirm={() => void remove(r.mailObjetId)}
        >
          <Button
            type="text"
            danger
            size="small"
            aria-label={t("Désactiver l'objet {label}", { label: r.label })}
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
      breadcrumb={[{ label: t('Paramétrage Courrier') }, { label: t('Objets de courrier') }]}
      icon="document"
      title={t('Objets de courrier')}
      tableTitle={t('Objets de courrier')}
      formTitle={t('Nouvel objet')}
      table={
        // Liste vide, premier chargement et échec : états de RefLayout.
        <>
          {/* Relecture manquée alors que des lignes sont déjà affichées : elles peuvent être périmées. */}
          {/* Directement dans la carte : `.da-ref-card` lui rend sa gouttière. */}
          {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
          <Table<MailObjetRow>
            rowKey="mailObjetId"
            dataSource={rows}
            columns={columns}
            loading={loading}
            size="middle"
            scroll={{ x: 'max-content' }}
            rowClassName={(r) => (r.mailObjetId === highlightId ? 'da-row-flash' : '')}
            pagination={{
              pageSize: 20,
              showSizeChanger: true,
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
              placeholder={t('Ex. Demande de subvention')}
            />
          </NewItemField>
          <NewItemField label={t('Durée de suivi externe (jours)')}>
            <InputNumber
              min={0}
              value={ext}
              onChange={(v) => setExt(Number(v ?? 0))}
              style={{ width: '100%' }}
            />
          </NewItemField>
          <NewItemField label={t('Durée de suivi interne (jours)')}>
            <InputNumber
              min={0}
              value={int}
              onChange={(v) => setInt(Number(v ?? 0))}
              style={{ width: '100%' }}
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
