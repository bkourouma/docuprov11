import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyLogin, isAuthErrorCode, suspendedOf } from './tenancy-auth';

const tenant = { tenantId: 1, name: 'Alpha', slug: 'alpha' };

test('connexion : jeton de tenant', () => {
  const c = classifyLogin({ accessToken: 'a', mustChangePwd: false, isAdmin: true, tenant });
  assert.equal(c.kind, 'tenant');
});

test('connexion : sélection du tenant', () => {
  const c = classifyLogin({
    selectionRequired: true,
    selectionToken: 's',
    mustChangePwd: false,
    tenants: [{ ...tenant, logoFileName: null, lastUsedAt: null }],
  });
  assert.equal(c.kind, 'selection');
});

test('connexion : exploitant sans appartenance', () => {
  assert.equal(
    classifyLogin({ accessToken: 'p', mustChangePwd: false, isAdmin: false, isOperator: true, platform: true }).kind,
    'platform',
  );
});

test('connexion : formes inattendues refusées', () => {
  assert.equal(classifyLogin(null).kind, 'invalid');
  assert.equal(classifyLogin({}).kind, 'invalid');
  assert.equal(classifyLogin({ accessToken: 'x' }).kind, 'invalid');
  assert.equal(classifyLogin({ selectionRequired: true, selectionToken: 's', tenants: [] }).kind, 'invalid');
  assert.equal(classifyLogin({ selectionRequired: true, tenants: [tenant] }).kind, 'invalid');
});

test('tenants suspendus et codes d’authentification', () => {
  assert.deepEqual(suspendedOf({ suspendedTenants: [{ tenantId: 2, name: 'B' }] }), [{ tenantId: 2, name: 'B' }]);
  assert.deepEqual(suspendedOf(undefined), []);
  assert.equal(isAuthErrorCode('TENANT_SUSPENDED'), true);
  assert.equal(isAuthErrorCode('AUTRE'), false);
});
