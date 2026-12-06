import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isInternalPath, shouldNavigateClientSide, type LinkClickInfo } from './link-button-logic';

const click = (over: Partial<LinkClickInfo> = {}): LinkClickInfo => ({
  href: '/courriers/suivi',
  button: 0,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
  ...over,
});

test('chemin interne : un seul « / » en tête', () => {
  assert.equal(isInternalPath('/dashboards'), true);
  assert.equal(isInternalPath('/search?q=a#b'), true);
  assert.equal(isInternalPath('//exemple.org/x'), false);
  assert.equal(isInternalPath('https://exemple.org'), false);
  assert.equal(isInternalPath('mailto:a@b.fr'), false);
  assert.equal(isInternalPath('#ancre'), false);
});

test('clic simple sur un chemin interne : navigation côté client', () => {
  assert.equal(shouldNavigateClientSide(click()), true);
  assert.equal(shouldNavigateClientSide(click({ target: '_self' })), true);
});

test('modificateurs et clic du milieu : comportement natif', () => {
  for (const m of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
    assert.equal(shouldNavigateClientSide(click({ [m]: true })), false, m);
  }
  assert.equal(shouldNavigateClientSide(click({ button: 1 })), false);
});

test('nouvel onglet, lien externe, téléchargement : comportement natif', () => {
  assert.equal(shouldNavigateClientSide(click({ target: '_blank' })), false);
  assert.equal(shouldNavigateClientSide(click({ href: 'https://exemple.org' })), false);
  assert.equal(shouldNavigateClientSide(click({ download: true })), false);
});

test('désactivé, en cours ou déjà annulé : aucune navigation', () => {
  assert.equal(shouldNavigateClientSide(click({ disabled: true })), false);
  assert.equal(shouldNavigateClientSide(click({ loading: true })), false);
  assert.equal(shouldNavigateClientSide(click({ defaultPrevented: true })), false);
});
