import { createHash, randomBytes } from 'node:crypto';

/** Longueur d'un jeton émis : 32 octets aléatoires en base64url (43 caractères). */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Empreinte SHA-256 (hex, 64 caractères) d'un jeton : seule valeur conservée en base. */
export function hashSecureToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Forme d'un jeton émis par `generateSecureToken` (refuse tôt tout autre texte, sans toucher la base). */
export function isWellFormedToken(token: unknown): token is string {
  return typeof token === 'string' && TOKEN_PATTERN.test(token);
}

/**
 * Jeton à usage unique envoyé par e-mail. Le jeton n'est jamais conservé : seule son empreinte
 * (`tokenHash`) est écrite en base (colonnes `token_hash` des tables `account_token` et
 * `tenant_invitation`).
 */
export function generateSecureToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashSecureToken(token) };
}
