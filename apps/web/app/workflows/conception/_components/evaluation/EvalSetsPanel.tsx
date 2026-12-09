'use client';

import { Alert, Button } from 'antd';
import { useT } from '../../../../i18n/LocaleProvider';
import type { WfEvalSetDto } from '@archivage/types';
import { WF_EVAL_ACCURACY_FLOOR } from '@archivage/types';
import { LoadFailure } from '../../../../components/LoadFailure';
import { StateMark } from '../../../../components/StateMark';
import { formatAccuracy } from '../../../_lib/eval-logic';

export interface EvalSetsPanelProps {
  /** Jeux de l'étape ou sans étape. */
  sets: readonly WfEvalSetDto[];
  loading: boolean;
  error: string | null;
  stepKey: string;
  selectedSetId: number | null;
  linkedSetId: number | null;
  /** Identifiant du jeu dont le lien est en cours d'écriture (0 = délier). */
  linkBusy: number | null;
  linkError: string | null;
  onSelect: (setId: number) => void;
  onCreate: () => void;
  onEdit: (set: WfEvalSetDto) => void;
  onLink: (set: WfEvalSetDto) => void;
  onUnlink: () => void;
  onRetry: () => void;
}

/** Liste des jeux d'évaluation de l'étape : sélection, création, modification, lien à l'étape. */
export function EvalSetsPanel(props: EvalSetsPanelProps) {
  const { sets, loading, error, stepKey, selectedSetId, linkedSetId, linkBusy, linkError } = props;
  const { t, locale } = useT();
  return (
    <section className="wfev-panel" aria-labelledby="wfev-sets-title">
      <div className="wfev-panel-head">
        <h2 id="wfev-sets-title" className="wfev-h2">
          {t('Jeux d’évaluation')}
        </h2>
        <Button onClick={props.onCreate}>{t('Nouveau jeu d’évaluation')}</Button>
      </div>
      <p className="wf-muted">
        {t(
          'Un jeu regroupe des cas de test. Le jeu lié à l’étape « {step} » est celui qui compte pour l’éligibilité à l’autonomie. Précision minimale : {floor} au moins.',
          { step: stepKey, floor: formatAccuracy(WF_EVAL_ACCURACY_FLOOR, locale) },
        )}
      </p>

      {error && <LoadFailure variant="inline" title={error} onRetry={props.onRetry} />}
      {linkError && <Alert type="error" showIcon role="alert" message={linkError} style={{ marginBottom: 12 }} />}

      {loading ? (
        <p className="wf-muted">{t('Chargement des jeux…')}</p>
      ) : sets.length === 0 && error ? null : sets.length === 0 ? (
        <p className="wf-muted">{t('Aucun jeu pour cette étape. Créez-en un, puis ajoutez des cas.')}</p>
      ) : (
        <ul className="wfev-cards" aria-label={t('Jeux d’évaluation de l’étape')}>
          {sets.map((s) => {
            const linked = s.wfEvalSetId === linkedSetId;
            const selected = s.wfEvalSetId === selectedSetId;
            const busy = linkBusy !== null;
            return (
              <li key={s.wfEvalSetId} className={`wf-card wfev-card${selected ? ' wfev-card--selected' : ''}`}>
                <div className="wfev-card-head">
                  <h3 className="wfev-h3 wfev-set-name">{s.name}</h3>
                  <span className="wfev-tags">
                    {selected && <StateMark tone="brand">{t('Sélectionné')}</StateMark>}
                    {linked && <StateMark tone="success">{t('Lié à l’étape {step}', { step: stepKey })}</StateMark>}
                    <StateMark tone={s.isActive ? 'success' : 'neutral'}>{s.isActive ? t('Actif') : t('Désactivé')}</StateMark>
                    <span className="wf-muted">{s.stepKey ? t('Étape {step}', { step: s.stepKey }) : t('Jeu général du workflow')}</span>
                  </span>
                </div>
                {s.description ? <p className="wfev-text">{s.description}</p> : null}
                <p className="wf-muted">{t('Précision minimale requise : {accuracy}', { accuracy: formatAccuracy(s.minAccuracy, locale) })}</p>
                <div className="wfev-actions">
                  <Button
                    onClick={() => props.onSelect(s.wfEvalSetId)}
                    aria-pressed={selected}
                    aria-label={t('Afficher les cas et les évaluations du jeu {name}', { name: s.name })}
                    disabled={selected}
                  >
                    {selected ? t('Jeu affiché') : t('Afficher ce jeu')}
                  </Button>
                  <Button onClick={() => props.onEdit(s)} aria-label={t('Modifier le jeu {name}', { name: s.name })}>
                    {t('Modifier')}
                  </Button>
                  {linked ? (
                    <Button
                      onClick={props.onUnlink}
                      loading={busy}
                      disabled={busy}
                      aria-label={t('Délier le jeu {name} de l’étape {step}', { name: s.name, step: stepKey })}
                    >
                      {t('Délier de l’étape')}
                    </Button>
                  ) : (
                    <Button
                      type={linkedSetId === null ? 'primary' : 'default'}
                      onClick={() => props.onLink(s)}
                      loading={linkBusy === s.wfEvalSetId}
                      disabled={busy}
                      aria-label={t('Lier le jeu {name} à l’étape {step}', { name: s.name, step: stepKey })}
                    >
                      {t('Lier à cette étape')}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
