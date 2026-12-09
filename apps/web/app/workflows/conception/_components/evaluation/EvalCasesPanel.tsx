'use client';

import { Alert, Button } from 'antd';
import { useT } from '../../../../i18n/LocaleProvider';
import type { WfEvalCaseDto, WfEvalSetDto } from '@archivage/types';
import { LoadFailure } from '../../../../components/LoadFailure';
import { StateMark } from '../../../../components/StateMark';
import { EVAL_MAX_ACTIVE_CASES, canAddCase } from '../../../_lib/eval-logic';
import { activeCaseCount } from './evaluation-view-logic';

export interface EvalCasesPanelProps {
  set: WfEvalSetDto;
  /** null = chargement. */
  cases: readonly WfEvalCaseDto[] | null;
  error: string | null;
  actionError: string | null;
  busyCaseId: number | null;
  isDesktop: boolean;
  onAdd: () => void;
  onEdit: (c: WfEvalCaseDto) => void;
  onDeactivate: (c: WfEvalCaseDto) => void;
  onReactivate: (c: WfEvalCaseDto) => void;
  onRetry: () => void;
}

/** Cas du jeu sélectionné : tableau (grand écran) ou cartes (sous 768 px). Libellés affichés en texte brut. */
export function EvalCasesPanel(props: EvalCasesPanelProps) {
  const { set, cases, error, actionError, busyCaseId, isDesktop } = props;
  const { t, tn, format } = useT();
  const active = activeCaseCount(cases);
  const canAdd = canAddCase(active);

  const actions = (c: WfEvalCaseDto) => (
    <div className="wfev-actions">
      <Button size="small" onClick={() => props.onEdit(c)} aria-label={t('Modifier le cas {label}', { label: c.label })}>
        {t('Modifier')}
      </Button>
      {c.isActive ? (
        <Button
          size="small"
          danger
          onClick={() => props.onDeactivate(c)}
          loading={busyCaseId === c.wfEvalCaseId}
          aria-label={t('Désactiver le cas {label}', { label: c.label })}
        >
          {t('Désactiver')}
        </Button>
      ) : (
        <Button
          size="small"
          onClick={() => props.onReactivate(c)}
          loading={busyCaseId === c.wfEvalCaseId}
          disabled={!canAdd}
          aria-label={t('Réactiver le cas {label}', { label: c.label })}
        >
          {t('Réactiver')}
        </Button>
      )}
    </div>
  );

  return (
    <section className="wfev-panel" aria-labelledby="wfev-cases-title">
      <div className="wfev-panel-head">
        <h2 id="wfev-cases-title" className="wfev-h2">
          {t('Cas du jeu « {name} »', { name: set.name })}
        </h2>
        <Button type="primary" onClick={props.onAdd} disabled={cases === null || !canAdd}>
          {t('Ajouter un cas')}
        </Button>
      </div>
      <p className="wf-muted" aria-live="polite">
        {cases === null
          ? t('Chargement des cas…')
          : `${tn(active, '{count} cas actif sur {max}.', '{count} cas actifs sur {max}.', { max: format.number(EVAL_MAX_ACTIVE_CASES) })}${canAdd ? '' : ` ${t('Limite atteinte : désactivez un cas pour en ajouter un autre.')}`}`}
      </p>

      {error && <LoadFailure variant="inline" title={error} onRetry={props.onRetry} />}
      {actionError && <Alert type="error" showIcon role="alert" message={actionError} style={{ marginBottom: 12 }} />}

      {cases !== null && cases.length === 0 && !error ? (
        <p className="wf-muted">
          {t('Ce jeu ne contient aucun cas. Ajoutez un premier cas pour pouvoir lancer une évaluation.')}
        </p>
      ) : cases !== null && cases.length > 0 ? (
        isDesktop ? (
          <div className="wfev-table-wrap">
            <table className="wfev-table">
              <caption className="wf-sr-only">{t('Cas d’évaluation du jeu {name}', { name: set.name })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('Nom du cas')}</th>
                  <th scope="col">{t('Poids')}</th>
                  <th scope="col">{t('État')}</th>
                  <th scope="col">{t('Actions')}</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => (
                  <tr key={c.wfEvalCaseId}>
                    <th scope="row" className="wfev-text wfev-rowhead">
                      {c.label}
                    </th>
                    <td>{c.weight}</td>
                    <td>
                      <StateMark tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? t('Actif') : t('Inactif')}</StateMark>
                    </td>
                    <td>{actions(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="wfev-cards" aria-label={t('Cas d’évaluation')}>
            {cases.map((c) => (
              <li key={c.wfEvalCaseId} className="wf-card wfev-card">
                <div className="wfev-card-head">
                  <h3 className="wfev-h3 wfev-text">{c.label}</h3>
                  <StateMark tone={c.isActive ? 'success' : 'neutral'}>{c.isActive ? t('Actif') : t('Inactif')}</StateMark>
                </div>
                <p className="wf-muted">{t('Poids : {weight}', { weight: c.weight })}</p>
                {actions(c)}
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}
