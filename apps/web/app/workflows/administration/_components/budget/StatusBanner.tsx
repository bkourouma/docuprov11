import { GED_AI_MODE_LABELS, type GedAiMode, type WfBudgetDto } from '@archivage/types';
import { icons, iconDefaults } from '../../../../theme/icons';
import { useT } from '../../../../i18n/LocaleProvider';
import { statusSummary } from '../../../_lib/budget-logic';
import { formatDateTime } from '../../../_lib/format';
import { stopAuthorText } from './budget-view-logic';

interface StatusLike {
  aiEnabled: boolean;
  aiMode: number;
  emergencyStopGlobal: boolean;
}
interface OverviewLike {
  global: WfBudgetDto;
  workflows: WfBudgetDto[];
}

/** Bandeau d'état : IA, arrêt d'urgence global, workflows à l'arrêt. Alerte visible si l'arrêt global est actif. */
export function StatusBanner({ status, overview }: { status: StatusLike | null; overview: OverviewLike | null }) {
  const { t, tn, locale } = useT();
  const summary = statusSummary(status, overview, t, tn);
  const globalStop = status?.emergencyStopGlobal === true || overview?.global.emergencyStop === true;
  const stopped = overview ? overview.workflows.filter((w) => w.emergencyStop).length : 0;
  const AlertGlyph = icons.alert;
  const InfoGlyph = status?.aiEnabled === false ? icons.lock : icons.check;
  const g = overview?.global;

  return (
    <section className="wfq-status" aria-labelledby="wfq-status-title">
      <h2 id="wfq-status-title" className="wfq-h2">
        {t('État des agents')}
      </h2>
      {globalStop && (
        <div className="wfq-alert-stop" role="alert">
          <AlertGlyph size={22} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
          <div>
            <p className="wfq-alert-title">{t('Arrêt d’urgence global actif : aucun agent ne fonctionne.')}</p>
            <p>
              {t('Activé par {author}, le {date}.', {
                author: stopAuthorText(g?.emergencyStopBy, t),
                date: formatDateTime(g?.emergencyStopAt, locale),
              })}{' '}
              {g?.emergencyStopReason ? t('Motif : {reason}', { reason: g.emergencyStopReason }) : t('Aucun motif indiqué.')}
            </p>
          </div>
        </div>
      )}
      <p className="wfq-summary">
        <InfoGlyph size={16} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" /> {summary}
      </p>
      {status && (
        <ul className="wfq-chips">
          <li>
            {t('{state} (mode : {mode})', {
              state: status.aiEnabled ? t('IA active') : t('IA désactivée'),
              mode: GED_AI_MODE_LABELS[status.aiMode as GedAiMode] ? t(GED_AI_MODE_LABELS[status.aiMode as GedAiMode]) : t('inconnu'),
            })}
          </li>
          <li>{globalStop ? t('Arrêt global : actif') : t('Arrêt global : inactif')}</li>
          <li>{overview ? t('Workflows à l’arrêt : {count}', { count: stopped }) : t('Workflows à l’arrêt : inconnu')}</li>
        </ul>
      )}
    </section>
  );
}
