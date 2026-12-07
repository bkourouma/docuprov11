'use client';

import type { WfTaskTypeKey } from '@archivage/types';
import { icons, iconDefaults, type LucideIcon } from '../../../../theme/icons';

/** Une icône par type d'étape (registre `theme/icons`, mêmes réglages de trait que le reste de l'application). */
const STEP_ICONS: Record<WfTaskTypeKey, LucideIcon> = {
  formulaire: icons.stepForm,
  generation: icons.stepGeneration,
  checklist: icons.stepChecklist,
  affectation: icons.stepAssignment,
  validation: icons.stepValidation,
  decision: icons.stepDecision,
  agent: icons.stepAgent,
};

export function StepTypeIcon({ type, size = iconDefaults.size }: { type: string; size?: number }) {
  const Icon = (STEP_ICONS as Record<string, LucideIcon | undefined>)[type] ?? icons.stepForm;
  // Décoratif : le libellé du type est toujours écrit à côté.
  return <Icon size={size} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" focusable="false" />;
}
