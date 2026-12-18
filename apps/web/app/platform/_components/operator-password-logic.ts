import { ApiError } from '../../lib/api';
import type { TFunction } from '../../i18n/types';

/** Bornes du nouveau mot de passe d'un exploitant (identiques à celles de l'API). */
export const OPERATOR_PWD_MIN = 12;
export const OPERATOR_PWD_MAX = 72;

export interface OperatorPasswordForm {
  current: string;
  next: string;
  confirm: string;
}

export interface OperatorPasswordErrors {
  current: string | null;
  next: string | null;
  confirm: string | null;
}

/** Validation côté écran ; l'API reste juge. Aucun champ n'est jamais écrit dans un stockage. */
export function validateOperatorPassword(form: OperatorPasswordForm, t: TFunction): OperatorPasswordErrors {
  const length = [...form.next].length;
  return {
    current: form.current === '' ? t('Saisissez votre mot de passe actuel.') : null,
    next:
      length < OPERATOR_PWD_MIN || length > OPERATOR_PWD_MAX
        ? t('Le nouveau mot de passe doit comporter de {min} à {max} caractères.', {
            min: OPERATOR_PWD_MIN,
            max: OPERATOR_PWD_MAX,
          })
        : form.next === form.current
          ? t('Le nouveau mot de passe doit être différent de l’actuel.')
          : null,
    confirm: form.confirm !== form.next ? t('La confirmation ne correspond pas.') : null,
  };
}

export function hasOperatorPasswordErrors(e: OperatorPasswordErrors): boolean {
  return e.current !== null || e.next !== null || e.confirm !== null;
}

/**
 * Message d'une erreur de changement de mot de passe : un 400 sans code = mot de passe actuel
 * refusé (ou nouveau mot de passe hors bornes, déjà contrôlé avant l'envoi). Jamais d'autre détail.
 */
export function operatorPasswordErrorText(e: unknown, t: TFunction): string {
  if (e instanceof ApiError) {
    if (e.status === 400) return t('Le mot de passe actuel est incorrect ou le nouveau mot de passe est refusé.');
    if (e.status === 429) return t('Trop de demandes en peu de temps. Patientez quelques instants puis réessayez.');
    if (e.status === 0 || e.status >= 500) return t('Le service est momentanément indisponible. Réessayez dans un instant.');
  }
  return t('Changement du mot de passe impossible.');
}
