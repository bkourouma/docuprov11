/**
 * Validation du formulaire « Cycle de vie » : durée de conformité et DUA sont obligatoires. Un
 * champ vidé reste vide (`null`) et bloque l'enregistrement, au lieu de devenir un 0 silencieux
 * (0 = « immédiat », ce qui changerait la conformité du type).
 */
export interface LifeCycleDraft {
  documentTypeId: number | null;
  complianceLifespanYears: number | null;
  usefulnessLifespanYears: number | null;
}

export interface LifeCycleErrors {
  documentType?: string;
  compliance?: string;
  usefulness?: string;
}

export const LIFE_CYCLE_MESSAGES = {
  documentType: 'Choisissez un type de document.',
  compliance: 'Indiquez la durée de conformité (0 pour un effet immédiat).',
  usefulness: 'Indiquez la durée d’utilité administrative (0 pour un effet immédiat).',
} as const;

const isMissing = (v: number | null | undefined): boolean => v == null || Number.isNaN(v);

export function validateLifeCycle(d: LifeCycleDraft): LifeCycleErrors {
  const errors: LifeCycleErrors = {};
  if (d.documentTypeId == null) errors.documentType = LIFE_CYCLE_MESSAGES.documentType;
  if (isMissing(d.complianceLifespanYears)) errors.compliance = LIFE_CYCLE_MESSAGES.compliance;
  if (isMissing(d.usefulnessLifespanYears)) errors.usefulness = LIFE_CYCLE_MESSAGES.usefulness;
  return errors;
}

/** Pourquoi « Enregistrer » est grisé (première raison, dans l'ordre des champs), sinon `null`. */
export function saveBlockReason(errors: LifeCycleErrors): string | null {
  return errors.documentType ?? errors.compliance ?? errors.usefulness ?? null;
}
