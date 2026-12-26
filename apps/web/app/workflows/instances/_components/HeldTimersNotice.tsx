'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Modal } from 'antd';
import { LoadFailure } from '../../../components/LoadFailure';
import { StateMark } from '../../../components/StateMark';
import { useT } from '../../../i18n/LocaleProvider';
import { WorkflowApiError, workflowErrorMessage, workflowsApi, type WfHeldTimer } from '../../../lib/workflows-api';
import type { WfAccess } from '../../_lib/access';
import { formatDateTime } from '../../_lib/format';
import {
  canReleaseHeldTimers,
  heldTimerEffect,
  heldTimerKindLabel,
  heldTimerStepName,
  releaseErrorMessage,
  releaseOutcome,
} from '../../_lib/held-timers-logic';
import { createSingleFlight } from '../../_lib/single-flight';

/**
 * Avis des minuteries retenues en attente d'une validation humaine. Réservé à l'administration des workflows :
 * sinon ni appel ni affichage. La liste est relue à chaque nouvelle lecture de la fiche (`refreshKey`).
 */
export function HeldTimersNotice({
  instanceId,
  access,
  refreshKey,
  suspended = false,
  onChanged,
}: {
  instanceId: string;
  access: WfAccess | null;
  refreshKey: unknown;
  /** Instance suspendue : une validation ne s'applique qu'à la reprise. */
  suspended?: boolean;
  onChanged: () => void;
}) {
  const { t, locale } = useT();
  const { message } = App.useApp();
  const allowed = canReleaseHeldTimers(access);
  const [items, setItems] = useState<WfHeldTimer[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [target, setTarget] = useState<WfHeldTimer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  const flight = useRef(createSingleFlight<void>());
  const tRef = useRef(t);
  tRef.current = t;

  const load = useCallback(async () => {
    const mySeq = ++seq.current;
    if (!allowed) {
      setItems([]);
      setLoadError(null);
      return;
    }
    try {
      const res = await workflowsApi.listHeldTimers(instanceId);
      if (mySeq !== seq.current) return;
      setItems(res.items);
      setLoadError(null);
    } catch (e) {
      if (mySeq !== seq.current) return;
      // Refus du serveur : rien à montrer à cet utilisateur.
      if (e instanceof WorkflowApiError && e.forbidden) {
        setItems([]);
        setLoadError(null);
      } else setLoadError(workflowErrorMessage(e, tRef.current));
    }
  }, [allowed, instanceId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const reload = () => {
    void load();
    onChanged();
  };

  const confirm = () =>
    flight.current(async () => {
      if (!target) return;
      setBusy(true);
      setError(null);
      try {
        const { released } = await workflowsApi.releaseHeldTimer(instanceId, target.timerId);
        const outcome = releaseOutcome(released, t, suspended);
        message[outcome.type](outcome.text);
        setTarget(null);
        reload();
      } catch (e) {
        setError(releaseErrorMessage(e, t));
        // Conflit : l'état affiché est périmé, on relit en gardant la confirmation ouverte.
        if (e instanceof WorkflowApiError && e.status === 409) reload();
      } finally {
        setBusy(false);
      }
    });

  if (!allowed) return null;

  return (
    <>
      {loadError ? <LoadFailure variant="inline" title={loadError} onRetry={load} /> : null}
      {items.length > 0 && (
        <section className="wfi-section" aria-labelledby="wfi-held-title">
          <Alert
            type="warning"
            showIcon
            message={
              <h2 id="wfi-held-title" className="wfi-section-title wfi-held-title">
                {t('Minuteries en attente de votre validation')}
              </h2>
            }
            description={
              <>
                <p>{t('Elles sont retenues après une suspension et ne s’appliqueront pas sans validation.')}</p>
                <ul className="wfi-held" aria-labelledby="wfi-held-title">
                  {items.map((item) => (
                    <li key={item.timerId} className="wfi-held-item">
                      <div className="wfi-step-head">
                        <StateMark tone="warning">{heldTimerKindLabel(item.kind, t)}</StateMark>
                        <span className="wfi-step-name">{heldTimerStepName(item)}</span>
                      </div>
                      <div className="wfi-step-sub">
                        {item.taskTitle && <span>{t('Tâche : {title}', { title: item.taskTitle })}</span>}
                        <span>{t('Prévue le {date}', { date: formatDateTime(item.fireAt, locale) })}</span>
                        {item.heldAt && <span>{t('Retenue le {date}', { date: formatDateTime(item.heldAt, locale) })}</span>}
                      </div>
                      <p className="wfi-held-effect">{t('Effet prévu : {effect}', { effect: heldTimerEffect(item.kind, t, suspended) })}</p>
                      <div className="wfi-actions wf-touch">
                        <Button
                          onClick={() => {
                            setError(null);
                            setTarget(item);
                          }}
                        >
                          {t('Valider l’exécution')}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            }
          />
        </section>
      )}
      <Modal
        open={target !== null}
        title={t('Valider l’exécution de cette minuterie ?')}
        onCancel={() => {
          if (!busy) setTarget(null);
        }}
        onOk={() => void confirm()}
        okText={t('Confirmer la validation')}
        cancelText={t('Fermer')}
        okButtonProps={{ loading: busy }}
        cancelButtonProps={{ disabled: busy }}
        maskClosable={!busy}
        destroyOnHidden
      >
        {target && (
          <>
            <p>{t('Étape : {name}', { name: heldTimerStepName(target) })}</p>
            <p>{t('Effet prévu : {effect}', { effect: heldTimerEffect(target.kind, t, suspended) })}</p>
          </>
        )}
        <div aria-live="polite">
          {error && <Alert type="error" showIcon message={error} style={{ marginTop: 12 }} />}
        </div>
      </Modal>
    </>
  );
}
