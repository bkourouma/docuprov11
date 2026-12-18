import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clampPage,
  indexHasText,
  isEditableTarget,
  resolveViewerKey,
  searchStatusLabel,
} from './pdf-viewer-logic';

const base = { query: 'facture', indexState: 'ready', hasText: true, total: 0, position: 0 } as const;

test('compteur : requête vide → rien', () => {
  assert.equal(searchStatusLabel({ ...base, query: '  ' }), null);
});

test('compteur : extraction en cours → jamais « aucun »', () => {
  assert.equal(searchStatusLabel({ ...base, indexState: 'extracting' }), 'Recherche en cours…');
});

test('compteur : PDF sans texte → le dit', () => {
  assert.equal(
    searchStatusLabel({ ...base, hasText: false }),
    'Ce PDF n’a pas de texte à rechercher (document numérisé)',
  );
});

test('compteur : aucun résultat puis n résultats', () => {
  assert.equal(searchStatusLabel(base), 'aucun résultat');
  assert.equal(searchStatusLabel({ ...base, total: 4, position: 1 }), '2 / 4');
});

test('indexHasText : fragments vides ou blancs ne comptent pas', () => {
  assert.equal(indexHasText([]), false);
  assert.equal(indexHasText([[''], [' ', '']]), false);
  assert.equal(indexHasText([[''], ['a']]), true);
});

test('clampPage : borne et refuse l’invalide', () => {
  assert.equal(clampPage(0, 5), 1);
  assert.equal(clampPage(9, 5), 5);
  assert.equal(clampPage(3.7, 5), 3);
  assert.equal(clampPage(2, 0), 1);
  assert.equal(clampPage(null, 5), null);
  assert.equal(clampPage(Number.NaN, 5), null);
});

test('isEditableTarget : champs et contenteditable', () => {
  assert.equal(isEditableTarget({ tagName: 'INPUT' }), true);
  assert.equal(isEditableTarget({ tagName: 'textarea' }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', getAttribute: () => 'true' }), true);
  assert.equal(isEditableTarget({ tagName: 'BUTTON', getAttribute: () => null }), false);
});

const key = (k: string, extra: object = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  defaultPrevented: false,
  ...extra,
});

test('raccourcis : navigation bornée', () => {
  assert.deepEqual(resolveViewerKey(key('ArrowRight'), { page: 3, total: 3 }), { kind: 'page', page: 3 });
  assert.deepEqual(resolveViewerKey(key('PageUp'), { page: 1, total: 3 }), { kind: 'page', page: 1 });
  assert.deepEqual(resolveViewerKey(key('Home'), { page: 2, total: 3 }), { kind: 'page', page: 1 });
  assert.deepEqual(resolveViewerKey(key('End'), { page: 2, total: 3 }), { kind: 'page', page: 3 });
});

test('raccourcis : zoom et recherche avec Ctrl', () => {
  assert.deepEqual(resolveViewerKey(key('+', { ctrlKey: true }), { page: 1, total: 1 }), { kind: 'zoom', dir: 1 });
  assert.deepEqual(resolveViewerKey(key('-', { metaKey: true }), { page: 1, total: 1 }), { kind: 'zoom', dir: -1 });
  assert.deepEqual(resolveViewerKey(key('F', { ctrlKey: true }), { page: 1, total: 1 }), { kind: 'search' });
});

test('raccourcis : touche déjà traitée, Alt ou touche étrangère → ignorée', () => {
  assert.equal(resolveViewerKey(key('ArrowRight', { defaultPrevented: true }), { page: 1, total: 3 }), null);
  assert.equal(resolveViewerKey(key('ArrowLeft', { altKey: true }), { page: 2, total: 3 }), null);
  assert.equal(resolveViewerKey(key('a'), { page: 1, total: 3 }), null);
  assert.equal(resolveViewerKey(key('Enter'), { page: 1, total: 3 }), null);
});
