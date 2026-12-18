'use client';

import { useState } from 'react';
import { Button, Input, Modal } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { useT } from '../../i18n/LocaleProvider';
import { createOperator, type OperatorItem } from '../../lib/platform-ops-api';
import {
  OPERATOR_PASSWORD_MAX,
  OPERATOR_PASSWORD_MIN,
  buildOperatorBody,
  emptyOperatorForm,
  validateOperatorForm,
  type OperatorField,
  type OperatorForm,
} from '../operators/operators-logic';
import { OperatorsErrorPanel } from './OperatorsErrorPanel';

/**
 * Ajout d'un exploitant (identifiant libre, nom, mot de passe provisoire). Le mot de passe n'est ni
 * affiché ni conservé après l'envoi : le compte devra le changer à sa première connexion.
 * À monter seulement quand la fenêtre doit s'ouvrir (l'état se réinitialise à chaque ouverture).
 */
export function OperatorsAddModal({
  onCancel,
  onCreated,
}: {
  onCancel: () => void;
  onCreated: (created: OperatorItem) => void;
}) {
  const { t, format } = useT();
  const [form, setForm] = useState<OperatorForm>(emptyOperatorForm);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const errors = validateOperatorForm(form);
  const set = (field: OperatorField, value: string) => setForm((prev) => ({ ...prev, [field]: value }));
  const shown = (field: OperatorField): string | undefined =>
    touched && errors[field] ? t(errors[field]!) : undefined;

  const submit = async () => {
    setTouched(true);
    if (Object.keys(errors).length > 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createOperator(buildOperatorBody(form));
      setForm(emptyOperatorForm());
      onCreated(created);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={t('Ajouter un exploitant')}
      onCancel={busy ? undefined : onCancel}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={onCancel} disabled={busy}>
          {t('Annuler')}
        </Button>,
        <Button key="ok" type="primary" loading={busy} onClick={submit}>
          {t('Créer l’exploitant')}
        </Button>,
      ]}
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <FormField label={t('Identifiant')} required error={shown('login')} help={t('Sans espace, et pas sous la forme d’une adresse e-mail.')}>
          <Input
            value={form.login}
            maxLength={100}
            autoComplete="off"
            autoFocus
            onChange={(e) => set('login', e.target.value)}
          />
        </FormField>
        <FormField label={t('Prénom')} required error={shown('firstName')}>
          <Input value={form.firstName} maxLength={50} autoComplete="off" onChange={(e) => set('firstName', e.target.value)} />
        </FormField>
        <FormField label={t('Nom de famille')} required error={shown('lastName')}>
          <Input value={form.lastName} maxLength={50} autoComplete="off" onChange={(e) => set('lastName', e.target.value)} />
        </FormField>
        <FormField
          label={t('Mot de passe provisoire')}
          required
          error={shown('password')}
          help={t('{min} à {max} caractères. Il devra être changé à la première connexion et ne sera plus affiché.', {
            min: format.number(OPERATOR_PASSWORD_MIN),
            max: format.number(OPERATOR_PASSWORD_MAX),
          })}
        >
          <Input.Password
            value={form.password}
            autoComplete="new-password"
            onChange={(e) => set('password', e.target.value)}
          />
        </FormField>
        {error !== null && <OperatorsErrorPanel error={error} fallback="Création impossible. Réessayez." />}
      </div>
    </Modal>
  );
}
