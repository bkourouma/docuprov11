'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Card, Descriptions, Radio, Space, Switch, Typography } from 'antd';
import { AccessDenied } from '../../../components/AccessDenied';
import { FormField } from '../../../components/FieldLabel';
import { LoadFailure } from '../../../components/LoadFailure';
import { PageHeader } from '../../../components/PageHeader';
import { CardsSkeleton } from '../../../components/skeletons';
import { useNotify } from '../../../components/feedback';
import { ERROR_MESSAGE_DURATION_S } from '../../../components/notify-config';
import { useT } from '../../../i18n/LocaleProvider';
import { ApiError } from '../../../lib/api';
import { isForbidden, tenantAdminApi, type AiMode, type TenantAiSettings } from '../../../lib/tenant-admin-api';
import {
  AI_MODES,
  AI_MODE_HELP,
  AI_MODE_LABELS,
  aiFormFrom,
  aiSaveErrorMessage,
  buildAiPayload,
  hasAiChanges,
  thresholdRatio,
  validateAiForm,
  type AiFormValues,
} from './ai-logic';
import { icons, iconDefaults } from '../../../theme/icons';

type Load = 'loading' | 'ready' | 'failed' | 'forbidden';

export default function TenantAiSettingsPage() {
  const { t, tn, format } = useT();
  const notify = useNotify();
  const { message } = App.useApp();
  const [settings, setSettings] = useState<TenantAiSettings | null>(null);
  const [values, setValues] = useState<AiFormValues | null>(null);
  const [load, setLoad] = useState<Load>('loading');
  const [saving, setSaving] = useState(false);
  const [maskingError, setMaskingError] = useState<string | undefined>();
  // Refus du serveur pour le mode demandé (point d'accès ou fournisseur non fixé par l'exploitant).
  const [modeRefused, setModeRefused] = useState<string | null>(null);

  const apply = useCallback((s: TenantAiSettings) => {
    setSettings(s);
    setValues(aiFormFrom(s));
    setMaskingError(undefined);
    setModeRefused(null);
  }, []);

  const read = useCallback(async () => {
    setLoad('loading');
    try {
      apply(await tenantAdminApi.getAiSettings());
      setLoad('ready');
    } catch (e) {
      setLoad(isForbidden(e) ? 'forbidden' : 'failed');
    }
  }, [apply]);

  useEffect(() => {
    void read();
  }, [read]);

  const dirty = settings && values ? hasAiChanges(buildAiPayload(settings, values)) : false;

  const save = async () => {
    if (!settings || !values) return;
    const found = validateAiForm(values, t);
    setMaskingError(found.maskingEnabled);
    if (found.maskingEnabled) return;
    const payload = buildAiPayload(settings, values);
    if (!hasAiChanges(payload)) return;
    setSaving(true);
    try {
      apply(await tenantAdminApi.updateAiSettings(payload));
      notify.success(t('Réglages IA enregistrés'));
    } catch (e) {
      const text = aiSaveErrorMessage(e, payload.mode, t);
      if (e instanceof ApiError && e.status === 400 && (payload.mode === 1 || payload.mode === 2)) {
        setModeRefused(text);
      }
      void message.error({ content: text, duration: ERROR_MESSAGE_DURATION_S });
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <PageHeader
      title={t('Réglages IA')}
      breadcrumb={[{ label: t('Administration') }, { label: t('Réglages IA') }]}
      actions={
        load === 'ready' ? (
          <Button
            type="primary"
            icon={<icons.check size={iconDefaults.size} />}
            loading={saving}
            disabled={!dirty}
            onClick={() => void save()}
          >
            {t('Enregistrer')}
          </Button>
        ) : undefined
      }
    />
  );

  if (load === 'loading') {
    return (
      <div>
        {header}
        <CardsSkeleton count={2} />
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
  if (load === 'failed' || !settings || !values) {
    return (
      <div>
        {header}
        <LoadFailure title={t('Le chargement des réglages IA a échoué')} onRetry={read} />
      </div>
    );
  }

  const threshold = thresholdRatio(settings);

  return (
    <div>
      {header}
      <Space direction="vertical" size={16} style={{ display: 'flex' }}>
        <Alert
          type="info"
          showIcon
          message={t('Le fournisseur, les modèles et le point d’accès de l’IA sont gérés par l’exploitant de la plateforme.')}
        />

        <Card title={t('Usage de l’IA')}>
          <Space direction="vertical" size={16} style={{ display: 'flex' }}>
            <FormField label={t('Mode')} group>
              <Radio.Group
                value={values.mode}
                onChange={(e) => {
                  setValues({ ...values, mode: e.target.value as AiMode });
                  setModeRefused(null);
                  setMaskingError(undefined);
                }}
                style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
              >
                {AI_MODES.map((m) => (
                  <Radio key={m} value={m}>
                    <Typography.Text strong>{t(AI_MODE_LABELS[m])}</Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block' }}>
                      {t(AI_MODE_HELP[m])}
                    </Typography.Text>
                  </Radio>
                ))}
              </Radio.Group>
            </FormField>
            {modeRefused && <Alert type="warning" showIcon role="alert" message={modeRefused} />}

            <FormField
              label={t('Masquage des données sensibles')}
              help={t('Les données sensibles sont masquées avant tout envoi à un modèle.')}
              error={maskingError}
            >
              <Switch
                checked={values.maskingEnabled}
                onChange={(checked) => {
                  setValues({ ...values, maskingEnabled: checked });
                  setMaskingError(undefined);
                }}
              />
            </FormField>
          </Space>
        </Card>

        <Card title={t('Réglages fixés par l’exploitant')}>
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label={t('Seuil d’application automatique')}>
              {threshold === null ? t('Non défini') : format.percent(threshold)}
            </Descriptions.Item>
            <Descriptions.Item label={t('Délai d’attente d’une analyse')}>
              {tn(settings.timeoutSeconds, '1 seconde', '{count} secondes')}
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
            {t('Ces deux réglages sont en lecture seule : demandez à l’exploitant de les modifier.')}
          </Typography.Text>
        </Card>
      </Space>
    </div>
  );
}
