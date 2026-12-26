'use client';

import { useEffect, useState } from 'react';
import { useT } from '../../../../i18n/LocaleProvider';
import { StateMark } from '../../../../components/StateMark';
import { isWfTriggerEventType, type WfTriggerDto, type WfTriggerEventType } from '@archivage/types';
import { workflowsApi } from '../../../../lib/workflows-api';
import { formatDateTime } from '../../../_lib/format';

/** Libellés des événements déclencheurs (mêmes textes que le catalogue de l'API), traduits par `t()`. */
const EVENT_LABELS: Record<WfTriggerEventType, string> = {
  'mail.arrived': 'Courrier arrivé (enregistré)',
  'document.deposited': 'Document déposé',
  'deadline.reached': 'Échéance atteinte (date butoir d’un courrier)',
  'threshold.crossed': 'Seuil dépassé (métadonnée numérique d’un document)',
};

export interface TriggersSlotProps {
  definitionId: number;
  /** Source des déclencheurs, injectable pour les tests. Par défaut : l'API W3. */
  loader?: (definitionId: number) => Promise<WfTriggerDto[] | null>;
}

/** Liste en lecture seule ; retourne null s'il n'y a rien à montrer. */
export function TriggersView({ triggers }: { triggers: WfTriggerDto[] | null | undefined }) {
  const { t, locale } = useT();
  if (!triggers || triggers.length === 0) return null;
  return (
    <section className="wfp-section" aria-labelledby="wfp-triggers-title">
      <h3 id="wfp-triggers-title" className="wfp-title">
        {t('Déclencheurs')}
      </h3>
      <ul className="wfp-triggers">
        {triggers.map((tr) => (
          <li key={tr.wfTriggerId} className="wfp-trigger">
            <div className="wfp-trigger-head">
              <strong>{tr.name}</strong>
              <StateMark tone={tr.isActive ? 'success' : 'neutral'}>{tr.isActive ? t('Actif') : t('Inactif')}</StateMark>
            </div>
            <div className="wfp-hint">{t('Événement : {type}', {
              type: isWfTriggerEventType(tr.eventType) ? t(EVENT_LABELS[tr.eventType]) : tr.eventType,
            })}</div>
            <div className="wfp-hint">
              {tr.lastFiredAt
                ? t('Dernière activation : {date}', { date: formatDateTime(tr.lastFiredAt, locale) })
                : t('Dernière activation : jamais')}
            </div>
            <div className="wfp-hint">{t('Exécuté en tant qu’utilisateur n° {id}', { id: tr.runAsUserGroupId })}</div>
          </li>
        ))}
      </ul>
      <p className="wfp-hint">{t('La gestion des déclencheurs arrivera prochainement.')}</p>
    </section>
  );
}

/** Emplacement W3 : invisible tant que l'API des déclencheurs n'existe pas ou ne renvoie rien. */
export function TriggersSlot({ definitionId, loader = workflowsApi.listTriggers }: TriggersSlotProps) {
  const { t } = useT();
  const [triggers, setTriggers] = useState<WfTriggerDto[] | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setTriggers(undefined);
    setFailed(false);
    loader(definitionId).then(
      (list) => {
        if (!cancelled) setTriggers(list);
      },
      () => {
        // Erreur autre que 404/403 : discrète, jamais bloquante.
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [definitionId, loader]);

  if (failed) return <p className="wf-muted">{t('Les déclencheurs ne sont pas disponibles pour le moment.')}</p>;
  return <TriggersView triggers={triggers} />;
}
