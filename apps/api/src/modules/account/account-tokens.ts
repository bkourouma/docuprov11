/**
 * Durée de validité d'un jeton envoyé par e-mail (réinitialisation du mot de passe, preuve
 * d'adresse) : 24 heures. Hypothèse métier retenue faute de règle écrite dans la spec.
 */
export const ACCOUNT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export const PASSWORD_RESET_PURPOSE = 'password_reset';
export const EMAIL_PROOF_PURPOSE = 'email_proof';

/** Chemins relatifs des écrans web ouverts par les liens d'e-mail (préfixés par APP_BASE_URL par le mailer). */
export const PASSWORD_RESET_LINK_PATH = '/reset-password';
export const EMAIL_PROOF_LINK_PATH = '/confirm-email';

/** Lien d'e-mail portant le jeton en paramètre de requête (le jeton n'est jamais journalisé). */
export function tokenLink(path: string, token: string): string {
  return `${path}?token=${encodeURIComponent(token)}`;
}

/** Coût bcrypt des mots de passe écrits par l'application (identique au module d'authentification). */
export const BCRYPT_ROUNDS = 12;
