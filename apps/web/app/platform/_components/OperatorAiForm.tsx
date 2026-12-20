'use client';

import { useState } from 'react';
import { Alert, Button, Card, Input } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { StateMark } from '../../components/StateMark';
import { useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { updateOperatorAiSettings, type OperatorAiSettings } from '../../lib/platform-ops-api';
import {
  aiFormOf,
  buildAiBody,
  validateAiForm,
  type AiField,
  type AiFormState,
} from '../tenants/[tenantId]/ai/ai-logic';
import { OperatorsErrorPanel } from './OperatorsErrorPanel';

/**
 * Réglages d'IA d'un tenant, part exploitant : fournisseur, modèles, point d'accès, RÉFÉRENCE de la
 * clé (nom d'une variable du serveur, jamais la clé), seuil et délai. Le mode et le masquage des
 * données sont réglés par le tenant : ils n'apparaissent pas ici et ne sont jamais envoyés.
 */
export function OperatorAiForm({
  tenantId,
  settings,
  onSaved,
}: {
  tenantId: number;
  settings: OperatorAiSettings;
  onSaved: (saved: OperatorAiSettings) => void;
}) {
  const { t, format } = useT();
  const notify = useNotify();
  const [state, setState] = useState<AiFormState>(() => aiFormOf(settings));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const { form, apiKeyRefHidden } = state;
  const errors = validateAiForm(form);
  const shown = (field: AiField): string | undefined => (touched && errors[field] ? t(errors[field]!) : undefined);
  const set = (field: AiField, value: string) =>
    setState((prev) => ({ ...prev, form: { ...prev.form, [field]: value } }));

  const submit = async () => {
    setTouched(true);
    const body = buildAiBody(form, apiKeyRefHidden);
    if (body === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await updateOperatorAiSettings(tenantId, body);
      setState(aiFormOf(saved));
      setTouched(false);
      notify.success(t('Réglages enregistrés.'));
      onSaved(saved);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form
        noValidate
        style={{ display: 'grid', gap: 16, maxWidth: 640 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Alert type="info" showIcon message={t('Le mode d’IA et le masquage des données sont réglés par le tenant lui-même : ils ne sont pas modifiables ici.')} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <StateMark tone={settings.operatorConfigured ? 'success' : 'warning'}>
            {settings.operatorConfigured
              ? t('Fournisseur et point d’accès renseignés')
              : t('Fournisseur ou point d’accès non renseigné')}
          </StateMark>
          {settings.updatedAt && (
            <span style={{ color: 'var(--ant-color-text-secondary)' }}>
              {t('Dernière modification : {date}', { date: format.dateTime(settings.updatedAt) })}
            </span>
          )}
        </div>
        <FormField label={t('Fournisseur')} optional error={shown('provider')}>
          <Input value={form.provider} maxLength={50} autoComplete="off" onChange={(e) => set('provider', e.target.value)} />
        </FormField>
        <FormField label={t('Modèle')} optional error={shown('model')}>
          <Input value={form.model} maxLength={200} autoComplete="off" onChange={(e) => set('model', e.target.value)} />
        </FormField>
        <FormField label={t('Modèle d’embeddings')} optional error={shown('embeddingModel')}>
          <Input
            value={form.embeddingModel}
            maxLength={200}
            autoComplete="off"
            onChange={(e) => set('embeddingModel', e.target.value)}
          />
        </FormField>
        <FormField label={t('Point d’accès du modèle')} optional error={shown('endpoint')}>
          <Input
            value={form.endpoint}
            maxLength={500}
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            onChange={(e) => set('endpoint', e.target.value)}
          />
        </FormField>
        <FormField
          label={t('Référence de la clé d’API')}
          optional
          error={shown('apiKeyRef')}
          help={
            apiKeyRefHidden
              ? t('Une référence est enregistrée mais n’est pas affichée. Saisissez-en une nouvelle pour la remplacer.')
              : t('Nom de la variable du serveur qui contient la clé (OPENAI_API_KEY ou GED_AI_…). Ne saisissez jamais la clé elle-même.')
          }
        >
          <Input
            value={form.apiKeyRef}
            maxLength={200}
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            onChange={(e) => set('apiKeyRef', e.target.value)}
          />
        </FormField>
        <FormField
          label={t('Seuil d’application automatique')}
          optional
          error={shown('autoApplyThreshold')}
          help={t('Nombre de 0 à 1. Laissez vide pour ne pas fixer de seuil.')}
        >
          <Input
            inputMode="decimal"
            value={form.autoApplyThreshold}
            maxLength={10}
            style={{ maxWidth: 160 }}
            onChange={(e) => set('autoApplyThreshold', e.target.value)}
          />
        </FormField>
        <FormField label={t('Délai d’attente (secondes)')} required error={shown('timeoutSeconds')}>
          <Input
            inputMode="numeric"
            value={form.timeoutSeconds}
            maxLength={4}
            style={{ maxWidth: 160 }}
            onChange={(e) => set('timeoutSeconds', e.target.value)}
          />
        </FormField>
        {error !== null && <OperatorsErrorPanel error={error} fallback="Enregistrement impossible. Réessayez." />}
        <div>
          <Button type="primary" htmlType="submit" loading={busy}>
            {t('Enregistrer')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
