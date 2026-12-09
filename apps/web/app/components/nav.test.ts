// Tests du rangement des écrans en modules et en gestes (rail + panneau de navigation).
// Lancer : cd apps/web && npx tsx --test app/components/nav.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import shell from '../i18n/messages/shell';
import {
  MODULES,
  OFF_MENU_TITLES,
  activeItem,
  getModules,
  getNavFlat,
  NAV,
  NAV_FLAT,
  moduleOfPath,
  placeOf,
  placeOfPath,
  resolveBreadcrumb,
} from './nav';

test('chaque écran de NAV est rangé dans un module, une fois et une seule', () => {
  const ranges = MODULES.flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => i.key)));
  assert.equal(new Set(ranges).size, ranges.length, 'un écran est rangé deux fois');
  assert.deepEqual([...ranges].sort(), NAV_FLAT.map((i) => i.key).sort());
});

test('un module ne déclare aucun écran : il reprend les objets de NAV', () => {
  for (const m of MODULES) {
    for (const g of m.groups) {
      assert.ok(g.items.length > 0, `groupe vide : ${m.label} / ${g.label}`);
      for (const item of g.items) assert.ok(NAV_FLAT.includes(item), item.key);
    }
  }
});

test('les réglages reprennent telles quelles les quatre sections de paramétrage', () => {
  const reglages = MODULES.find((m) => m.id === 'reglages');
  assert.deepEqual(
    reglages?.groups.map((g) => g.label),
    ['Paramétrage Archives', 'Paramétrage Courrier', 'Sécurité Documentaire', 'Administration'],
  );
  for (const g of reglages?.groups ?? []) {
    assert.deepEqual(g.items, NAV.find((s) => s.label === g.label)?.items);
  }
});

test('emplacement d’un écran : module, geste, écran', () => {
  const suivi = placeOf('/courriers/suivi');
  assert.deepEqual(
    [suivi?.module.label, suivi?.group.label, suivi?.item.label],
    ['Docu-Courriers', 'Suivre', 'Suivi des courriers'],
  );
  // Une route fille retombe sur l'écran de menu le plus spécifique.
  assert.equal(placeOfPath('/courriers/suivi/42')?.item.key, '/courriers/suivi');
  assert.equal(
    placeOfPath('/workflows/administration/plafonds')?.item.key,
    '/workflows/administration/plafonds',
  );
  // Écran hors menu : aucun emplacement, la barre retombe sur son titre propre.
  assert.equal(placeOfPath('/profil'), undefined);
});

test('fil d’Ariane : route exacte du menu', () => {
  assert.deepEqual(resolveBreadcrumb('/courriers/suivi'), [
    'Docu-Courriers',
    'Suivre',
    'Suivi des courriers',
  ]);
});

test('fil d’Ariane : route fille d’un écran de menu', () => {
  assert.deepEqual(resolveBreadcrumb('/courriers/suivi/42'), [
    'Docu-Courriers',
    'Suivre',
    'Suivi des courriers',
  ]);
});

test('fil d’Ariane : écran hors menu par titre exact', () => {
  assert.deepEqual(resolveBreadcrumb('/profil'), ['Mon profil']);
});

test('fil d’Ariane : route dynamique hors menu résolue par préfixe', () => {
  const recherche = ['Docu-Archives', 'Consulter', 'Recherche'];
  assert.deepEqual(resolveBreadcrumb('/documents/123'), recherche);
  assert.deepEqual(resolveBreadcrumb('/editeur/nouveau'), recherche);
  assert.deepEqual(resolveBreadcrumb('/editeur/123'), recherche);
  assert.deepEqual(resolveBreadcrumb('/workflows')[2], 'Boîte de tâches');
});

test('fil d’Ariane : le préfixe respecte la borne de segment', () => {
  assert.deepEqual(resolveBreadcrumb('/documentsx/1'), []);
});

test('fil d’Ariane : route inconnue, la barre retombe sur le titre de la page', () => {
  assert.deepEqual(resolveBreadcrumb('/inconnue'), []);
  assert.deepEqual(resolveBreadcrumb('/admin/geolocalisation'), []);
});

test('module du rail : un écran masqué du paramétrage courrier est dans « Réglages »', () => {
  for (const path of [
    '/admin/courriers/natures',
    '/admin/courriers/objets',
    '/admin/courriers/confidentialites',
    '/admin/geolocalisation',
  ]) {
    assert.equal(placeOfPath(path), undefined, path);
    assert.equal(moduleOfPath(path)?.id, 'reglages', path);
  }
});

test('module du rail : un écran du menu garde son module, une route inconnue n’en a pas', () => {
  assert.equal(moduleOfPath('/admin/courriers/organigrammes')?.id, 'reglages');
  assert.equal(moduleOfPath('/courriers/suivi/42')?.id, 'courriers');
  assert.equal(moduleOfPath('/documents/12')?.id, 'archives');
  assert.equal(moduleOfPath('/inconnue'), undefined);
  assert.equal(moduleOfPath('/admin/courriers/naturesx'), undefined);
});

test('module du rail : le panneau de « Réglages » porte le groupe du fil d’Ariane', () => {
  const reglages = moduleOfPath('/admin/courriers/natures');
  assert.ok(reglages?.groups.some((g) => g.label === 'Paramétrage Courrier'));
});

// --- Navigation traduite (fr/en/es/ar) ---

const TECHNICAL_KEYWORDS = new Set(['kpi', 'p1', 'p2', 'p3', 'ocr', 'qr', 'sha-256', 'docu-flow']);
const PROPER_NAMES = new Set(['Docu-Archives', 'Docu-Flow', 'Docu-Courriers', 'Flow']);

test('navigation traduite : libellés, geste et module en anglais', () => {
  const { t } = createTranslator('en');
  const suivi = placeOf('/courriers/suivi', t);
  assert.deepEqual(
    [suivi?.module.label, suivi?.group.label, suivi?.item.label],
    ['Docu-Courriers', 'Track', 'Mail tracking'],
  );
  assert.deepEqual(resolveBreadcrumb('/profil', t), ['My profile']);
  assert.deepEqual(resolveBreadcrumb('/documents/1', t), ['Docu-Archives', 'Browse', 'Search']);
  assert.equal(moduleOfPath('/admin/geolocalisation', t)?.short, 'Settings');
  assert.equal(moduleOfPath('/admin/geolocalisation', t)?.id, 'reglages');
});

test('navigation traduite : mêmes routes, mêmes droits, mêmes icônes qu’en français', () => {
  for (const locale of ['en', 'es', 'ar'] as const) {
    const { t } = createTranslator(locale);
    const flat = getNavFlat(t);
    assert.deepEqual(flat.map((i) => i.key), NAV_FLAT.map((i) => i.key));
    assert.deepEqual(flat.map((i) => i.icon), NAV_FLAT.map((i) => i.icon));
    assert.deepEqual(flat.map((i) => i.altKeys), NAV_FLAT.map((i) => i.altKeys));
    // Un module ne déclare aucun écran : il reprend les objets de la navigation de la même langue.
    for (const m of getModules(t)) for (const g of m.groups) for (const i of g.items) assert.ok(flat.includes(i));
    assert.equal(activeItem('/courriers/suivi/42', t)?.key, '/courriers/suivi');
  }
});

test('navigation traduite : les mots-clés français restent cherchables, ceux de la langue s’y ajoutent', () => {
  const { t } = createTranslator('en');
  const suivi = getNavFlat(t).find((i) => i.key === '/courriers/suivi');
  assert.equal(suivi?.label, 'Mail tracking');
  for (const k of ['suivi', 'échéance', 'relance', 'tracking', 'deadline', 'reminder', 'suivi des courriers']) {
    assert.ok(suivi?.keywords?.includes(k), k);
  }
  // En français : exactement les mots-clés d'origine.
  assert.deepEqual(NAV_FLAT.find((i) => i.key === '/courriers/suivi')?.keywords, [
    'suivi',
    'échéance',
    'relance',
  ]);
});

test('dictionnaire « shell » : chaque libellé et mot-clé de la navigation est traduit', () => {
  const missing: string[] = [];
  const need = (text: string) => {
    if (PROPER_NAMES.has(text) || TECHNICAL_KEYWORDS.has(text.toLowerCase())) return;
    if (!Object.prototype.hasOwnProperty.call(shell, text)) missing.push(text);
  };
  for (const s of NAV) {
    need(s.label);
    for (const i of s.items) {
      need(i.label);
      for (const k of i.keywords ?? []) need(k);
    }
  }
  for (const m of MODULES) {
    need(m.short);
    need(m.label);
    for (const g of m.groups) need(g.label);
  }
  need(OFF_MENU_TITLES['/profil']!);
  assert.deepEqual(missing, []);
});
