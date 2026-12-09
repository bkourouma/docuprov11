'use client';

import type { ReactNode } from 'react';
import { StateMark, type MarkTone } from '../../components/StateMark';
import { icons } from '../../theme/icons';
import { fontSize } from '../../theme/tokens';
import { useT } from '../../i18n/LocaleProvider';
import { connectorStatusLabel, itemStateLabel, runStatusLabel } from './connector-text';
import {
  GedSourceConnectorStatus,
  GedSourceItemState,
  GedSyncRunStatus,
} from '../../lib/connecteurs';

/**
 * Marques d'état des connecteurs (`StateMark`) : le sens est porté par le libellé et, pour un
 * problème, par un glyphe (jamais par la seule couleur). Le rouge reste réservé au problème.
 */
const glyph = (name: 'alert' | 'check' | 'delete'): ReactNode => {
  const Glyph = icons[name];
  return <Glyph size={fontSize.xs} aria-hidden style={{ flex: 'none' }} />;
};

interface Mark {
  tone: MarkTone;
  icon?: 'alert' | 'check' | 'delete';
}

const STATUS_MARK: Record<GedSourceConnectorStatus, Mark> = {
  [GedSourceConnectorStatus.Inactif]: { tone: 'neutral' },
  [GedSourceConnectorStatus.Actif]: { tone: 'success' },
  [GedSourceConnectorStatus.Erreur]: { tone: 'danger', icon: 'alert' },
  [GedSourceConnectorStatus.AutorisationExpiree]: { tone: 'warning', icon: 'alert' },
};

export function ConnectorStatusTag({ status }: { status: GedSourceConnectorStatus }) {
  const { t } = useT();
  const m = STATUS_MARK[status];
  return (
    <StateMark tone={m.tone} icon={m.icon ? glyph(m.icon) : undefined}>
      {connectorStatusLabel(status, t)}
    </StateMark>
  );
}

const RUN_MARK: Record<GedSyncRunStatus, Mark> = {
  [GedSyncRunStatus.EnCours]: { tone: 'brand' },
  [GedSyncRunStatus.Reussie]: { tone: 'success' },
  [GedSyncRunStatus.Partielle]: { tone: 'warning' },
  [GedSyncRunStatus.Echouee]: { tone: 'danger', icon: 'alert' },
};

export function RunStatusTag({ status }: { status: GedSyncRunStatus }) {
  const { t } = useT();
  const m = RUN_MARK[status];
  return (
    <StateMark
      tone={m.tone}
      spinning={status === GedSyncRunStatus.EnCours}
      icon={m.icon ? glyph(m.icon) : undefined}
    >
      {runStatusLabel(status, t)}
    </StateMark>
  );
}

/**
 * État « Synchronisation en cours » d'un connecteur (liste et en-tête de la fiche) : même marque
 * que la passe « En cours », avec une infobulle qui dit ce qui se passe.
 */
export function SyncInProgressMark() {
  const { t } = useT();
  return (
    <StateMark
      tone="brand"
      spinning
      title={t('Une synchronisation est en cours. L’état se met à jour tout seul.')}
    >
      {t('Synchronisation en cours')}
    </StateMark>
  );
}

const ITEM_MARK: Record<GedSourceItemState, Mark> = {
  [GedSourceItemState.Decouvert]: { tone: 'neutral' },
  [GedSourceItemState.Copie]: { tone: 'success' },
  [GedSourceItemState.IndexeEnPlace]: { tone: 'info' },
  [GedSourceItemState.ModifieSource]: { tone: 'warning' },
  [GedSourceItemState.SupprimeSource]: { tone: 'danger', icon: 'delete' },
  [GedSourceItemState.Erreur]: { tone: 'danger', icon: 'alert' },
  [GedSourceItemState.Doublon]: { tone: 'neutral' },
};

/** « Supprimé à la source » et « En erreur » portent un glyphe : ce sont les états à ne pas manquer. */
export function ItemStateTag({ state }: { state: GedSourceItemState }) {
  const { t } = useT();
  const m = ITEM_MARK[state];
  return (
    <StateMark tone={m.tone} icon={m.icon ? glyph(m.icon) : undefined}>
      {itemStateLabel(state, t)}
    </StateMark>
  );
}
