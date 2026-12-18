'use client';

import { Popconfirm, Switch } from 'antd';
import { useT } from '../../../../i18n/LocaleProvider';
import { StateMark } from '../../../../components/StateMark';

export interface LowRiskToggleProps {
  isLowRisk: boolean;
  /** L'utilisateur est administrateur : seul à pouvoir marquer un workflow à faible risque. */
  canMark: boolean;
  /** Appel serveur en cours. */
  busy: boolean;
  /** Une étape agent autonome existe : le serveur refuse de retirer le faible risque. */
  hasAutonomousStep: boolean;
  onChange(next: boolean): void;
}

export function LowRiskToggle({ isLowRisk, canMark, busy, hasAutonomousStep, onChange }: LowRiskToggleProps) {
  const { t } = useT();
  if (!canMark) {
    return (
      <div className="wfp-lowrisk">
        <StateMark tone={isLowRisk ? 'success' : 'neutral'}>{isLowRisk ? t('Faible risque : oui') : t('Faible risque : non')}</StateMark>
        <span className="wfp-hint">{t('Réservé aux administrateurs.')}</span>
      </div>
    );
  }

  const blocked = isLowRisk && hasAutonomousStep;
  const next = !isLowRisk;

  return (
    <div className="wfp-lowrisk">
      <div className="wfp-switch-row">
        <Popconfirm
          title={next ? t('Marquer ce workflow à faible risque ?') : t('Retirer le faible risque ?')}
          description={
            next
              ? t('Les étapes agent pourront alors être autonomes, sous réserve d’une évaluation réussie.')
              : t('Les étapes agent ne pourront plus être autonomes.')
          }
          okText={t('Confirmer')}
          cancelText={t('Annuler')}
          disabled={busy || blocked}
          onConfirm={() => onChange(next)}
        >
          <Switch
            id="wfp-lowrisk-switch"
            checked={isLowRisk}
            loading={busy}
            disabled={busy || blocked}
            aria-describedby="wfp-lowrisk-help"
          />
        </Popconfirm>
        <label htmlFor="wfp-lowrisk-switch">{t('Workflow à faible risque')}</label>
      </div>
      <div id="wfp-lowrisk-help" className="wfp-hint">
        {blocked
          ? t('Impossible à retirer tant qu’une étape agent est autonome : changez d’abord son niveau d’autonomie.')
          : t('Un workflow à faible risque peut contenir des étapes agent autonomes. Seul un administrateur peut le décider.')}
      </div>
    </div>
  );
}
