'use client';

import { useState } from 'react';
import { Button, Card, Input, Radio, Typography } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { useT } from '../../i18n/LocaleProvider';
import { createConnectorRoot, type ConnectorRootItem, type ConnectorRootKind } from '../../lib/platform-ops-api';
import {
  ROOT_FOLDER_HELP,
  buildRootBody,
  checkRoot,
  emptyRootForm,
  validateRootForm,
  type RootField,
  type RootForm,
} from '../connector-roots/connector-roots-logic';
import { OperatorsErrorPanel } from './OperatorsErrorPanel';

/**
 * Création d'une racine de connecteur (dossier partagé ou hôte autorisé) pour un tenant. Le chemin
 * est vérifié ici comme le serveur le fait ; le recoupement entre tenants et le coffre des archives
 * ne se jugent que côté serveur (refus traduits par code).
 */
export function ConnectorRootsForm({ onCreated }: { onCreated: (created: ConnectorRootItem) => void }) {
  const { t } = useT();
  const [form, setForm] = useState<RootForm>(emptyRootForm);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const errors = validateRootForm(form);
  const shown = (field: RootField): string | undefined => (touched && errors[field] ? t(errors[field]!) : undefined);
  const folder = form.kind === 'folder';
  const preview = form.value.trim() !== '' ? checkRoot(form.kind, form.value) : null;

  const submit = async () => {
    setTouched(true);
    const body = buildRootBody(form);
    if (body === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createConnectorRoot(body);
      // Le tenant est conservé pour enchaîner plusieurs racines ; le reste est vidé.
      setForm((prev) => ({ ...emptyRootForm(), tenantId: prev.tenantId, kind: prev.kind }));
      setTouched(false);
      onCreated(created);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title={t('Ajouter une racine')}>
      <form
        style={{ display: 'grid', gap: 16, maxWidth: 640 }}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        noValidate
      >
        <FormField label={t('Numéro du tenant')} required error={shown('tenantId')}>
          <Input
            inputMode="numeric"
            value={form.tenantId}
            maxLength={15}
            style={{ maxWidth: 200 }}
            onChange={(e) => setForm((prev) => ({ ...prev, tenantId: e.target.value }))}
          />
        </FormField>
        <FormField label={t('Type de racine')} group>
          <Radio.Group
            value={form.kind}
            onChange={(e) => setForm((prev) => ({ ...prev, kind: e.target.value as ConnectorRootKind, value: '' }))}
            options={[
              { value: 'folder', label: t('Dossier partagé') },
              { value: 'host', label: t('Hôte autorisé') },
            ]}
          />
        </FormField>
        <FormField
          label={folder ? t('Chemin du dossier') : t('Nom ou adresse de l’hôte')}
          required
          error={shown('value')}
          help={
            folder
              ? t(ROOT_FOLDER_HELP)
              : t('Nom DNS ou adresse IP, sans schéma, port ni chemin.')
          }
        >
          <Input
            value={form.value}
            maxLength={folder ? 1000 : 253}
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            onChange={(e) => setForm((prev) => ({ ...prev, value: e.target.value }))}
          />
        </FormField>
        {preview?.ok && (
          <Typography.Text type="secondary" style={{ overflowWrap: 'anywhere' }}>
            {t('Enregistré sous :')} <Typography.Text code>{preview.value}</Typography.Text>
          </Typography.Text>
        )}
        <FormField label={t('Libellé')} optional error={shown('label')}>
          <Input
            value={form.label}
            maxLength={200}
            onChange={(e) => setForm((prev) => ({ ...prev, label: e.target.value }))}
          />
        </FormField>
        {error !== null && <OperatorsErrorPanel error={error} fallback="Création impossible. Réessayez." />}
        <div>
          <Button type="primary" htmlType="submit" loading={busy}>
            {t('Ajouter la racine')}
          </Button>
        </div>
      </form>
    </Card>
  );
}
