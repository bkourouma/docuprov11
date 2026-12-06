import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isModalBackground,
  shortcutAction,
  shouldIgnoreShortcut,
  type ShortcutTarget,
} from './shortcuts';

/** Élément factice : `inside` liste les sélecteurs (tels qu’écrits) que l’élément ou un ancêtre satisfait. */
function el(tagName: string, inside: string[] = [], extra: Partial<ShortcutTarget> = {}): ShortcutTarget {
  const hit = (selector: string) =>
    selector.split(',').some((s) => inside.includes(s.trim()));
  return {
    tagName: tagName.toUpperCase(),
    isContentEditable: false,
    closest: (selector) => (hit(selector) ? {} : null),
    matches: (selector) => hit(selector),
    ...extra,
  };
}

test('fond de modale : les flèches changent de document, Entrée enregistre', () => {
  const bg = el('div', ['.ant-modal-wrap']);
  assert.equal(shortcutAction({ key: 'ArrowRight', target: bg }), 'next');
  assert.equal(shortcutAction({ key: 'ArrowDown', target: bg }), 'next');
  assert.equal(shortcutAction({ key: 'ArrowLeft', target: bg }), 'previous');
  assert.equal(shortcutAction({ key: 'ArrowUp', target: bg }), 'previous');
  assert.equal(shortcutAction({ key: 'Enter', target: bg }), 'save');
  assert.equal(shortcutAction({ key: 'Enter', target: el('body') }), 'save');
});

test('Entrée sur un bouton, un lien ou un onglet n’enregistre pas', () => {
  assert.equal(shortcutAction({ key: 'Enter', target: el('button', ['button']) }), null);
  assert.equal(shortcutAction({ key: 'Enter', target: el('a', ['a']) }), null);
  assert.equal(shortcutAction({ key: 'Enter', target: el('div', ['[role="button"]']) }), null);
  assert.equal(shortcutAction({ key: 'Enter', target: el('div', ['[role="tab"]']) }), null);
  // Un bouton ne change pas non plus de document aux flèches.
  assert.equal(shortcutAction({ key: 'ArrowRight', target: el('button', ['button']) }), null);
});

test('la visionneuse garde ses flèches : le gestionnaire global ne double pas', () => {
  const inViewer = el('div', ['.da-pdf']);
  assert.equal(shortcutAction({ key: 'ArrowRight', target: inViewer }), null);
  assert.equal(shortcutAction({ key: 'ArrowLeft', target: inViewer }), null);
});

test('un événement déjà traité (preventDefault) est ignoré', () => {
  const bg = el('div', ['.ant-modal-wrap']);
  assert.equal(shouldIgnoreShortcut({ key: 'ArrowRight', defaultPrevented: true, target: bg }), true);
  assert.equal(shortcutAction({ key: 'ArrowRight', defaultPrevented: true, target: bg }), null);
});

test('les champs de saisie et les listes gardent leurs touches', () => {
  assert.equal(shortcutAction({ key: 'ArrowLeft', target: el('input') }), null);
  assert.equal(shortcutAction({ key: 'Enter', target: el('textarea') }), null);
  assert.equal(shortcutAction({ key: 'Enter', target: el('div', [], { isContentEditable: true }) }), null);
  assert.equal(shortcutAction({ key: 'ArrowDown', target: el('span', ['.ant-select']) }), null);
  assert.equal(shortcutAction({ key: 'ArrowDown', target: el('span', ['.ant-picker']) }), null);
  assert.equal(shortcutAction({ key: 'ArrowDown', target: el('span', ['.ant-tree-select']) }), null);
});

test('une touche de commande (Alt+←, Ctrl+Entrée) n’est pas détournée', () => {
  const bg = el('div', ['.ant-modal-wrap']);
  assert.equal(shortcutAction({ key: 'ArrowLeft', altKey: true, target: bg }), null);
  assert.equal(shortcutAction({ key: 'Enter', ctrlKey: true, target: bg }), null);
  assert.equal(shortcutAction({ key: 'Enter', metaKey: true, target: bg }), null);
});

test('Entrée n’enregistre que sur le fond de la modale, pas sur un élément quelconque', () => {
  assert.equal(isModalBackground(el('div', ['.ant-modal-body'])), true);
  assert.equal(isModalBackground(el('td')), false);
  assert.equal(shortcutAction({ key: 'Enter', target: el('td') }), null);
});

test('une boîte de dialogue ouverte par-dessus suspend les raccourcis', () => {
  const bg = el('div', ['.ant-modal-wrap']);
  assert.equal(shortcutAction({ key: 'Enter', target: bg }, { otherDialogOpen: true }), null);
  assert.equal(shortcutAction({ key: 'ArrowRight', target: bg }, { otherDialogOpen: true }), null);
});

test('les autres touches ne font rien', () => {
  assert.equal(shortcutAction({ key: 'a', target: el('div', ['.ant-modal-wrap']) }), null);
  assert.equal(shortcutAction({ key: ' ', target: el('div', ['.ant-modal-wrap']) }), null);
});
