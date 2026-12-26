'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Checkbox, Input, Modal, Space, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { AccessDenied } from '../../../components/AccessDenied';
import { EmptyState } from '../../../components/EmptyState';
import { FormField } from '../../../components/FieldLabel';
import { LoadFailure } from '../../../components/LoadFailure';
import { PageHeader } from '../../../components/PageHeader';
import { StateMark } from '../../../components/StateMark';
import { TableSkeleton } from '../../../components/skeletons';
import { useConfirm, useNotify } from '../../../components/feedback';
import { ERROR_MESSAGE_DURATION_S } from '../../../components/notify-config';
import { useT } from '../../../i18n/LocaleProvider';
import {
  MAX_ACTIVE_SCAN_AGENT_KEYS,
  isForbidden,
  tenantAdminApi,
  tenantAdminErrorMessage,
  type ScanAgentKeyItem,
  type ScanAgentKeyList,
} from '../../../lib/tenant-admin-api';
import {
  CLOSED_REVEAL,
  KEY_NAME_MAX,
  acknowledgeReveal,
  activeKeyCount,
  canCloseReveal,
  closeReveal,
  createInFlightGuard,
  isKeyLimitReached,
  keyRowActions,
  keyStatus,
  loadAfterFailure,
  revealIssued,
  validateKeyName,
  type KeyOrigin,
  type RevealState,
} from './scan-keys-logic';

type Load = 'loading' | 'ready' | 'failed' | 'forbidden';

export default function ScanAgentKeysPage() {
  const { t, tn, format } = useT();
  const notify = useNotify();
  const { message } = App.useApp();
  const { confirm } = useConfirm();
  const [list, setList] = useState<ScanAgentKeyList | null>(null);
  const [load, setLoad] = useState<Load>('loading');
  const [issueOpen, setIssueOpen] = useState(false);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [issuing, setIssuing] = useState(false);
  const [stale, setStale] = useState(false);
  const issueGuard = useRef(createInFlightGuard());
  // Seul endroit où la clé en clair est tenue ; remis à l'état fermé (sans clé) à la fermeture.
  const [reveal, setReveal] = useState<RevealState>(CLOSED_REVEAL);
  const [copyFailed, setCopyFailed] = useState(false);

  const read = useCallback(async () => {
    try {
      setList(await tenantAdminApi.listScanKeys());
      setLoad('ready');
      setStale(false);
    } catch (e) {
      setLoad((current) => loadAfterFailure(current, isForbidden(e)));
      setStale(true);
    }
  }, []);

  useEffect(() => {
    void read();
  }, [read]);

  const items = list?.items ?? [];
  const activeCount = activeKeyCount(items);
  const limitReached = isKeyLimitReached(items);

  const showIssued = (issued: Parameters<typeof revealIssued>[0], origin: KeyOrigin) => {
    setCopyFailed(false);
    setReveal(revealIssued(issued, origin));
  };

  const issue = async () => {
    const problem = validateKeyName(name, t);
    if (problem) {
      setNameError(problem);
      return;
    }
    await issueGuard.current(async () => {
      setIssuing(true);
      try {
        const issued = await tenantAdminApi.issueScanKey(name.trim());
        setIssueOpen(false);
        setName('');
        showIssued(issued, 'issued');
        void read();
      } catch (e) {
        void message.error({
          content: tenantAdminErrorMessage(e, t, t('Émission impossible.')),
          duration: ERROR_MESSAGE_DURATION_S,
        });
        // Plafond atteint ailleurs entre-temps : la liste affichée est périmée.
        void read();
      } finally {
        setIssuing(false);
      }
    });
  };

  const renew = (item: ScanAgentKeyItem) =>
    confirm({
      title: t('Renouveler la clé « {name} » ?', { name: item.name }),
      content: t(
        'Une nouvelle clé est émise et l’ancienne cesse de fonctionner immédiatement : mettez à jour les agents de numérisation qui l’utilisent.',
      ),
      okText: t('Renouveler'),
      onOk: async () => {
        const issued = await tenantAdminApi.renewScanKey(item.id).catch((e: unknown) => {
          void read();
          throw e;
        });
        showIssued(issued, 'renewed');
        void read();
      },
    });

  const revoke = (item: ScanAgentKeyItem) =>
    confirm({
      title: t('Révoquer la clé « {name} » ?', { name: item.name }),
      content: t('Les agents de numérisation qui utilisent cette clé ne pourront plus se connecter. Cette action est définitive.'),
      okText: t('Révoquer'),
      danger: true,
      onOk: async () => {
        await tenantAdminApi.revokeScanKey(item.id).catch((e: unknown) => {
          void read();
          throw e;
        });
        notify.success(t('Clé révoquée'));
        void read();
      },
    });

  const copyKey = async () => {
    if (reveal.phase !== 'shown') return;
    try {
      await navigator.clipboard.writeText(reveal.key);
      setCopyFailed(false);
      notify.success(t('Clé copiée'));
    } catch {
      setCopyFailed(true);
    }
  };

  const closeRevealModal = () => {
    setCopyFailed(false);
    setReveal((s) => closeReveal(s));
  };

  const columns: TableColumnsType<ScanAgentKeyItem> = [
      { title: t('Libellé'), dataIndex: 'name', key: 'name' },
      {
        title: t('Préfixe'),
        dataIndex: 'keyPrefix',
        key: 'keyPrefix',
        render: (v: string) => (
          <Typography.Text code dir="ltr">
            {v}…
          </Typography.Text>
        ),
      },
      { title: t('Créée le'), dataIndex: 'createdAt', key: 'createdAt', render: (v: string) => format.dateTime(v) },
      {
        title: t('Dernière utilisation'),
        dataIndex: 'lastUsedAt',
        key: 'lastUsedAt',
        render: (v: string | null) => (v ? format.dateTime(v) : t('Jamais')),
      },
      {
        title: t('État'),
        key: 'status',
        render: (_: unknown, row) =>
          keyStatus(row) === 'active' ? (
            <StateMark tone="success">{t('Active')}</StateMark>
          ) : (
            <StateMark tone="neutral">{t('Révoquée')}</StateMark>
          ),
      },
      {
        title: t('Actions'),
        key: 'actions',
        align: 'end',
        render: (_: unknown, row) => {
          const actions = keyRowActions(row);
          return (
            <Space size={4}>
              {actions.renew && (
                <Button size="small" onClick={() => renew(row)}>
                  {t('Renouveler')}
                </Button>
              )}
              {actions.revoke && (
                <Button size="small" danger onClick={() => revoke(row)}>
                  {t('Révoquer')}
                </Button>
              )}
            </Space>
          );
        },
      },
  ];

  const issueButton = (
    <Button
      type="primary"
      disabled={load !== 'ready' || limitReached}
      onClick={() => {
        setName('');
        setNameError(undefined);
        setIssueOpen(true);
      }}
    >
      {t('Émettre une clé')}
    </Button>
  );

  const header = (
    <PageHeader
      title={t('Clés d’agent de numérisation')}
      breadcrumb={[{ label: t('Administration') }, { label: t('Clés d’agent de numérisation') }]}
      actions={issueButton}
    />
  );

  if (load === 'loading') {
    return (
      <div>
        {header}
        <TableSkeleton />
      </div>
    );
  }
  if (load === 'forbidden') {
    return (
      <div>
        {header}
        <AccessDenied title={t('Réservé aux administrateurs de l’organisation.')} />
      </div>
    );
  }
  if (load === 'failed' || !list) {
    return (
      <div>
        {header}
        <LoadFailure title={t('Le chargement des clés a échoué')} onRetry={read} />
      </div>
    );
  }

  return (
    <div>
      {header}
      <Space direction="vertical" size={16} style={{ display: 'flex' }}>
        {stale && <LoadFailure variant="inline" onRetry={read} />}
        {list.legacyKey.active && (
          <Alert
            type="info"
            showIcon
            message={t('L’ancienne clé unique d’installation est encore utilisée par vos agents.')}
            description={t(
              'Dès que vous émettez votre première clé, l’ancienne clé cesse de fonctionner. Préparez la mise à jour des agents de numérisation.',
            )}
          />
        )}
        {limitReached && (
          <Alert
            type="warning"
            showIcon
            message={t('Le nombre maximal de {max} clés actives est atteint. Révoquez une clé avant d’en émettre une autre.', {
              max: MAX_ACTIVE_SCAN_AGENT_KEYS,
            })}
          />
        )}
        <Typography.Text type="secondary">
          {tn(activeCount, '1 clé active sur {max}', '{count} clés actives sur {max}', { max: MAX_ACTIVE_SCAN_AGENT_KEYS })}
        </Typography.Text>

        {items.length === 0 ? (
          <EmptyState
            icon="scan"
            title={t('Aucune clé d’agent de numérisation')}
            action={issueButton}
          />
        ) : (
          <Table<ScanAgentKeyItem>
            rowKey="id"
            columns={columns}
            dataSource={items}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        )}
      </Space>

      <Modal
        open={issueOpen}
        title={t('Émettre une clé')}
        okText={t('Émettre')}
        cancelText={t('Annuler')}
        confirmLoading={issuing}
        cancelButtonProps={{ disabled: issuing }}
        onOk={() => void issue()}
        onCancel={() => {
          if (!issuing) setIssueOpen(false);
        }}
        destroyOnHidden
      >
        <FormField
          label={t('Libellé de la clé')}
          required
          help={t('Par exemple le nom du poste ou du site où l’agent est installé.')}
          error={nameError}
        >
          <Input
            value={name}
            maxLength={KEY_NAME_MAX}
            onChange={(e) => {
              setName(e.target.value);
              setNameError(undefined);
            }}
            onPressEnter={() => void issue()}
            autoFocus
          />
        </FormField>
      </Modal>

      <Modal
        open={reveal.phase === 'shown'}
        title={reveal.phase === 'shown' && reveal.origin === 'renewed' ? t('Clé renouvelée') : t('Clé émise')}
        closable={canCloseReveal(reveal)}
        maskClosable={false}
        keyboard={canCloseReveal(reveal)}
        onCancel={closeRevealModal}
        destroyOnHidden
        footer={
          <Button type="primary" disabled={!canCloseReveal(reveal)} onClick={closeRevealModal}>
            {t('Fermer')}
          </Button>
        }
      >
        {reveal.phase === 'shown' && (
          <Space direction="vertical" size={16} style={{ display: 'flex' }}>
            <Alert
              type="warning"
              showIcon
              message={t('Cette clé ne sera plus jamais affichée. Copiez-la maintenant et conservez-la en lieu sûr.')}
            />
            {reveal.origin === 'renewed' && (
              <Alert
                type="info"
                showIcon
                message={t('L’ancienne clé « {name} » a cessé de fonctionner. Mettez à jour les agents qui l’utilisaient.', {
                  name: reveal.name,
                })}
              />
            )}
            {reveal.replacesLegacyKey && (
              <Alert
                type="info"
                showIcon
                message={t(
                  'Cette première clé remplace la clé d’installation : celle-ci cesse de valoir. Mettez à jour les agents de numérisation.',
                )}
              />
            )}
            <div>
              <Typography.Text strong>{reveal.name}</Typography.Text>
              <Input.TextArea
                aria-label={t('Clé en clair')}
                value={reveal.key}
                readOnly
                autoSize
                dir="ltr"
                style={{ marginTop: 8, fontFamily: 'var(--font-geist-mono), ui-monospace, monospace' }}
                onFocus={(e) => e.target.select()}
              />
            </div>
            <Button onClick={() => void copyKey()}>{t('Copier la clé')}</Button>
            {copyFailed && (
              <Alert type="error" showIcon message={t('La copie automatique a échoué. Sélectionnez la clé et copiez-la à la main.')} />
            )}
            <Checkbox checked={reveal.acknowledged} onChange={(e) => setReveal((s) => acknowledgeReveal(s, e.target.checked))}>
              {t('J’ai copié la clé')}
            </Checkbox>
          </Space>
        )}
      </Modal>
    </div>
  );
}
