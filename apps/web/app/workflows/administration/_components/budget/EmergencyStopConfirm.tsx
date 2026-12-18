import { Button, Input } from 'antd';
import { useT } from '../../../../i18n/LocaleProvider';
import {
  EMERGENCY_STOP_CONFIRM_WORD,
  STOP_REASON_MAX,
  canConfirmEmergencyStop,
  emergencyStopScopeLabel,
  emergencyStopWarning,
  validateStopReason,
} from '../../../_lib/budget-logic';

export interface EmergencyStopConfirmProps {
  /** true = activer l'arrêt (mot et motif demandés) ; false = le lever (confirmation simple). */
  active: boolean;
  definitionId: number | null;
  workflowName?: string | null;
  typed: string;
  reason: string;
  busy?: boolean;
  error?: string | null;
  onTypedChange: (v: string) => void;
  onReasonChange: (v: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Contenu de la confirmation d'arrêt d'urgence (et de sa levée). Composant contrôlé, sans état :
 * se rend côté serveur et se teste avec `renderToStaticMarkup`. Le bouton par défaut (focus) est « Annuler ».
 */
export function EmergencyStopConfirm(p: EmergencyStopConfirmProps) {
  const { t, format } = useT();
  const reason = validateStopReason(p.reason, p.active, t);
  // Mot à retaper : traduit (« ARRÊT » en français) ; la comparaison ignore casse et accents.
  const confirmWord = t(EMERGENCY_STOP_CONFIRM_WORD);
  const wordOk = canConfirmEmergencyStop({ typed: p.typed, expected: confirmWord });
  const canConfirm = p.active ? wordOk && reason.ok : true;
  const scope = emergencyStopScopeLabel(p.definitionId, p.workflowName, t);

  return (
    <div className="wfq-confirm">
      <p className="wfq-confirm-scope">
        <strong>{t('Portée :')}</strong> {scope}
      </p>
      <p className="wfq-confirm-warning">{emergencyStopWarning(p.definitionId, p.active, t)}</p>

      {p.active && (
        <>
          <div className="wfq-field">
            <label htmlFor="wfq-stop-reason">
              {t('Motif (recommandé, {max} caractères au plus)', { max: STOP_REASON_MAX })}
            </label>
            <Input.TextArea
              id="wfq-stop-reason"
              value={p.reason}
              rows={3}
              onChange={(e) => p.onReasonChange(e.target.value)}
              aria-describedby="wfq-stop-reason-msg"
              status={reason.error ? 'error' : undefined}
            />
            <p id="wfq-stop-reason-msg" className={reason.error ? 'wfq-error' : 'wf-muted'}>
              {reason.error ?? reason.warning ?? `${format.number(p.reason.trim().length)} / ${format.number(STOP_REASON_MAX)}`}
            </p>
          </div>
          <div className="wfq-field">
            <label htmlFor="wfq-stop-word">{t('Pour confirmer, saisissez le mot « {word} »', { word: confirmWord })}</label>
            <Input
              id="wfq-stop-word"
              value={p.typed}
              autoComplete="off"
              onChange={(e) => p.onTypedChange(e.target.value)}
              onPressEnter={() => {
                if (canConfirm && !p.busy) p.onConfirm();
              }}
            />
          </div>
        </>
      )}

      {p.error && (
        <p className="wfq-error" role="alert">
          {p.error}
        </p>
      )}

      <div className="wfq-confirm-buttons">
        <Button autoFocus onClick={p.onCancel} disabled={p.busy}>
          {t('Annuler')}
        </Button>
        <Button
          type="primary"
          danger={p.active}
          onClick={p.onConfirm}
          disabled={!canConfirm || p.busy}
          loading={p.busy}
        >
          {p.active ? t('Activer l’arrêt d’urgence') : t('Lever l’arrêt d’urgence')}
        </Button>
      </div>
    </div>
  );
}
