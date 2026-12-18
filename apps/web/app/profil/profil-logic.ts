/**
 * Logique pure des blocs « identité » et « preuve d'adresse » de l'écran Mon profil. Sans React.
 *
 * Contrat : `GET /auth/profile` n'expose pas de `identifierKind` ; la forme de l'identifiant se
 * déduit de `username` (forme `x@y` = adresse), comme le fait l'API pour la connexion.
 */
import { isAddressIdentifier, isPlausibleEmail } from '../lib/account-api';
import type { TFunction } from '../i18n/types';

const NAME_MAX = 50;

/**
 * Le bloc « Prouver mon adresse e-mail » ne concerne que les identifiants libres : un
 * identifiant déjà de forme adresse est l'adresse, il n'y a rien à prouver.
 */
export function showEmailProof(username: string | null | undefined): boolean {
  return !isAddressIdentifier(username);
}

export interface IdentityValues {
  firstName: string;
  lastName: string;
}

export type IdentityErrors = Partial<Record<keyof IdentityValues, string>>;

export function validateIdentity(v: IdentityValues, t: TFunction): IdentityErrors {
  const errors: IdentityErrors = {};
  const first = v.firstName.trim();
  const last = v.lastName.trim();
  if (first === '') errors.firstName = t('Le prénom est obligatoire.');
  else if (first.length > NAME_MAX) errors.firstName = t('Le prénom ne peut pas dépasser {max} caractères.', { max: NAME_MAX });
  if (last === '') errors.lastName = t('Le nom est obligatoire.');
  else if (last.length > NAME_MAX) errors.lastName = t('Le nom ne peut pas dépasser {max} caractères.', { max: NAME_MAX });
  return errors;
}

/** Rien à envoyer si les noms n'ont pas changé (après suppression des espaces de bord). */
export function identityChanged(current: IdentityValues, next: IdentityValues): boolean {
  return current.firstName.trim() !== next.firstName.trim() || current.lastName.trim() !== next.lastName.trim();
}

export interface EmailProofValues {
  email: string;
  currentPassword: string;
}

export type EmailProofErrors = Partial<Record<keyof EmailProofValues, string>>;

export function validateEmailProof(v: EmailProofValues, t: TFunction): EmailProofErrors {
  const errors: EmailProofErrors = {};
  if (v.email.trim() === '') errors.email = t('L’adresse e-mail est obligatoire.');
  else if (!isPlausibleEmail(v.email)) errors.email = t('Cette adresse e-mail n’est pas valide.');
  if (v.currentPassword === '') errors.currentPassword = t('Le mot de passe actuel est obligatoire');
  return errors;
}

/** Réponse de la demande : toujours la même, que l'adresse soit utilisable ou non. */
export function emailProofNotice(raw: unknown, t: TFunction): string | null {
  const ok = typeof raw === 'object' && raw !== null && (raw as { requested?: unknown }).requested === true;
  return ok
    ? t('Si l’adresse peut être utilisée, un lien de confirmation vous a été envoyé.')
    : null;
}
