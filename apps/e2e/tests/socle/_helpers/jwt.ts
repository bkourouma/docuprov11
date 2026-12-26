/**
 * Jetons JWT fabriqués pour les tests de session (aucune dépendance : `node:crypto`).
 *
 * - `forgedToken()` : jeton bien FORMÉ mais mal SIGNÉ, se réclamant administrateur : refusé (401).
 * - `resignedToken(secret, jetonRéel, { iat, exp })` : reprend la charge utile d'un jeton réellement
 *   émis (identité, organisation, époques de session) et la re-signe avec d'autres dates : sert à
 *   fabriquer un jeton EXPIRÉ et son témoin non expiré. Exige le secret de la pile de test :
 *   `JWT_SECRET` de `support/env.ts`, surchargeable par `E2E_JWT_SECRET`.
 */
import { createHmac } from 'node:crypto';
import { JWT_SECRET } from './admin';

const b64url = (input: string | Buffer) => Buffer.from(input).toString('base64url');

function encode(payload: Record<string, unknown>, sign: (data: string) => string): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(payload));
  return `${header}.${body}.${sign(`${header}.${body}`)}`;
}

export function forgedToken(): string {
  const now = Math.floor(Date.now() / 1000);
  return encode(
    {
      sub: 1,
      userId: 1,
      accountId: 1,
      tenantId: 1,
      username: 'admin',
      isAdmin: true,
      typ: 'tenant',
      iat: now,
      exp: now + 3600,
    },
    () => b64url('signature-invalide'),
  );
}

export function resignedToken(
  secret: string,
  realToken: string,
  dates: { iat: number; exp: number },
): string {
  const payload = JSON.parse(
    Buffer.from(realToken.split('.')[1] ?? '', 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
  return encode({ ...payload, ...dates }, (data) =>
    createHmac('sha256', secret).update(data).digest('base64url'),
  );
}

/** Secret JWT de la pile de test. */
export const E2E_JWT_SECRET: string | undefined =
  process.env.E2E_JWT_SECRET || JWT_SECRET || undefined;
