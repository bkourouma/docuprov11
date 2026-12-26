// Tests de la recherche de la palette de commandes (Ctrl+K).
// Lancer : cd apps/web && npx tsx --test app/components/command-search.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import {
  filterCommands,
  localizeKeywords,
  isCommandAllowed,
  matchesQuery,
  normalizeSearch,
  resultCountLabel,
  type SearchableCommand,
} from './command-search';

test('normalizeSearch retire accents et casse', () => {
  assert.equal(normalizeSearch('Générer des intercalaires'), 'generer des intercalaires');
  assert.equal(normalizeSearch('ÉCHÉANCE'), 'echeance');
  assert.equal(normalizeSearch('Çà et là, où'), 'ca et la, ou');
});

test('normalizeSearch déplie les ligatures et ramène les apostrophes typographiques', () => {
  assert.equal(normalizeSearch('Œuvre'), 'oeuvre');
  assert.equal(normalizeSearch('cæcum'), 'caecum');
  assert.equal(normalizeSearch('Ouvrir l’assistant'), "ouvrir l'assistant");
  assert.equal(normalizeSearch('l‘écran'), "l'ecran");
});

test('normalizeSearch resserre les espaces', () => {
  assert.equal(normalizeSearch('  plan   de\tclassement '), 'plan de classement');
  assert.equal(normalizeSearch(''), '');
});

const intercalaires = {
  key: '/intercalaires',
  label: 'Générer des intercalaires',
  keywords: ['générer', 'qr', 'imprimer'],
};

test('« generer » trouve « Générer des intercalaires »', () => {
  assert.equal(matchesQuery(intercalaires, 'generer'), true);
  assert.equal(matchesQuery(intercalaires, 'GÉNÉRER'), true);
  assert.equal(matchesQuery(intercalaires, 'Intercalaires'), true);
});

test('la requête est aussi cherchée dans les mots-clés', () => {
  assert.equal(matchesQuery(intercalaires, 'QR'), true);
  assert.equal(matchesQuery(intercalaires, 'imprim'), true);
  assert.equal(matchesQuery({ label: 'Mon profil', keywords: ['Œuvre'] }, 'oeuvre'), true);
});

test('une requête vide ou blanche laisse tout passer ; une requête absente ne trouve rien', () => {
  assert.equal(matchesQuery(intercalaires, ''), true);
  assert.equal(matchesQuery(intercalaires, '   '), true);
  assert.equal(matchesQuery(intercalaires, 'courrier'), false);
});

test('l’apostrophe droite trouve l’apostrophe typographique', () => {
  assert.equal(matchesQuery({ label: 'Ouvrir l’assistant', keywords: [] }, "l'assis"), true);
});

const catalog: SearchableCommand[] = [
  { key: '/dashboards', label: 'Tableau de bord', keywords: [] },
  { key: '/intercalaires', label: 'Générer des intercalaires', keywords: ['qr'] },
  { key: '/admin/users', label: 'Utilisateurs', keywords: [], altKeys: ['/admin/roles'] },
  { key: '/profil', label: 'Mon profil', keywords: ['compte'], always: true },
  { key: 'action:logout', label: 'Déconnexion', keywords: ['quitter'], always: true },
];

test('sans filtrage de droits, tout est proposé', () => {
  assert.deepEqual(
    filterCommands(catalog, '', null).map((c) => c.key),
    catalog.map((c) => c.key),
  );
});

test('les droits filtrent, sauf les commandes du compte', () => {
  assert.deepEqual(
    filterCommands(catalog, '', []).map((c) => c.key),
    ['/profil', 'action:logout'],
  );
  assert.deepEqual(
    filterCommands(catalog, '', ['/intercalaires']).map((c) => c.key),
    ['/intercalaires', '/profil', 'action:logout'],
  );
});

test('une clé alternative ouvre la commande', () => {
  const users: SearchableCommand = {
    key: '/admin/users',
    label: 'Utilisateurs',
    keywords: [],
    altKeys: ['/admin/roles'],
  };
  assert.equal(isCommandAllowed(users, ['/admin/roles']), true);
  assert.equal(isCommandAllowed(users, ['/admin/users']), true);
  assert.equal(isCommandAllowed(users, ['/admin/autre']), false);
});

test('droits et requête se combinent', () => {
  assert.deepEqual(
    filterCommands(catalog, 'generer', []).map((c) => c.key),
    [],
  );
  assert.deepEqual(
    filterCommands(catalog, 'generer', ['/intercalaires']).map((c) => c.key),
    ['/intercalaires'],
  );
  assert.deepEqual(
    filterCommands(catalog, 'deconnexion', []).map((c) => c.key),
    ['action:logout'],
  );
});

test('le décompte accorde le pluriel', () => {
  assert.equal(resultCountLabel(0), 'Aucune commande');
  assert.equal(resultCountLabel(1), '1 résultat');
  assert.equal(resultCountLabel(2), '2 résultats');
  assert.equal(resultCountLabel(42), '42 résultats');
});

test('filterCommands : un mot du libellé qui commence par la saisie passe avant le reste', () => {
  const cmd = (key: string, label: string, keywords: string[] = []): SearchableCommand => ({
    key,
    label,
    keywords,
  });
  const all = [
    cmd('/a', 'Documents communiqués', ['courrier']),
    cmd('/b', 'Recherche de courriers'),
    cmd('/c', 'Découverte', []),
    cmd('/d', 'Tableau de bord courrier'),
    cmd('/e', 'Recours', []),
  ];
  assert.deepEqual(
    filterCommands(all, 'cour', null).map((c) => c.key),
    ['/b', '/d', '/a', '/e'],
  );
  // Requête vide : ordre d'origine inchangé.
  assert.deepEqual(
    filterCommands(all, '', null).map((c) => c.key),
    ['/a', '/b', '/c', '/d', '/e'],
  );
});

test('filterCommands : l’apostrophe et le tiret séparent les mots du libellé', () => {
  const all: SearchableCommand[] = [
    { key: '/x', label: 'Zone de test', keywords: ['entite'] },
    { key: '/y', label: "Types d'entité externe", keywords: [] },
  ];
  assert.deepEqual(
    filterCommands(all, 'ent', null).map((c) => c.key),
    ['/y', '/x'],
  );
});

// --- Langue ---

test('resultCountLabel : pluriels et libellé dans la langue courante', () => {
  assert.equal(resultCountLabel(0, createTranslator('en')), 'No commands');
  assert.equal(resultCountLabel(1, createTranslator('en')), '1 result');
  assert.equal(resultCountLabel(5, createTranslator('en')), '5 results');
  assert.equal(resultCountLabel(2, createTranslator('ar')), 'نتيجتان');
  assert.equal(resultCountLabel(5, createTranslator('es')), '5 resultados');
});

test('localizeKeywords : mots français d’abord, traduction ensuite, sans doublon', () => {
  const { t } = createTranslator('es');
  assert.deepEqual(localizeKeywords(t, ['courrier', 'OCR', 'courrier']), ['courrier', 'correspondencia', 'OCR']);
  assert.deepEqual(localizeKeywords(t, ['suivi'], 'Suivi des courriers'), [
    'suivi',
    'seguimiento',
    'suivi des courriers',
  ]);
  // Français : rien n'est ajouté.
  assert.deepEqual(localizeKeywords(createTranslator('fr').t, ['courrier'], 'Courrier'), ['courrier']);
});

test('la recherche trouve un écran par un mot de la langue courante comme par le mot français', () => {
  const { t } = createTranslator('en');
  const cmd = { label: t('Suivi des courriers'), keywords: localizeKeywords(t, ['suivi', 'relance'], 'Suivi des courriers') };
  assert.equal(matchesQuery(cmd, 'reminder'), true);
  assert.equal(matchesQuery(cmd, 'relance'), true);
  assert.equal(matchesQuery(cmd, 'MAIL track'), true);
});

test('filterCommands : le libellé égal à la saisie vient en tête', () => {
  const all: SearchableCommand[] = [
    { key: '/a', label: 'Confidentialité des utilisateurs', keywords: [] },
    { key: '/b', label: 'Utilisateurs', keywords: [] },
  ];
  assert.deepEqual(
    filterCommands(all, 'utilisateurs', null).map((c) => c.key),
    ['/b', '/a'],
  );
});
