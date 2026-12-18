import type { ReactNode } from 'react';
import type { WfBudgetDto } from '@archivage/types';
import { icons, iconDefaults } from '../../../../theme/icons';
import { useT } from '../../../../i18n/LocaleProvider';
import {
  consumptionLevel,
  formatAmount,
  formatTokens,
  periodKindLabel,
} from '../../../_lib/budget-logic';
import { formatNumber } from '../../../../i18n/format';
import { formatDateTime } from '../../../_lib/format';
import { progressPercent, progressText, stopAuthorText, thresholdToPercentText, TOKEN_HELP } from './budget-view-logic';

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
  const { t, locale } = useT();
  const lvl = consumptionLevel(budget, t);
  const hasCap = budget.capAmount !== null;
  const bar = progressPercent(lvl.ratio);
  const text = progressText(lvl.ratio, t, locale);
  const Glyph = lvl.level === 'ok' ? icons.check : icons.alert;
  const thresholdPct = thresholdToPercentText(budget.alertThreshold);
  const thresholdText =
    thresholdPct === ''
      ? '—'
      : t('{n} %', { n: formatNumber(locale, Number(budget.alertThreshold) * 100, { maximumFractionDigits: 2 }) });
  const levelText = !hasCap
    ? lvl.label
    : lvl.level === 'ok'
      ? t('Niveau ok : {label}', { label: lvl.label })
      : lvl.level === 'attention'
        ? t('Niveau attention : {label}', { label: lvl.label })
        : t('Niveau dépassé : {label}', { label: lvl.label });

  return (
    <article className={`wfq-card wfq-level-${lvl.level}`} aria-labelledby={headingId} data-level={lvl.level}>
      <header className="wfq-card-head">
        <h3 id={headingId} className="wfq-card-title">
          {title}
        </h3>
        <span className={`wfq-badge wfq-badge-${lvl.level}`}>
          <Glyph size={14} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
          <span>{levelText}</span>
        </span>
      </header>

      {budget.emergencyStop && (
        <p className="wfq-stop-flag" role="status">
          <strong>{t('Arrêt d’urgence actif.')}</strong>{' '}
          {t('Par {author}, le {date}.', {
            author: stopAuthorText(budget.emergencyStopBy, t),
            date: formatDateTime(budget.emergencyStopAt, locale),
          })}{' '}
          {budget.emergencyStopReason
            ? t('Motif : {reason}', { reason: budget.emergencyStopReason })
            : t('Aucun motif indiqué.')}
        </p>
      )}

      {hasCap ? (
        <div className="wfq-progress-block">
          <div
            className="wfq-progress"
            role="progressbar"
            aria-label={t('Consommation du plafond : {title}', { title })}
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
        <p className="wfq-progress-text">{t('Aucun plafond défini : la consommation n’est pas limitée.')}</p>
      )}

      <dl className="wfq-facts">
        <div>
          <dt>{t('Plafond')}</dt>
          <dd>{hasCap ? formatAmount(budget.capAmount, budget.currency, locale) : t('Aucun plafond')}</dd>
        </div>
        <div>
          <dt>{t('Consommé')}</dt>
          <dd>{formatAmount(budget.consumedAmount, budget.currency, locale)}</dd>
        </div>
        <div>
          <dt>{t('Jetons consommés')}</dt>
          <dd>{formatTokens(budget.consumedTokens, locale)}</dd>
          {explainTokens && <dd className="wfq-help">{t(TOKEN_HELP)}</dd>}
        </div>
        <div>
          <dt>{t('Période')}</dt>
          <dd>{periodKindLabel(budget.periodKind, t)}</dd>
        </div>
        <div>
          <dt>{t('Seuil d’alerte (indicatif)')}</dt>
          <dd>{thresholdText}</dd>
        </div>
        <div>
          <dt>{t('Devise')}</dt>
          <dd>{budget.currency}</dd>
        </div>
      </dl>

      {actions && <div className="wfq-actions">{actions}</div>}
    </article>
  );
}
