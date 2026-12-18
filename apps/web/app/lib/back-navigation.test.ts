import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backButtonLabel, canGoBackInApp, goBackOr } from './back-navigation';

test('canGoBackInApp : API Navigation prioritaire', () => {
  const origin = 'https://docupro.example';
  assert.equal(canGoBackInApp({ historyLength: 5, origin, previousUrl: `${origin}/espaces/3` }), true);
  assert.equal(canGoBackInApp({ historyLength: 5, origin, previousUrl: 'https://autre.example/x' }), false);
  assert.equal(canGoBackInApp({ historyLength: 5, origin, previousUrl: null }), false);
});

test('canGoBackInApp : repli sur la longueur d’historique et le référent', () => {
  const origin = 'https://docupro.example';
  assert.equal(canGoBackInApp({ historyLength: 1, origin, referrer: `${origin}/search` }), false);
  assert.equal(canGoBackInApp({ historyLength: 3, origin, referrer: `${origin}/search` }), true);
  assert.equal(canGoBackInApp({ historyLength: 3, origin, referrer: 'https://autre.example/' }), false);
  assert.equal(canGoBackInApp({ historyLength: 3, origin, referrer: '' }), false);
  assert.equal(canGoBackInApp({ historyLength: 3, origin, referrer: 'pas une url' }), false);
});

test('goBackOr : route de repli hors navigateur', () => {
  const calls: string[] = [];
  goBackOr({ back: () => calls.push('back'), push: (h) => calls.push(`push:${h}`) }, '/search');
  assert.deepEqual(calls, ['push:/search']);
});

test('backButtonLabel : « Retour » seulement si la page précédente est un autre écran de l’application', () => {
  const origin = 'https://docupro.example';
  assert.equal(backButtonLabel(null), 'Retour à la recherche');
  assert.equal(backButtonLabel({ historyLength: 3, origin }), 'Retour à la recherche');
  assert.equal(backButtonLabel({ historyLength: 3, origin, previousUrl: null }), 'Retour à la recherche');
  assert.equal(backButtonLabel({ historyLength: 3, origin, previousUrl: `${origin}/search?q=a` }), 'Retour à la recherche');
  assert.equal(backButtonLabel({ historyLength: 3, origin, previousUrl: 'https://autre.example/x' }), 'Retour à la recherche');
  assert.equal(backButtonLabel({ historyLength: 3, origin, previousUrl: `${origin}/espaces/3` }), 'Retour');
  assert.equal(backButtonLabel({ historyLength: 3, origin, previousUrl: `${origin}/gouvernance` }), 'Retour');
});
