/**
 * Lecture des revendications du jeton de session, POUR L'AFFICHAGE SEULEMENT (choisir la coque,
 * la zone /platform ou le sélecteur). Le jeton n'est pas vérifié ici : l'API reste seule juge de
 * chaque requête. Module sans dépendance (ni React ni Next).
 */

export type TokenType = 'tenant' | 'select' | 'platform';

export interface TokenClaims {
  typ: TokenType | null;
  tenantId: number | null;
  accountId: number | null;
  isOperator: boolean;
}

function base64UrlDecode(part: string): string {
  const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf8');
}

/** Revendications d'un jeton JWT ; `null` si le jeton est absent ou illisible. */
export function decodeTokenClaims(token: string | null | undefined): TokenClaims | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const raw: unknown = JSON.parse(base64UrlDecode(parts[1]));
    if (typeof raw !== 'object' || raw === null) return null;
    const p = raw as Record<string, unknown>;
    const typ = p.typ === 'tenant' || p.typ === 'select' || p.typ === 'platform' ? p.typ : null;
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    return {
      typ,
      tenantId: num(p.tenantId),
      accountId: num(p.accountId),
      isOperator: p.isOperator === true,
    };
  } catch {
    return null;
  }
}

/** Le jeton en place est-il une session d'exploitant (console de la plateforme) ? */
export function isPlatformToken(token: string | null | undefined): boolean {
  return decodeTokenClaims(token)?.typ === 'platform';
}
