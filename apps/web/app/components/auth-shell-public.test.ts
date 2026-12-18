import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isPublicPath } from './auth-shell-logic';

test('pages publiques : les trois liens d’e-mail, au segment près', () => {
  assert.equal(isPublicPath('/accept-invitation'), true);
  assert.equal(isPublicPath('/reset-password'), true);
  assert.equal(isPublicPath('/confirm-email'), true);
  assert.equal(isPublicPath('/reset-password/x'), true);
  assert.equal(isPublicPath('/reset-password-x'), false);
  assert.equal(isPublicPath('/admin/users'), false);
  assert.equal(isPublicPath(null), false);
});
