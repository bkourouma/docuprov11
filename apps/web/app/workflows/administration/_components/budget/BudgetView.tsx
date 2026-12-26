'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Modal, Select } from 'antd';
import Link from 'next/link';
import type { WfBudgetDto } from '@archivage/types';
import { PageHeader } from '../../../../components/PageHeader';
import { useT } from '../../../../i18n/LocaleProvider';
import { LoadFailure } from '../../../../components/LoadFailure';
import { TableSkeleton } from '../../../../components/skeletons';
import {
  WorkflowApiError,
  workflowErrorMessage,
  workflowsApi,
  type WfAgentBudgetOverview,
  type WfAgentStatus,
} from '../../../../lib/workflows-api';
import { emergencyStopScopeLabel, validateStopReason, type BudgetForm } from '../../../_lib/budget-logic';
import { useWorkflowAccess } from '../../../_lib/useWorkflowAccess';
import { AccessCheckFailed } from '../../../_components/AccessCheckFailed';
import '../../../workflows.css';
import './budget.css';
import { BudgetEditModal, editTargetFromRow, type EditTarget } from './BudgetEditModal';
import {
  loadFailureVariant,
  TOKEN_HELP,
  workflowDisplayName,
  workflowPickerPlaceholder,
  workflowPickerState,
  workflowsWithoutBudget,
  type DefinitionsStatus,
} from './budget-view-logic';
import { ConsumptionCard } from './ConsumptionCard';
import { EmergencyStopConfirm } from './EmergencyStopConfirm';
import { StatusBanner } from './StatusBanner';

interface StopTarget {
  definitionId: number | null;
  name: string | null;
  active: boolean;
}

export function BudgetView() {
  const { t, locale } = useT();
  const { access, error: accessError, retry: retryAccess } = useWorkflowAccess();
  const allowed = access ? access.canAdminister : null;

  const [status, setStatus] = useState<WfAgentStatus | null>(null);
  const [overview, setOverview] = useState<WfAgentBudgetOverview | null>(null);
  const [definitions, setDefinitions] = useState<Array<{ wfDefinitionId: number; name: string }>>([]);
  const [definitionsStatus, setDefinitionsStatus] = useState<DefinitionsStatus>('loading');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [stopTarget, setStopTarget] = useState<StopTarget | null>(null);
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [stopBusy, setStopBusy] = useState(false);
  const [stopError, setStopError] = useState<string | null>(null);
  const [newWorkflow, setNewWorkflow] = useState<number | undefined>();
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mySeq = ++seq.current;
    try {
      const [st, ov] = await Promise.all([workflowsApi.getAgentStatus(), workflowsApi.getAgentBudget()]);
      if (mySeq !== seq.current) return;
      setStatus(st);
      setOverview(ov);
      setError(null);
      setForbidden(false);
    } catch (e) {
      if (mySeq !== seq.current) return;
      if (e instanceof WorkflowApiError && e.forbidden) setForbidden(true);
      else setError(workflowErrorMessage(e, t));
    } finally {
      if (mySeq === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    void load();
  }, [allowed, load]);

  // Noms des workflows et liste du sélecteur : un échec se dit (repli « Workflow n° X » pour les noms) et se relance.
  const defSeq = useRef(0);
  const loadDefinitions = useCallback(async () => {
    const mySeq = ++defSeq.current;
    setDefinitionsStatus('loading');
    try {
      const list = await workflowsApi.listDefinitions();
      if (mySeq !== defSeq.current) return;
      setDefinitions(list.map((d) => ({ wfDefinitionId: d.wfDefinitionId, name: d.name })));
      setDefinitionsStatus('ok');
    } catch {
      if (mySeq === defSeq.current) setDefinitionsStatus('failed');
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    void loadDefinitions();
    return () => {
      defSeq.current += 1;
    };
  }, [allowed, loadDefinitions]);

  const names = useMemo(() => new Map(definitions.map((d) => [d.wfDefinitionId, d.name] as const)), [definitions]);
  const options = useMemo(
    () => workflowsWithoutBudget(definitions, overview ? [overview.global, ...overview.workflows] : [], locale),
    [definitions, overview, locale],
  );
  const pickerState = workflowPickerState(definitionsStatus, options.length);

  if (accessError) {
    return (
      <div>
        <PageHeader title={t('Plafonds et arrêt d’urgence')} />
        <AccessCheckFailed onRetry={retryAccess} />
      </div>
    );
  }

  if (access === null) {
    return (
      <div>
        <PageHeader title={t('Plafonds et arrêt d’urgence')} />
        <TableSkeleton rows={4} columns={3} />
      </div>
    );
  }

  if (!allowed || forbidden) {
    return (
      <div>
        <PageHeader title={t('Plafonds et arrêt d’urgence')} />
        <div role="alert" className="wfq-denied">
          <p>
            {t(
              'Accès refusé. Votre rôle ne donne pas accès à l’administration des workflows : les plafonds et l’arrêt d’urgence des agents lui sont réservés.',
            )}
          </p>
          <Link href="/workflows">{t('Retour à Docu-Flow')}</Link>
        </div>
      </div>
    );
  }

  const openStop = (t: StopTarget) => {
    setTyped('');
    setReason('');
    setStopError(null);
    setStopTarget(t);
  };

  const closeStop = () => {
    if (!stopBusy) setStopTarget(null);
  };

  const confirmStop = async () => {
    if (!stopTarget) return;
    const reasonCheck = validateStopReason(reason, stopTarget.active, t);
    if (!reasonCheck.ok) return;
    setStopBusy(true);
    setStopError(null);
    try {
      await workflowsApi.setEmergencyStop({
        definitionId: stopTarget.definitionId,
        active: stopTarget.active,
        ...(stopTarget.active && reasonCheck.value !== '' ? { reason: reasonCheck.value } : {}),
      });
      const scope = emergencyStopScopeLabel(stopTarget.definitionId, stopTarget.name, t);
      setStopTarget(null);
      setNotice(
        stopTarget.active
          ? t('Arrêt d’urgence activé. Portée : {scope}.', { scope })
          : t('Arrêt d’urgence levé. Portée : {scope}. Les agents reprennent.', { scope }),
      );
      await load();
    } catch (e) {
      setStopError(workflowErrorMessage(e, t));
    } finally {
      setStopBusy(false);
    }
  };

  const startNewCap = () => {
    if (newWorkflow === undefined || !overview) return;
    const g = overview.global;
    const initial: BudgetForm = {
      definitionId: newWorkflow,
      capRaw: '',
      periodKind: g.periodKind,
      thresholdRaw: String(Math.round(Number(g.alertThreshold) * 100) || 80),
      currencyRaw: g.currency,
    };
    setEditTarget({ definitionId: newWorkflow, title: workflowDisplayName(newWorkflow, names, t), row: null, initial });
  };

  const rowActions = (row: WfBudgetDto, title: string) => (
    <>
      <Button onClick={() => setEditTarget(editTargetFromRow(row, title, locale))}>{t('Modifier le plafond')}</Button>
      <div className="wfq-danger-zone">
        <span className="wfq-danger-label">{t('Zone sensible')}</span>
        {row.emergencyStop ? (
          <Button onClick={() => openStop({ definitionId: row.definitionId, name: row.definitionId === null ? null : (names.get(row.definitionId) ?? null), active: false })}>
            {t('Lever l’arrêt d’urgence')}
          </Button>
        ) : (
          <Button danger onClick={() => openStop({ definitionId: row.definitionId, name: row.definitionId === null ? null : (names.get(row.definitionId) ?? null), active: true })}>
            {t('Arrêt d’urgence')}
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div className="wfq-page wf-touch">
      <PageHeader
        title={t('Plafonds et arrêt d’urgence')}
        breadcrumb={[
          { label: t('Administration des workflows'), href: '/workflows/administration' },
          { label: t('Plafonds et arrêt d’urgence') },
        ]}
        actions={
          <Button onClick={() => void load()} loading={loading}>
            {t('Actualiser')}
          </Button>
        }
      />

      <div role="status" aria-live="polite" className="wfq-live">
        {notice && <Alert type="success" showIcon closable onClose={() => setNotice(null)} message={notice} />}
      </div>
      {error && (
        <LoadFailure variant={loadFailureVariant(overview !== null)} title={error} onRetry={load} />
      )}

      {loading && !overview ? (
        <TableSkeleton rows={4} columns={3} />
      ) : (
        overview && (
          <>
            <StatusBanner status={status} overview={overview} />

            <section className="wfq-section" aria-labelledby="wfq-global-title">
              <h2 id="wfq-global-title" className="wfq-h2">
                {t('Plafond global')}
              </h2>
              <p className="wf-muted">{t('S’applique à l’ensemble des agents, en plus des plafonds par workflow.')}</p>
              <ConsumptionCard
                budget={overview.global}
                title={t('Plafond global')}
                headingId="wfq-card-global"
                actions={rowActions(overview.global, t('Plafond global'))}
                explainTokens
              />
            </section>

            <section className="wfq-section" aria-labelledby="wfq-wf-title">
              <h2 id="wfq-wf-title" className="wfq-h2">
                {t('Plafonds par workflow')}
              </h2>
              {overview.workflows.length === 0 ? (
                <p className="wf-muted">{t('Aucun plafond par workflow n’est défini : seul le plafond global s’applique.')}</p>
              ) : (
                <div className="wfq-grid">
                  {overview.workflows.map((row) => {
                    const title = workflowDisplayName(row.definitionId, names, t);
                    return (
                      <ConsumptionCard
                        key={row.wfBudgetId}
                        budget={row}
                        title={title}
                        headingId={`wfq-card-${row.wfBudgetId}`}
                        actions={rowActions(row, title)}
                      />
                    );
                  })}
                </div>
              )}

              <div className="wfq-new">
                <h3 className="wfq-h3">{t('Définir un plafond pour un workflow')}</h3>
                <div className="wfq-new-row">
                  <div className="wfq-field">
                    <label htmlFor="wfq-new-wf">{t('Workflow')}</label>
                    {pickerState === 'failed' ? (
                      <LoadFailure
                        variant="inline"
                        title={t('La liste des workflows n’a pas pu être chargée.')}
                        onRetry={loadDefinitions}
                      />
                    ) : (
                      <Select
                        id="wfq-new-wf"
                        value={newWorkflow}
                        onChange={setNewWorkflow}
                        options={options}
                        showSearch
                        optionFilterProp="label"
                        loading={pickerState === 'loading'}
                        placeholder={workflowPickerPlaceholder(pickerState, t)}
                        disabled={pickerState !== 'ready'}
                        notFoundContent={t('Aucun workflow')}
                      />
                    )}
                  </div>
                  <Button type="primary" disabled={newWorkflow === undefined} onClick={startNewCap}>
                    {t('Définir un plafond')}
                  </Button>
                </div>
              </div>
            </section>

            <p className="wfq-note">
              {t(
                'Le seuil d’alerte est indicatif : il colore et décrit la consommation à l’écran, mais aucune alerte n’est encore émise lorsqu’il est atteint.',
              )}
            </p>
          </>
        )
      )}

      <footer className="wfq-footer">
        <p>
          {t(
            'Les appels au modèle consommés sont comptés en temps réel. Le tarif par 1 000 jetons est fixé par l’exploitation et n’est pas modifiable ici : contactez l’exploitation pour le faire évoluer.',
          )}
          {!overview && <> {t(TOKEN_HELP)}</>}
        </p>
      </footer>

      <BudgetEditModal
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={(message) => {
          setEditTarget(null);
          setNotice(message);
          void load();
        }}
      />

      <Modal
        open={stopTarget !== null}
        title={
          stopTarget?.active
            ? t('Activer l’arrêt d’urgence')
            : t('Lever l’arrêt d’urgence')
        }
        footer={null}
        onCancel={closeStop}
        keyboard
        maskClosable={false}
        destroyOnHidden
      >
        {stopTarget && (
          <EmergencyStopConfirm
            active={stopTarget.active}
            definitionId={stopTarget.definitionId}
            workflowName={stopTarget.name}
            typed={typed}
            reason={reason}
            busy={stopBusy}
            error={stopError}
            onTypedChange={setTyped}
            onReasonChange={setReason}
            onConfirm={() => void confirmStop()}
            onCancel={closeStop}
          />
        )}
      </Modal>
    </div>
  );
}
