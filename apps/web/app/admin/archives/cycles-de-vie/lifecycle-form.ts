import { createTranslator } from '../../../i18n/translate';
import type { TFunction } from '../../../i18n/types';

/** Traducteur par défaut : le texte français tel quel (les appelants sans i18n et les tests). */
const frT: TFunction = createTranslator('fr').t;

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

/** Littéraux français = clés du dictionnaire ; la traduction se fait à l'affichage (`t(...)`). */
export const LIFE_CYCLE_MESSAGES = {
  documentType: 'Choisissez un type de document.',
  compliance: 'Indiquez la durée de conformité (0 pour un effet immédiat).',
  usefulness: 'Indiquez la durée d’utilité administrative (0 pour un effet immédiat).',
} as const;

/**
 * Lecture de la saisie d'une durée : la virgule (latine ou arabe) comme le point séparent les
 * décimales, quelle que soit la langue. Le texte reste un texte : vide, il reste vide (jamais 0).
 */
export function parseYearsInput(input: string | undefined): string {
  return (input ?? '').replace(/[,\u066B]/g, '.').replace(/[^\d.-]+/g, '');
}

/**
 * Années → mois envoyés au serveur. Les années sont entières : une décimale encore en cours de
 * saisie est arrondie comme le fait le champ à sa sortie (2,5 → 3).
 */
export function yearsToMonths(years: number): number {
  return Math.round(years) * 12;
}

const isMissing = (v: number | null | undefined): boolean => v == null || Number.isNaN(v);

export function validateLifeCycle(d: LifeCycleDraft, t: TFunction = frT): LifeCycleErrors {
  const errors: LifeCycleErrors = {};
  if (d.documentTypeId == null) errors.documentType = t(LIFE_CYCLE_MESSAGES.documentType);
  if (isMissing(d.complianceLifespanYears)) errors.compliance = t(LIFE_CYCLE_MESSAGES.compliance);
  if (isMissing(d.usefulnessLifespanYears)) errors.usefulness = t(LIFE_CYCLE_MESSAGES.usefulness);
  return errors;
}

/** Pourquoi « Enregistrer » est grisé (première raison, dans l'ordre des champs), sinon `null`. */
export function saveBlockReason(errors: LifeCycleErrors): string | null {
  return errors.documentType ?? errors.compliance ?? errors.usefulness ?? null;
}
