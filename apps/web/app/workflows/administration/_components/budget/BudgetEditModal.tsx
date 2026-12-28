'use client';

import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Input, Modal, Select } from 'antd';
import { WF_BUDGET_PERIOD_KIND_LABELS, WF_BUDGET_PERIOD_KIND_VALUES, type WfBudgetDto } from '@archivage/types';
import { useT } from '../../../../i18n/LocaleProvider';
import type { Locale } from '../../../../i18n/config';
import { workflowErrorMessage, workflowsApi } from '../../../../lib/workflows-api';
import { buildBudgetUpdate, type BudgetForm } from '../../../_lib/budget-logic';
import { capBlockWarning, capBlocksImmediately, fieldErrors, formFromRow, type FieldErrors } from './budget-view-logic';

/** Cible de la modification : ligne existante, ou nouveau plafond de workflow (`row` nul, valeurs par défaut). */
export interface EditTarget {
  definitionId: number | null;
  title: string;
  /** Ligne actuelle (consommation) ; nulle pour un workflow sans plafond. */
  row: WfBudgetDto | null;
  /** Valeurs de départ du formulaire. */
  initial: BudgetForm;
}

export function editTargetFromRow(row: WfBudgetDto, title: string, locale?: Locale): EditTarget {
  return { definitionId: row.definitionId, title, row, initial: formFromRow(row, locale) };
}

export function BudgetEditModal({
  target,
  onClose,
  onSaved,
}: {
  target: EditTarget | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { t, locale } = useT();
  const periodOptions = useMemo(
    () => WF_BUDGET_PERIOD_KIND_VALUES.map((v) => ({ value: v, label: t(WF_BUDGET_PERIOD_KIND_LABELS[v]) })),
    [t],
  );
  const [form, setForm] = useState<BudgetForm | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmWarning, setConfirmWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    setForm(target ? { ...target.initial } : null);
    setErrors({});
    setConfirmWarning(null);
    setApiError(null);
    setBusy(false);
  }, [target]);

  const patch = (p: Partial<BudgetForm>) => {
    setForm((f) => (f ? { ...f, ...p } : f));
    setConfirmWarning(null); // toute modification annule la confirmation en attente
  };

  const submit = async (confirmed: boolean) => {
    if (!target || !form) return;
    const found = fieldErrors(form, t, locale);
    setErrors(found);
    const built = buildBudgetUpdate(form, t, locale);
    if (!built.ok || !built.input) return;
    const input = built.input;
    if (!confirmed && input.capAmount !== null && capBlocksImmediately(input.capAmount, target.row?.consumedAmount ?? '0')) {
      setConfirmWarning(capBlockWarning(input.capAmount, target.row?.consumedAmount ?? '0', input.currency, t, locale));
      return;
    }
    setBusy(true);
    setApiError(null);
    try {
      await workflowsApi.updateAgentBudget(input);
      onSaved(t('Plafond enregistré : {title}.', { title: target.title }));
    } catch (e) {
      setApiError(workflowErrorMessage(e, t));
      setBusy(false);
    }
  };

  const err = (msg?: string) =>
    msg ? (
      <p className="wfq-error" role="alert">
        {msg}
      </p>
    ) : null;

  return (
    <Modal
      open={target !== null}
      title={target ? t('Modifier le plafond : {title}', { title: target.title }) : ''}
      onCancel={busy ? undefined : onClose}
      footer={null}
      destroyOnHidden
      maskClosable={false}
    >
      {form && target && (
        <form
          className="wfq-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit(false);
          }}
        >
          <div className="wfq-field">
            <label htmlFor="wfq-cap">
              {t('Plafond ({currency}), vide = pas de plafond', { currency: form.currencyRaw.trim() || t('devise') })}
            </label>
            <Input
              id="wfq-cap"
              inputMode="decimal"
              value={form.capRaw}
              onChange={(e) => patch({ capRaw: e.target.value })}
              status={errors.cap ? 'error' : undefined}
              aria-invalid={Boolean(errors.cap)}
              autoFocus
            />
            {err(errors.cap)}
          </div>
          <div className="wfq-field">
            <label htmlFor="wfq-period">{t('Période')}</label>
            <Select
              id="wfq-period"
              value={form.periodKind}
              options={periodOptions}
              onChange={(v) => patch({ periodKind: v })}
              status={errors.period ? 'error' : undefined}
            />
            {err(errors.period)}
          </div>
          <div className="wfq-field">
            <label htmlFor="wfq-threshold">{t('Seuil d’alerte (en %)')}</label>
            <Input
              id="wfq-threshold"
              inputMode="decimal"
              value={form.thresholdRaw}
              onChange={(e) => patch({ thresholdRaw: e.target.value })}
              status={errors.threshold ? 'error' : undefined}
              aria-invalid={Boolean(errors.threshold)}
            />
            {err(errors.threshold)}
          </div>
          <div className="wfq-field">
            <label htmlFor="wfq-currency">{t('Devise (3 lettres)')}</label>
            <Input
              id="wfq-currency"
              value={form.currencyRaw}
              maxLength={3}
              onChange={(e) => patch({ currencyRaw: e.target.value.toUpperCase() })}
              status={errors.currency ? 'error' : undefined}
              aria-invalid={Boolean(errors.currency)}
            />
            {err(errors.currency)}
          </div>

          {confirmWarning && (
            <Alert
              type="warning"
              showIcon
              role="alert"
              message={t('Confirmation nécessaire')}
              description={confirmWarning}
            />
          )}
          {apiError && <Alert type="error" showIcon role="alert" message={apiError} />}

          <div className="wfq-confirm-buttons">
            <Button onClick={onClose} disabled={busy}>
              {t('Annuler')}
            </Button>
            {confirmWarning ? (
              <Button type="primary" danger loading={busy} onClick={() => void submit(true)}>
                {t('Enregistrer quand même')}
              </Button>
            ) : (
              <Button type="primary" htmlType="submit" loading={busy}>
                {t('Enregistrer')}
              </Button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
