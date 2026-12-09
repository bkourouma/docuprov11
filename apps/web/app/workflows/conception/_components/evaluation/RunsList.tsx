'use client';

import type { WfEvalRunDto } from '@archivage/types';
import { useT } from '../../../../i18n/LocaleProvider';
import { StateMark, type MarkTone } from '../../../../components/StateMark';
import { formatDateTime } from '../../../_lib/format';
import { evalRunVerdict, formatAccuracy, perCaseResults, type VerdictTone } from '../../../_lib/eval-logic';
import { formatCost } from './evaluation-view-logic';

const VERDICT_TONE: Record<VerdictTone, MarkTone> = { success: 'success', error: 'danger', info: 'brand', warning: 'warning' };

export interface RunsListProps {
  runs: readonly WfEvalRunDto[];
  /** Libellés des cas par identifiant. */
  caseLabels: ReadonlyMap<number, string>;
  /** Tableau (grand écran) ou cartes (sous 768 px). */
  layout: 'table' | 'cards';
}

function CaseDetails({ run, caseLabels }: { run: WfEvalRunDto; caseLabels: ReadonlyMap<number, string> }) {
  const { t } = useT();
  const results = perCaseResults(run.results);
  if (results.length === 0) return <span className="wf-muted">{t('Pas de détail par cas.')}</span>;
  return (
    <details className="wfev-details">
      <summary>{t('Détail par cas ({count})', { count: results.length })}</summary>
      <ul className="wfev-case-results">
        {results.map((r, i) => {
          const name = (r.caseId !== undefined ? caseLabels.get(r.caseId) : undefined) ?? r.label ?? (r.caseId !== undefined ? t('Cas n° {n}', { n: r.caseId }) : t('Cas {n}', { n: i + 1 }));
          return (
            <li key={`${r.caseId ?? 'x'}-${i}`}>
              <span className="wfev-text">{name}</span> : <strong>{r.passed ? t('Réussi') : t('Échoué')}</strong>
              {r.reason ? <span className="wfev-text"> ({r.reason})</span> : null}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

function Verdict({ run }: { run: WfEvalRunDto }) {
  const { t, locale } = useT();
  const v = evalRunVerdict(run, t, locale);
  return (
    <div>
      <StateMark tone={VERDICT_TONE[v.tone]} spinning={v.tone === 'info'}>
        {v.label}
      </StateMark>
      <span className="wfev-text wfev-verdict-detail">{v.detail}</span>
    </div>
  );
}

function RunError({ run }: { run: WfEvalRunDto }) {
  const { t } = useT();
  if (!run.errorMessage || run.errorMessage.trim() === '') return null;
  // Texte brut : jamais de HTML.
  return <p className="wfev-text wfev-run-error">{t('Message d’erreur : {message}', { message: run.errorMessage })}</p>;
}

/** Historique des runs : tableau avec en-têtes, ou cartes. Tout texte venant de l'API est affiché en texte brut. */
export function RunsList({ runs, caseLabels, layout }: RunsListProps) {
  const { t, locale } = useT();
  if (runs.length === 0) {
    return <p className="wf-muted">{t('Aucune évaluation lancée pour ce jeu.')}</p>;
  }

  if (layout === 'cards') {
    return (
      <ul className="wfev-cards" aria-label={t('Historique des évaluations')}>
        {runs.map((run) => {
          const cost = formatCost(run.costAmount, locale);
          return (
            <li key={run.wfEvalRunId} className="wf-card wfev-card">
              <Verdict run={run} />
              <dl className="wfev-dl">
                <dt>{t('Début')}</dt>
                <dd>{formatDateTime(run.startedAt, locale)}</dd>
                <dt>{t('Précision obtenue')}</dt>
                <dd>{formatAccuracy(run.accuracy, locale)}</dd>
                <dt>{t('Précision requise')}</dt>
                <dd>{formatAccuracy(run.requiredAccuracy, locale)}</dd>
                {cost && (
                  <>
                    <dt>{t('Coût')}</dt>
                    <dd>{cost}</dd>
                  </>
                )}
              </dl>
              <RunError run={run} />
              <CaseDetails run={run} caseLabels={caseLabels} />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="wfev-table-wrap">
      <table className="wfev-table">
        <caption className="wf-sr-only">{t('Historique des évaluations, du plus récent au plus ancien')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('Début')}</th>
            <th scope="col">{t('Verdict')}</th>
            <th scope="col">{t('Précision obtenue')}</th>
            <th scope="col">{t('Précision requise')}</th>
            <th scope="col">{t('Coût')}</th>
            <th scope="col">{t('Détail')}</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((run) => (
            <tr key={run.wfEvalRunId}>
              <td>{formatDateTime(run.startedAt, locale)}</td>
              <td>
                <Verdict run={run} />
                <RunError run={run} />
              </td>
              <td>{formatAccuracy(run.accuracy, locale)}</td>
              <td>{formatAccuracy(run.requiredAccuracy, locale)}</td>
              <td>{formatCost(run.costAmount, locale) ?? '—'}</td>
              <td>
                <CaseDetails run={run} caseLabels={caseLabels} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
