import type { ReactNode } from 'react';
import type { WfBudgetDto } from '@archivage/types';
import { icons, iconDefaults } from '../../../../theme/icons';
import {
  consumptionLevel,
  formatAmount,
  formatTokens,
  periodKindLabel,
  type ConsumptionLevelKey,
} from '../../../_lib/budget-logic';
import { formatDateTime } from '../../../_lib/format';
import { progressPercent, progressText, stopAuthorText, thresholdToPercentText, TOKEN_HELP } from './budget-view-logic';

const LEVEL_WORD: Record<ConsumptionLevelKey, string> = { ok: 'ok', attention: 'attention', depasse: 'dépassé' };

/**
 * Carte de consommation d'une ligne de budget (globale ou d'un workflow).
 * Sans état ni effet (rendu statique testable). Tout texte venant de l'API (motif d'arrêt) est du texte brut.
 * Le niveau n'est jamais porté par la couleur seule : mot + icône + pourcentage écrit.
 */
export function ConsumptionCard({
  budget,
  title,
  headingId,
  actions,
  explainTokens = false,
}: {
  budget: WfBudgetDto;
  title: string;
  headingId: string;
  actions?: ReactNode;
  /** Ajoute l’aide « jeton » sous la ligne des jetons (à la première carte de l’écran seulement). */
  explainTokens?: boolean;
}) {
  const lvl = consumptionLevel(budget);
  const hasCap = budget.capAmount !== null;
  const bar = progressPercent(lvl.ratio);
  const text = progressText(lvl.ratio);
  const Glyph = lvl.level === 'ok' ? icons.check : icons.alert;
  const thresholdPct = thresholdToPercentText(budget.alertThreshold);

  return (
    <article className={`wfq-card wfq-level-${lvl.level}`} aria-labelledby={headingId} data-level={lvl.level}>
      <header className="wfq-card-head">
        <h3 id={headingId} className="wfq-card-title">
          {title}
        </h3>
        <span className={`wfq-badge wfq-badge-${lvl.level}`}>
          <Glyph size={14} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
          <span>
            {hasCap ? `Niveau ${LEVEL_WORD[lvl.level]} : ` : ''}
            {lvl.label}
          </span>
        </span>
      </header>

      {budget.emergencyStop && (
        <p className="wfq-stop-flag" role="status">
          <strong>Arrêt d’urgence actif.</strong> Par {stopAuthorText(budget.emergencyStopBy)}, le{' '}
          {formatDateTime(budget.emergencyStopAt)}.
          {budget.emergencyStopReason ? <> Motif : {budget.emergencyStopReason}</> : <> Aucun motif indiqué.</>}
        </p>
      )}

      {hasCap ? (
        <div className="wfq-progress-block">
          <div
            className="wfq-progress"
            role="progressbar"
            aria-label={`Consommation du plafond : ${title}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={bar}
            aria-valuetext={text}
          >
            <div className={`wfq-progress-fill wfq-fill-${lvl.level}`} style={{ width: `${bar}%` }} />
          </div>
          <p className="wfq-progress-text">{text}</p>
        </div>
      ) : (
        <p className="wfq-progress-text">Aucun plafond défini : la consommation n’est pas limitée.</p>
      )}

      <dl className="wfq-facts">
        <div>
          <dt>Plafond</dt>
          <dd>{hasCap ? formatAmount(budget.capAmount, budget.currency) : 'Aucun plafond'}</dd>
        </div>
        <div>
          <dt>Consommé</dt>
          <dd>{formatAmount(budget.consumedAmount, budget.currency)}</dd>
        </div>
        <div>
          <dt>Jetons consommés</dt>
          <dd>{formatTokens(budget.consumedTokens)}</dd>
          {explainTokens && <dd className="wfq-help">{TOKEN_HELP}</dd>}
        </div>
        <div>
          <dt>Période</dt>
          <dd>{periodKindLabel(budget.periodKind)}</dd>
        </div>
        <div>
          <dt>Seuil d’alerte (indicatif)</dt>
          <dd>{thresholdPct === '' ? '—' : `${thresholdPct} %`}</dd>
        </div>
        <div>
          <dt>Devise</dt>
          <dd>{budget.currency}</dd>
        </div>
      </dl>

      {actions && <div className="wfq-actions">{actions}</div>}
    </article>
  );
}
