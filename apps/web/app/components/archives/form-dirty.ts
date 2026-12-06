import { KEEP_EDITING_LABEL } from '../abandon-labels';

/**
 * Saisie non enregistrée d'un formulaire à champs simples : vrai dès qu'une valeur diffère de
 * celle d'origine (formulaire vide, ou ligne chargée pour modification).
 */
export function isDirty<T extends object>(current: T, baseline: T): boolean {
  const keys = new Set([...Object.keys(current), ...Object.keys(baseline)]) as Set<keyof T>;
  for (const k of keys) {
    if (!Object.is(current[k], baseline[k])) return true;
  }
  return false;
}

/** Texte de la confirmation d'abandon de saisie (libellés décidés pour tout le lot). */
export const ABANDON_PROMPT = {
  title: 'Abandonner la saisie ?',
  content: 'Les valeurs saisies et non enregistrées seront perdues.',
  okText: 'Abandonner',
  cancelText: KEEP_EDITING_LABEL,
} as const;
