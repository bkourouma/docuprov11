/**
 * Logique pure de l'écran des exploitants : état d'un compte, règle « dernier exploitant actif »,
 * validation du formulaire d'ajout (mêmes bornes que le serveur), corps de la requête.
 * Les textes sont des clés françaises traduites par `t()`.
 */
import type { CreateOperatorBody, OperatorItem } from '../../lib/platform-ops-api';
import { validateLogin } from '../_components/platform-logic';

export const OPERATOR_PASSWORD_MIN = 12;
/** bcrypt ne lit que 72 octets : au-delà, la saisie serait tronquée sans le dire. */
export const OPERATOR_PASSWORD_MAX = 72;
export const OPERATOR_NAME_MAX = 50;

export type OperatorState = 'active' | 'removed' | 'disabled';

/**
 * - `active` : exploitant en poste ;
 * - `disabled` : exploitant dont le compte est désactivé (ne compte pas comme actif) ;
 * - `removed` : la qualité d'exploitant a été retirée par la console (réactivable).
 */
export function operatorState(item: Pick<OperatorItem, 'isOperator' | 'isDisabled'>): OperatorState {
  if (!item.isOperator) return 'removed';
  return item.isDisabled ? 'disabled' : 'active';
}

export interface OperatorStateMark {
  tone: 'success' | 'neutral' | 'warning';
  /** Clé française. */
  label: string;
}

export function operatorStateMark(state: OperatorState): OperatorStateMark {
  switch (state) {
    case 'active':
      return { tone: 'success', label: 'Exploitant actif' };
    case 'disabled':
      return { tone: 'warning', label: 'Compte désactivé' };
    default:
      return { tone: 'neutral', label: 'Exploitant désactivé' };
  }
}

/** Nombre d'exploitants actifs (exploitant et compte non désactivé). */
export function activeOperatorCount(items: readonly Pick<OperatorItem, 'isOperator' | 'isDisabled'>[]): number {
  return items.filter((i) => operatorState(i) === 'active').length;
}

/**
 * Règle FR-043 : le dernier exploitant actif ne peut pas être désactivé. Vrai pour un exploitant
 * actif quand la liste n'en montre qu'un seul. (Le serveur reste juge : l'erreur `LAST_OPERATOR`
 * est aussi traduite.)
 */
export function isLastActiveOperator(
  item: Pick<OperatorItem, 'isOperator' | 'isDisabled'>,
  items: readonly Pick<OperatorItem, 'isOperator' | 'isDisabled'>[],
): boolean {
  return operatorState(item) === 'active' && activeOperatorCount(items) <= 1;
}

export type OperatorAction = 'deactivate' | 'reactivate' | null;

export interface OperatorActionPlan {
  action: OperatorAction;
  /** Action offerte mais bloquée : clé française de l'explication, sinon `null`. */
  blockedReason: string | null;
}

export const LAST_OPERATOR_REASON =
  'Dernier exploitant actif : désactivez-le seulement après avoir ajouté ou réactivé un autre exploitant.';

/**
 * Action proposée pour une ligne : désactiver un exploitant actif (bloquée s'il est le dernier) ou
 * un exploitant dont le compte est désactivé ; réactiver un compte dont la qualité a été retirée et
 * qui n'est pas désactivé. Un compte désactivé sans qualité d'exploitant n'offre rien.
 */
export function operatorActionPlan(
  item: Pick<OperatorItem, 'isOperator' | 'isDisabled'>,
  items: readonly Pick<OperatorItem, 'isOperator' | 'isDisabled'>[],
): OperatorActionPlan {
  if (item.isOperator) {
    return { action: 'deactivate', blockedReason: isLastActiveOperator(item, items) ? LAST_OPERATOR_REASON : null };
  }
  if (!item.isDisabled) return { action: 'reactivate', blockedReason: null };
  return { action: null, blockedReason: null };
}

// ---------------------------------------------------------------------------
// Formulaire d'ajout
// ---------------------------------------------------------------------------

export interface OperatorForm {
  login: string;
  firstName: string;
  lastName: string;
  password: string;
}

export type OperatorField = keyof OperatorForm;

export const emptyOperatorForm = (): OperatorForm => ({ login: '', firstName: '', lastName: '', password: '' });

/** Erreurs de saisie par champ (clés françaises) ; objet vide = formulaire valide. */
export function validateOperatorForm(form: OperatorForm): Partial<Record<OperatorField, string>> {
  const errors: Partial<Record<OperatorField, string>> = {};
  const loginError = validateLogin(form.login);
  if (loginError) errors.login = loginError;

  const first = form.firstName.trim();
  if (first === '') errors.firstName = 'Saisissez le prénom.';
  else if (first.length > OPERATOR_NAME_MAX) errors.firstName = 'Le prénom ne peut pas dépasser 50 caractères.';

  const last = form.lastName.trim();
  if (last === '') errors.lastName = 'Saisissez le nom de famille.';
  else if (last.length > OPERATOR_NAME_MAX) errors.lastName = 'Le nom de famille ne peut pas dépasser 50 caractères.';

  // Le mot de passe n'est jamais rogné : il est envoyé tel que saisi.
  if (form.password.length < OPERATOR_PASSWORD_MIN) {
    errors.password = 'Le mot de passe doit contenir au moins 12 caractères.';
  } else if (form.password.length > OPERATOR_PASSWORD_MAX) {
    errors.password = 'Le mot de passe ne peut pas dépasser 72 caractères.';
  }
  return errors;
}

/** Corps de `POST /platform/operators` (champs rognés, mot de passe tel que saisi). */
export function buildOperatorBody(form: OperatorForm): CreateOperatorBody {
  return {
    login: form.login.trim(),
    firstName: form.firstName.trim(),
    lastName: form.lastName.trim(),
    password: form.password,
  };
}

/** `true` si au moins une ligne porte une date de dernière connexion (la colonne n'est alors utile). */
export function hasLastLogin(items: readonly Pick<OperatorItem, 'lastLoginAt'>[]): boolean {
  return items.some((i) => typeof i.lastLoginAt === 'string' && i.lastLoginAt !== '');
}
