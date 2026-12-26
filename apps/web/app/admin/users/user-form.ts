/**
 * Validation pure du formulaire de compte utilisateur (création et modification).
 * Testée dans `user-form.test.ts` ; les messages s’affichent sous chaque champ invalide.
 */

import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/** Traducteur par défaut : français (les littéraux sont les clés du dictionnaire). */
const frT: TFunction = createTranslator('fr').t;

/** Longueur minimale du mot de passe. */
export const PASSWORD_MIN = 6;

/** Validation d’adresse alignée sur `z.string().email()` côté API — refus avant l’aller-retour. */
export const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export interface UserFormValues {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  /** Vrai en modification : un mot de passe vide signifie « ne change pas ». */
  editing: boolean;
  /** Adresse facultative (création directe d'un collaborateur) : vide accepté, invalide refusée. */
  emailOptional?: boolean;
  /** Compte à adresse prouvée : identité et mot de passe non modifiables, rien à valider. */
  identityLocked?: boolean;
}

export type UserFormField = 'username' | 'firstName' | 'lastName' | 'email' | 'password';

export type UserFormErrors = Partial<Record<UserFormField, string>>;

/** Ordre d’affichage des champs : sert à placer le focus sur le premier champ invalide. */
export const USER_FORM_FIELDS: UserFormField[] = [
  'username',
  'firstName',
  'lastName',
  'email',
  'password',
];

/** Une erreur par champ invalide ; objet vide = formulaire valide. */
export function validateUserForm(v: UserFormValues, t: TFunction = frT): UserFormErrors {
  const errors: UserFormErrors = {};
  if (v.identityLocked) return errors;
  if (!v.username.trim()) errors.username = t('Saisissez un nom d’utilisateur.');
  else if (!v.editing && isValidEmail(v.username)) {
    errors.username = t('Un identifiant libre ne peut pas avoir la forme d’une adresse e-mail.');
  }
  if (!v.firstName.trim()) errors.firstName = t('Saisissez le prénom.');
  if (!v.lastName.trim()) errors.lastName = t('Saisissez le nom.');
  if (!v.email.trim()) {
    if (!v.emailOptional) errors.email = t('Saisissez une adresse e-mail.');
  } else if (!isValidEmail(v.email)) errors.email = t('Cette adresse e-mail n’est pas valide.');
  if (v.password === '') {
    if (!v.editing) errors.password = t('Saisissez un mot de passe.');
  } else if (v.password.length < PASSWORD_MIN) {
    errors.password = t('Le mot de passe doit contenir au moins {min} caractères.', { min: PASSWORD_MIN });
  } else if (v.password !== v.password.trim()) {
    // La connexion retire les espaces de bord : un tel mot de passe serait inutilisable.
    errors.password = t('Le mot de passe ne doit ni commencer ni finir par un espace.');
  }
  return errors;
}

/** Premier champ invalide dans l’ordre d’affichage, ou `null`. */
export function firstInvalidField(errors: UserFormErrors): UserFormField | null {
  return USER_FORM_FIELDS.find((f) => errors[f]) ?? null;
}
