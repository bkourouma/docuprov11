// Tests du rangement des écrans en modules et en gestes (rail + panneau de navigation).
// Lancer : cd apps/web && npx tsx --test app/components/nav.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MODULES,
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
