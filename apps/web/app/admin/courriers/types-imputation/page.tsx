'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { App, Button, Input, Popconfirm, Switch, Table, Tooltip } from 'antd';
import type { TableColumnsType } from 'antd';
import { NewItemField, NewItemForm, RefLayout } from '../../../components/RefLayout';
import { EditableText } from '../../../components/editable';
import { LoadFailure } from '../../../components/LoadFailure';
import { useNotify } from '../../../components/feedback';
import { icons } from '../../../theme/icons';
import { fontSize, space } from '../../../theme/tokens';
import { inputationTypesApi, type MailInputationTypeRow } from '../../../lib/courriers';
import { ApiError } from '../../../lib/api';
import { isSystemType, systemTypeErrorMessage } from './system-types';
import { useT } from '../../../i18n/LocaleProvider';

export default function MailInputationTypesPage() {
  const notify = useNotify();
  const { message } = App.useApp();
  const { t, tn } = useT();
  const suiviFieldId = useId();
  const [rows, setRows] = useState<MailInputationTypeRow[]>([]);
  const [label, setLabel] = useState('');
  const [suivi, setSuivi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  /** Ligne dont le PATCH « Suivi » est en vol : le Switch bascule sans retour visuel sinon. */
  const [savingId, setSavingId] = useState<number | null>(null);

  // Échec du chargement : le référentiel ne doit pas s'annoncer vide (cf. RefLayout).
  const [loadFailed, setLoadFailed] = useState(false);
  // Refus d'accès (403) : dit comme tel par RefLayout, sans « Réessayer ».
  const [forbidden, setForbidden] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await inputationTypesApi.list());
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
      const created = await inputationTypesApi.create({ label: label.trim(), suivi });
      setLabel('');
      setSuivi(false);
      await load();
      const createdId = created?.mailInputationTypeId;
      if (typeof createdId === 'number') {
        setHighlightId(createdId);
        setTimeout(() => setHighlightId(null), 1400);
      }
      notify.success(t("Type d'imputation créé"));
      close();
    } catch (e) {
      notify.error(e, t('Création impossible.'));
    } finally {
      setBusy(false);
    }
  };

  /** Refus d'un type système : phrase traduite ; toute autre erreur suit le chemin commun. */
  const showFailure = (e: unknown, fallback: string) => {
    const text = systemTypeErrorMessage(e, t);
    if (text) void message.error(text);
    else notify.error(e, fallback);
  };

  const patch = async (id: number, body: Record<string, unknown>) => {
    try {
      await inputationTypesApi.update(id, body);
      await load();
      notify.success(t('Modifié'));
    } catch (e) {
      showFailure(e, t('Modification impossible.'));
      await load();
    }
  };

  const toggleSuivi = async (id: number, next: boolean) => {
    setSavingId(id);
    try {
      await patch(id, { suivi: next });
    } finally {
      setSavingId(null);
    }
  };

  const remove = async (id: number) => {
    try {
      await inputationTypesApi.remove(id);
      await load();
      notify.success(t('Type désactivé'));
    } catch (e) {
      showFailure(e, t('Désactivation impossible.'));
    }
  };

  const columns: TableColumnsType<MailInputationTypeRow> = [
    {
      title: t('Libellé'),
      dataIndex: 'label',
      key: 'label',
      render: (_, r) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {isSystemType(r) ? (
            // Un type système ne se renomme pas : le libellé reste en lecture seule.
            <span>{r.label}</span>
          ) : (
            <EditableText
              value={r.label}
              required
              onSave={(v) => patch(r.mailInputationTypeId, { label: v })}
            />
          )}
          {isSystemType(r) && (
            <Tooltip
              title={t(
                'Type référencé par le workflow (validation DG/Direction, pour suivi, en copie). Il ne peut être ni renommé ni désactivé.',
              )}
            >
              {/* Simple texte à l'encre secondaire : « système » n'est pas un état, pas
                  d'aplat. */}
              <span
                style={{
                  color: 'var(--ant-color-text-secondary)',
                  fontSize: fontSize.sm,
                  fontWeight: 600,
                }}
              >
                {t('système')}
              </span>
            </Tooltip>
          )}
        </span>
      ),
    },
    {
      title: t('Suivi'),
      dataIndex: 'suivi',
      key: 'suivi',
      width: 150,
      render: (_, r) => (
        <Tooltip title={t("Si actif, l'imputation est traitée automatiquement à la lecture du courrier.")}>
          <Switch
            checked={r.suivi}
            loading={savingId === r.mailInputationTypeId}
            aria-label={t('Traitement automatique à la lecture pour « {label} »', { label: r.label })}
            onChange={(v) => void toggleSuivi(r.mailInputationTypeId, v)}
          />
        </Tooltip>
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
      render: (_, r) =>
        isSystemType(r) ? (
          <Tooltip title={t('Un type système ne peut pas être désactivé.')}>
            <span>
              <Button
                type="text"
                size="small"
                disabled
                aria-label={t('Désactiver le type {label}', { label: r.label })}
                style={{ height: 40, minWidth: 40 }}
                icon={<icons.delete size={16} />}
              />
            </span>
          </Tooltip>
        ) : (
          <Popconfirm
            title={t("Désactiver ce type d'imputation ?")}
            description={t(
              "Il ne sera plus proposé à l'imputation ; les courriers déjà imputés le conservent.",
            )}
            okText={t('Désactiver')}
            cancelText={t('Annuler')}
            okButtonProps={{ danger: true }}
            onConfirm={() => void remove(r.mailInputationTypeId)}
          >
            <Button
              type="text"
              danger
              size="small"
              aria-label={t('Désactiver le type {label}', { label: r.label })}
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
      icon="documentType"
      title={t("Types d'imputation")}
      tableTitle={t("Types d'imputation")}
      formTitle={t("Nouveau type d'imputation")}
      table={
        // Liste vide, premier chargement et échec : états de RefLayout.
        <>
          {/* Relecture manquée alors que des lignes sont déjà affichées : elles peuvent être périmées. */}
          {/* Directement dans la carte : `.da-ref-card` lui rend sa gouttière. */}
          {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
          <Table<MailInputationTypeRow>
            rowKey="mailInputationTypeId"
            dataSource={rows}
            columns={columns}
            loading={loading}
            size="middle"
            scroll={{ x: 'max-content' }}
            rowClassName={(r) => (r.mailInputationTypeId === highlightId ? 'da-row-flash' : '')}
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
              placeholder={t('Ex. Pour attribution')}
            />
          </NewItemField>
          <div style={{ display: 'flex', alignItems: 'center', gap: space.sm }}>
            {/* Le libellé était un simple texte à côté de l'interrupteur : ni annoncé au
                lecteur d'écran, ni cliquable. Le Switch rend un <button>, étiquetable. */}
            <Switch id={suiviFieldId} checked={suivi} onChange={setSuivi} />
            <label
              htmlFor={suiviFieldId}
              style={{ fontSize: fontSize.base, color: 'var(--ant-color-text)', cursor: 'pointer' }}
            >
              {t('Traitement automatique à la lecture')}
            </label>
          </div>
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
