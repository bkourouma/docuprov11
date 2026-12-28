'use client';

import { useMemo, useState } from 'react';
import { Radio, Switch } from 'antd';
import { WF_AUTONOMY_LEVEL_LABELS, type WfEventLogDto } from '@archivage/types';
import { icons, iconDefaults } from '../../../theme/icons';
import { useT } from '../../../i18n/LocaleProvider';
import { asText, formatConfidence, formatDateTime } from '../../_lib/format';
import {
  eventFamilies,
  describeEvent,
  inSentence,
  userLabel,
  filterEvents,
  orderEvents,
  readDecisionSummary,
  type EventFamilyFilter,
  localizedExplanation,
} from '../../_lib/instances-logic';
import type { WfActorLabels } from '../../../lib/workflows-api';

/**
 * Journal lisible : une ligne = QUI / QUOI / QUAND, plus les détails présents (confiance, valideur, autonomie,
 * modèle, explication, étape). Tout est rendu en texte brut (React échappe) ; aucun JSON n'est affiché.
 */
export function EventJournal({
  events,
  selfUserGroupId,
  stepNames,
  names,
}: {
  events: WfEventLogDto[];
  selfUserGroupId?: number | null;
  stepNames?: ReadonlyMap<string, string>;
  names?: WfActorLabels;
}) {
  const { t, tn, locale } = useT();
  const [family, setFamily] = useState<EventFamilyFilter>('all');
  const [newestFirst, setNewestFirst] = useState(false);

  const shown = useMemo(() => orderEvents(filterEvents(events, family), newestFirst), [events, family, newestFirst]);
  const Sparkle = icons.sparkle;
  const Cog = icons.settings;

  return (
    <div>
      <div className="wfi-filters">
        <Radio.Group
          aria-label={t('Filtrer le journal par famille d’événements')}
          optionType="button"
          buttonStyle="solid"
          value={family}
          onChange={(e) => setFamily(e.target.value as EventFamilyFilter)}
          options={eventFamilies(t).map((f) => ({ value: f.key, label: f.label }))}
        />
        <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
          <Switch checked={newestFirst} onChange={setNewestFirst} />
          {t('Plus récent d’abord')}
        </label>
      </div>

      <p className="wf-muted" aria-live="polite">
        {tn(shown.length, '{count} événement affiché sur {total}.', '{count} événements affichés sur {total}.', {
          total: events.length,
        })}
      </p>

      {shown.length === 0 ? (
        <p className="wf-muted">{t('Aucun événement dans cette famille.')}</p>
      ) : (
        <ol className="wfi-journal" aria-label={t('Journal des événements')}>
          {shown.map((e) => {
            const d = describeEvent(e, selfUserGroupId, t, names);
            const confidence = formatConfidence(e.confidence, locale);
            const rawExplanation = asText(e.explanation);
            const explanation = rawExplanation ? localizedExplanation(rawExplanation, e.decision, t) : null;
            const model = asText(e.model);
            const decisionLines = readDecisionSummary(e.decision, t);
            const isAgent = e.actorKind === 2;
            const details: Array<[string, string]> = [];
            if (e.stepKey) details.push([t('Étape'), stepNames?.get(e.stepKey) ?? e.stepKey]);
            if (confidence) details.push([t('Confiance'), confidence]);
            if (e.autonomyLevel !== null && e.autonomyLevel !== undefined) {
              details.push([
                t('Autonomie'),
                WF_AUTONOMY_LEVEL_LABELS[e.autonomyLevel] ? t(WF_AUTONOMY_LEVEL_LABELS[e.autonomyLevel]) : t('Niveau {n}', { n: e.autonomyLevel }),
              ]);
            }
            if (model) details.push([t('Modèle'), model]);
            for (const line of decisionLines) details.push([t('Décision'), line]);
            return (
              <li key={e.wfEventLogId} className={`wfi-event wfi-event-${d.tone}`}>
                <div className="wfi-event-line">
                  <span className="wfi-event-who">
                    {isAgent ? (
                      <Sparkle size={14} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
                    ) : e.actorKind === 0 ? (
                      <Cog size={14} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
                    ) : null}
                    {d.who}
                  </span>
                  <span>{d.what}</span>
                  <time className="wfi-event-time" dateTime={e.occurredAt}>
                    {formatDateTime(e.occurredAt, locale)}
                  </time>
                </div>
                {e.validatedBy != null && (
                  <p className="wfi-event-details" style={{ margin: 0 }}>
                    <span>
                      {e.validatedAt
                        ? t('Validé par {who} le {date}', {
                            who: inSentence(userLabel(e.validatedBy, selfUserGroupId, t, names), t),
                            date: formatDateTime(e.validatedAt, locale),
                          })
                        : t('Validé par {who}', { who: inSentence(userLabel(e.validatedBy, selfUserGroupId, t, names), t) })}
                    </span>
                  </p>
                )}
                {details.length > 0 && (
                  <dl className="wfi-event-details">
                    {details.map(([k, v], i) => (
                      <div key={`${k}-${i}`}>
                        <dt>{t('{label} :', { label: k })}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {explanation && (
                  <p className="wfi-explanation">
                    <strong>{isAgent ? t('Explication de la proposition :') : t('Explication :')} </strong>
                    {explanation}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
