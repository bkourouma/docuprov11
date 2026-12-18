// Tests de la logique pure des titres d'onglet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_PAGE_TITLE, formatPageTitle, screenFromDocumentTitle } from './usePageTitle';

test('un écran est suffixé par la marque', () => {
  assert.equal(formatPageTitle('Boîte de tâches'), `Boîte de tâches — ${DEFAULT_PAGE_TITLE}`);
  assert.equal(
    formatPageTitle('  Suivi   des courriers '),
    `Suivi des courriers — ${DEFAULT_PAGE_TITLE}`,
  );
});

test('titre vide : titre du layout', () => {
  assert.equal(formatPageTitle(''), DEFAULT_PAGE_TITLE);
  assert.equal(formatPageTitle('   '), DEFAULT_PAGE_TITLE);
  assert.equal(formatPageTitle(undefined), DEFAULT_PAGE_TITLE);
  assert.equal(formatPageTitle(null), DEFAULT_PAGE_TITLE);
});

test('la marque n’est jamais dupliquée', () => {
  assert.equal(formatPageTitle('DocuPro'), DEFAULT_PAGE_TITLE);
  assert.equal(formatPageTitle('Mon profil — DocuPro'), 'Mon profil — DocuPro');
  assert.equal(formatPageTitle(DEFAULT_PAGE_TITLE), DEFAULT_PAGE_TITLE);
});

test('le suffixe est le titre du layout (nom du client compris)', () => {
  assert.ok(formatPageTitle('Écran').endsWith(` — ${DEFAULT_PAGE_TITLE}`));
  assert.equal(formatPageTitle(`Écran — ${DEFAULT_PAGE_TITLE}`), `Écran — ${DEFAULT_PAGE_TITLE}`);
});

test('l’écran se relit dans le titre d’onglet', () => {
  assert.equal(screenFromDocumentTitle('Mon profil — DocuPro'), 'Mon profil');
  assert.equal(screenFromDocumentTitle(formatPageTitle('Éditeur')), 'Éditeur');
  assert.equal(screenFromDocumentTitle(DEFAULT_PAGE_TITLE), undefined);
  assert.equal(screenFromDocumentTitle(''), undefined);
  assert.equal(screenFromDocumentTitle(undefined), undefined);
});
