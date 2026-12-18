'use client';

import { Alert, Button } from 'antd';
import { useT } from '../../../../i18n/LocaleProvider';
import type { TFunction } from '../../../../i18n/types';
import type { WfEvalStatusStep } from '../../../../lib/workflows-api';
import { LoadFailure } from '../../../../components/LoadFailure';
import { StateMark } from '../../../../components/StateMark';
import { eligibilityLabel, evalChecklist, type EvalChecklist } from '../../../_lib/eval-logic';

export interface EligibilityPanelProps {
  /** `null` : la route d'éligibilité est indisponible (accès refusé ou absente). `undefined` : chargement. */
  available: boolean | undefined;
  /** Ligne d'éligibilité de l'étape choisie (dernière version) ; null si l'étape n'y figure pas. */
  step: WfEvalStatusStep | null;
  stepKey: string | null;
  versionNumber: number | null;
  checklist: EvalChecklist;
  /** Précision affichée sous la liste (par ex. « sélectionnez le jeu lié pour voir… »). */
  checklistNote?: string | null;
  loading: boolean;
  /** Message d'erreur de la dernière actualisation (l'ancien état reste affiché). */
  error?: string | null;
  onRefresh: () => void;
}

/** Calcule la checklist à partir des faits connus ; exposé pour que l'écran et les tests partagent la règle. */
export function buildChecklist(
  input: {
    isLowRisk: boolean;
    evalSetLinked: boolean;
    activeCases: number;
    hasPassedRun: boolean;
  },
  t?: TFunction,
): EvalChecklist {
  return evalChecklist(input, t);
}

/** Éligibilité de l'étape à « autonome » : état, raison, action suivante et checklist, toujours en texte. */
export function EligibilityPanel(props: EligibilityPanelProps) {
  const { available, step, stepKey, versionNumber, checklist, checklistNote, loading, error, onRefresh } = props;
  const { t } = useT();
  const label = step ? eligibilityLabel(step, t) : null;

  return (
    <section className="wfev-panel" aria-labelledby="wfev-elig-title">
      <div className="wfev-panel-head">
        <h2 id="wfev-elig-title" className="wfev-h2">
          {t('Éligibilité à l’autonomie')}
        </h2>
        <Button onClick={onRefresh} loading={loading} aria-label={t('Actualiser l’éligibilité à l’autonomie')}>
          {t('Actualiser')}
        </Button>
      </div>

      {error && <LoadFailure variant="inline" title={error} onRetry={onRefresh} />}

      {available === undefined ? (
        <p className="wf-muted">{t('Chargement de l’éligibilité…')}</p>
      ) : available === false ? (
        <Alert
          type="info"
          showIcon
          message={t('Le suivi d’éligibilité n’est pas disponible pour le moment.')}
          description={t(
            'Vous pouvez tout de même gérer les jeux d’évaluation, les cas et lancer des évaluations ci-dessous.',
          )}
        />
      ) : stepKey === null ? (
        <p className="wf-muted">{t('Choisissez une étape agent pour voir son éligibilité.')}</p>
      ) : step === null || label === null ? (
        <Alert
          type="info"
          showIcon
          message={t('Cette étape ne figure pas dans la dernière version enregistrée.')}
          description={t('Enregistrez le workflow depuis l’éditeur, puis actualisez.')}
        />
      ) : (
        <>
          <p className="wfev-elig-state">
            <StateMark tone={label.tone === 'success' ? 'success' : 'warning'}>
              {step.eligible ? t('Éligible') : t('Non éligible')}
            </StateMark>
            <span className="wfev-text">{label.label}</span>
          </p>
          {label.actionLabel && (
            <p className="wfev-text">
              <strong>{t('Action suivante :')}</strong> {label.actionLabel}.
            </p>
          )}
          {versionNumber !== null && (
            <p className="wf-muted">
              {t('Calculé sur la dernière version enregistrée (version {version}).', { version: versionNumber })}
            </p>
          )}
        </>
      )}

      <h3 className="wfev-h3">{t('Conditions à remplir')}</h3>
      <ul className="wfev-checklist">
        {checklist.items.map((it) => (
          <li key={it.key}>
            <span className={it.done ? 'wfev-check wfev-check--done' : 'wfev-check'}>{it.done ? t('Fait') : t('À faire')}</span>
            <span className="wfev-text">{it.label}</span>
          </li>
        ))}
      </ul>
      {checklistNote && <p className="wf-muted">{checklistNote}</p>}
    </section>
  );
}
