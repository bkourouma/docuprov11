/**
 * Validation pure du formulaire de compte utilisateur (création et modification).
 * Testée dans `user-form.test.ts` ; les messages s’affichent sous chaque champ invalide.
 */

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
export function validateUserForm(v: UserFormValues): UserFormErrors {
  const errors: UserFormErrors = {};
  if (!v.username.trim()) errors.username = 'Saisissez un nom d’utilisateur.';
  if (!v.firstName.trim()) errors.firstName = 'Saisissez le prénom.';
  if (!v.lastName.trim()) errors.lastName = 'Saisissez le nom.';
  if (!v.email.trim()) errors.email = 'Saisissez une adresse e-mail.';
  else if (!isValidEmail(v.email)) errors.email = 'Cette adresse e-mail n’est pas valide.';
  if (v.password === '') {
    if (!v.editing) errors.password = 'Saisissez un mot de passe.';
  } else if (v.password.length < PASSWORD_MIN) {
    errors.password = `Le mot de passe doit contenir au moins ${PASSWORD_MIN} caractères.`;
  }
  return errors;
}

/** Premier champ invalide dans l’ordre d’affichage, ou `null`. */
export function firstInvalidField(errors: UserFormErrors): UserFormField | null {
  return USER_FORM_FIELDS.find((f) => errors[f]) ?? null;
}
