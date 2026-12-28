import { Alert } from 'antd';
import type { WfInboxItemDto } from '@archivage/types';
import { useT } from '../../../i18n/LocaleProvider';
import { formatConfidence } from '../../_lib/format';
import { agentEnvelope, describeSources, prettyJson, proposalText } from '../../_lib/inbox-logic';

type ProposalItem = Pick<WfInboxItemDto, 'explanation' | 'proposal' | 'sources' | 'confidence'>;

/**
 * Explication d'une proposition d'agent (élément de boîte de nature « validation d'agent »).
 *
 * Tout ce qui vient de l'agent est du TEXTE BRUT (React échappe : aucun `dangerouslySetInnerHTML`, aucun
 * lien cliquable, y compris dans les sources). Le composant n'a ni état ni effet : il se rend aussi côté
 * serveur et se teste avec `renderToStaticMarkup`.
 */
export function AgentProposalPanel({ item }: { item: ProposalItem }) {
  const { t, locale } = useT();
  const explanation = typeof item.explanation === 'string' && item.explanation.trim() !== '' ? item.explanation : null;
  const text = proposalText(item.proposal);
  const json = text === null ? prettyJson(item.proposal) : '';
  const envelope = text === null ? agentEnvelope(item.proposal, t) : null;
  const hasProposal = text !== null || json !== '';
  const sources = describeSources(item.sources, t);
  const confidence = formatConfidence(item.confidence, locale);

  return (
    <section className="wfb-agent" aria-labelledby="wfb-agent-title">
      <h3 id="wfb-agent-title" className="wfb-agent-title">
        {t('Ce que l’agent propose et pourquoi')}
      </h3>

      {!explanation && !hasProposal ? (
        <p className="wf-muted wfb-agent-empty">
          {t(
            'L’agent n’a fourni ni explication ni proposition lisible. Vous pouvez saisir vous-même le résultat, ou refuser la tâche.',
          )}
        </p>
      ) : (
        <>
          {explanation && (
            <div className="wfb-agent-block">
              <h4 className="wfb-sub">{t('Explication')}</h4>
              <p className="wfb-text">{explanation}</p>
            </div>
          )}
          {hasProposal && (
            <div className="wfb-agent-block">
              <h4 className="wfb-sub">{t('Proposition')}</h4>
              {text !== null ? (
                <p className="wfb-text wfb-proposal">{text}</p>
              ) : envelope ? (
                <>
                  {envelope.suspicion && (
                    <Alert type="warning" showIcon message={t('Suspicion d’injection de consigne signalée')} />
                  )}
                  {envelope.fields.map((f) => (
                    <p key={f.key} className="wfb-text wfb-proposal">
                      {f.key && <strong>{f.key} : </strong>}
                      {f.value}
                    </p>
                  ))}
                  {envelope.actions.length > 0 && (
                    <>
                      <h4 className="wfb-sub">{t('Actions proposées')}</h4>
                      <ul className="wfb-sources">
                        {envelope.actions.map((a, i) => (
                          <li key={`${i}-${a}`}>{a}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  <details>
                    <summary>{t('Détails techniques')}</summary>
                    <pre className="wf-pre">{json}</pre>
                  </details>
                </>
              ) : (
                <pre className="wf-pre">{json}</pre>
              )}
            </div>
          )}
        </>
      )}

      {sources.length > 0 && (
        <div className="wfb-agent-block">
          <h4 className="wfb-sub">{t('Sources')}</h4>
          <ul className="wfb-sources">
            {sources.map((s, i) => (
              <li key={`${i}-${s}`}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="wfb-confidence">
        {confidence ? (
          <span role="img" aria-label={t('Confiance : {value}', { value: confidence })}>
            {t('Confiance :')} <strong>{confidence}</strong>
          </span>
        ) : (
          <span className="wf-muted">{t('Confiance : non indiquée')}</span>
        )}
      </p>

      <Alert
        type="info"
        showIcon
        message={t('Cette proposition n’a aucun effet tant que vous ne l’avez pas acceptée.')}
      />
    </section>
  );
}
