'use client';

import {
  GOVERNANCE_KINDS,
  type GovernanceDashboard,
  type GovernanceKind,
} from '@archivage/types';
import { LoadFailure } from '../../components/LoadFailure';
import { StatTile } from '../../components/StatTile';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize } from '../../theme/tokens';
import { kindLabel } from './labels';

/**
 * Synthèse : une tuile par nature (cliquable = filtre de la liste) et une tuile d'information
 * sur les groupes de doublons. Chaque tuile cliquable est un vrai bouton à `aria-pressed` portant
 * un aria-label complet : les chiffres sont lisibles par un lecteur d'écran, et l'état « filtre
 * actif » est écrit, pas seulement coloré.
 *
 * Si la synthèse n'a pas pu être lue (`failed`), les tuiles laissent la place à un échec compact
 * avec « Réessayer » : jamais de squelette sans fin ni de zéros trompeurs.
 */
export function SummaryCards({
  dashboard,
  failed,
  onRetry,
  activeKind,
  onToggleKind,
}: {
  dashboard: GovernanceDashboard | null;
  /** La dernière lecture de la synthèse a échoué (hors accès refusé). */
  failed: boolean;
  onRetry: () => void | Promise<void>;
  activeKind: GovernanceKind | undefined;
  onToggleKind: (kind: GovernanceKind) => void;
}) {
  const { t, tn, format } = useT();
  const Check = icons.check;

  if (!dashboard && failed) {
    return (
      <div className="gov-cards-failure">
        <LoadFailure compact title={t('La synthèse n’a pas pu être chargée.')} onRetry={onRetry} />
      </div>
    );
  }

  if (!dashboard) {
    return (
      <div className="gov-cards" aria-busy="true">
        {GOVERNANCE_KINDS.map((k) => (
          <StatTile key={k} tone="ink" label={kindLabel(k, t)} value={null} loading />
        ))}
        <StatTile tone="ink" icon="archive" label={t('Groupes de doublons ouverts')} value={null} loading />
      </div>
    );
  }

  return (
    <>
      {failed && <LoadFailure variant="inline" onRetry={onRetry} />}
      <div className="gov-cards" role="group" aria-label={t('Synthèse des propositions')}>
        {GOVERNANCE_KINDS.map((kind) => {
          const c = dashboard.byKind[kind];
          const active = activeKind === kind;
          const label = kindLabel(kind, t);
          const validated = tn(c.validee, '{count} validée', '{count} validées');
          const rejected = tn(c.rejetee, '{count} rejetée', '{count} rejetées');
          return (
            <button
              key={kind}
              type="button"
              className="gov-card"
              aria-pressed={active}
              aria-label={t('{label} : {pending} en attente, {validated}, {rejected}. {state}', {
                label,
                pending: format.number(c.proposee),
                validated,
                rejected,
                state: active
                  ? t('Filtre actif, activer pour le retirer.')
                  : t('Activer pour filtrer la liste.'),
              })}
              onClick={() => onToggleKind(kind)}
            >
              <StatTile
                tone="ink"
                label={label}
                value={c.proposee}
                suffix={t('en attente')}
                hint={
                  <>
                    {validated} · {rejected}
                    {active && (
                      <span className="gov-card-active">
                        <Check size={fontSize.base} aria-hidden="true" /> {t('Filtre actif')}
                      </span>
                    )}
                  </>
                }
              />
            </button>
          );
        })}
        <div
          className="gov-card-static"
          role="group"
          aria-label={t('Groupes de doublons ouverts : {count}', { count: format.number(dashboard.openDuplicateGroups) })}
        >
          <StatTile
            tone="ink"
            icon="archive"
            label={t('Groupes de doublons ouverts')}
            value={dashboard.openDuplicateGroups}
            suffix={tn(dashboard.openDuplicateGroups, 'groupe', 'groupes')}
            hint={t('Un original et ses copies proposées')}
          />
        </div>
      </div>
    </>
  );
}
