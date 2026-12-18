import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeTokenClaims, isPlatformToken } from './token-claims';

function jwt(payload: unknown): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'HS256' })}.${b64(payload)}.sig`;
}

test('jeton de tenant : type, tenant et compte lus', () => {
  const c = decodeTokenClaims(jwt({ typ: 'tenant', tenantId: 4, accountId: 9, isOperator: false }));
  assert.deepEqual(c, { typ: 'tenant', tenantId: 4, accountId: 9, isOperator: false });
});

test('jeton de plateforme reconnu', () => {
  assert.equal(isPlatformToken(jwt({ typ: 'platform', tenantId: null, accountId: 1, isOperator: true })), true);
  assert.equal(isPlatformToken(jwt({ typ: 'tenant', tenantId: 1 })), false);
});

test('jeton absent, mal formé ou de type inconnu : jamais plateforme', () => {
  assert.equal(decodeTokenClaims(null), null);
  assert.equal(decodeTokenClaims('abc'), null);
  assert.equal(decodeTokenClaims('a.@@@.c'), null);
  assert.equal(decodeTokenClaims(jwt({ typ: 'autre' }))?.typ, null);
  assert.equal(isPlatformToken(undefined), false);
});
