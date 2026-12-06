import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shouldShowRoleTag } from './profile-tags';

test('le rôle « Administrateur » d’un administrateur n’est pas redit', () => {
  assert.equal(shouldShowRoleTag(true, 'Administrateur'), false);
  assert.equal(shouldShowRoleTag(true, '  administrateur '), false);
});

test('un autre rôle s’affiche, administrateur ou non', () => {
  assert.equal(shouldShowRoleTag(true, 'Archiviste'), true);
  assert.equal(shouldShowRoleTag(false, 'Archiviste'), true);
  assert.equal(shouldShowRoleTag(false, 'Administrateur'), true);
});

test('sans rôle, rien à afficher', () => {
  assert.equal(shouldShowRoleTag(true, null), false);
  assert.equal(shouldShowRoleTag(false, undefined), false);
});
