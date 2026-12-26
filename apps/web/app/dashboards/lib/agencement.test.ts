import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  agencementsIdentiques,
  agencementValide,
  deplacerWidget,
  fusionnerPositions,
  resserrerChiffresCles,
  type Place,
} from './agencement';

const p = (id: string, x: number, y: number, w: number, h: number): Place => ({ id, x, y, w, h });

const colonne = [p('a', 0, 0, 12, 2), p('b', 0, 2, 12, 3), p('c', 0, 5, 12, 2)];

test('deplacerWidget : le premier ne monte pas, le dernier ne descend pas', () => {
  assert.equal(deplacerWidget(colonne, 'a', 'monter'), colonne);
  assert.equal(deplacerWidget(colonne, 'c', 'descendre'), colonne);
});

test('deplacerWidget : identifiant inconnu, rien ne change', () => {
  assert.equal(deplacerWidget(colonne, 'zzz', 'monter'), colonne);
  assert.equal(deplacerWidget(colonne, 'zzz', 'descendre'), colonne);
});

test('deplacerWidget : même taille, les positions s’échangent', () => {
  const liste = [p('a', 0, 0, 6, 2), p('b', 6, 0, 6, 2), p('c', 0, 2, 12, 2)];
  const res = deplacerWidget(liste, 'a', 'descendre');
  assert.deepEqual(res, [p('a', 6, 0, 6, 2), p('b', 0, 0, 6, 2), p('c', 0, 2, 12, 2)]);
  assert.equal(agencementValide(res), true);
  // L'entrée n'est pas modifiée.
  assert.deepEqual(liste[0], p('a', 0, 0, 6, 2));
});

test('deplacerWidget : tailles différentes en colonne, agencement valide et tailles gardées', () => {
  const res = deplacerWidget(colonne, 'b', 'monter');
  assert.equal(agencementValide(res), true);
  const parId = new Map(res.map((w) => [w.id, w]));
  assert.deepEqual(parId.get('b'), p('b', 0, 0, 12, 3));
  assert.deepEqual(parId.get('a'), p('a', 0, 3, 12, 2));
  // c n'a pas été bougé par l'échange mais reste sans recouvrement.
  assert.deepEqual(parId.get('c'), p('c', 0, 5, 12, 2));
  // L'ordre du tableau est conservé.
  assert.deepEqual(res.map((w) => w.id), ['a', 'b', 'c']);
});

test('deplacerWidget : tailles différentes côte à côte, replacement sans recouvrement', () => {
  const liste = [p('a', 0, 0, 4, 2), p('b', 4, 0, 8, 2), p('c', 0, 2, 12, 2)];
  const res = deplacerWidget(liste, 'a', 'descendre');
  assert.equal(agencementValide(res), true);
  for (const w of res) {
    const avant = liste.find((o) => o.id === w.id)!;
    assert.equal(w.w, avant.w);
    assert.equal(w.h, avant.h);
  }
  // b passe avant a dans l'ordre de lecture.
  const parId = new Map(res.map((w) => [w.id, w]));
  const b = parId.get('b')!;
  const a = parId.get('a')!;
  assert.ok(b.y < a.y || (b.y === a.y && b.x < a.x));
});

test('deplacerWidget : une largeur qui sortirait de la grille est ramenée dedans', () => {
  const liste = [p('a', 0, 0, 8, 2), p('b', 8, 0, 4, 2), p('c', 0, 2, 12, 2)];
  const res = deplacerWidget(liste, 'a', 'descendre');
  assert.equal(agencementValide(res), true);
  assert.deepEqual(res.find((w) => w.id === 'a'), p('a', 4, 0, 8, 2));
  assert.deepEqual(res.find((w) => w.id === 'b'), p('b', 0, 0, 4, 2));
});

test('deplacerWidget : le sens « monter » suit l’ordre de lecture (y puis x)', () => {
  // Tableau dans le désordre : l'ordre de lecture est a, b, c.
  const liste = [p('c', 0, 4, 12, 2), p('a', 0, 0, 12, 2), p('b', 0, 2, 12, 2)];
  const res = deplacerWidget(liste, 'c', 'monter');
  const parId = new Map(res.map((w) => [w.id, w]));
  assert.deepEqual(parId.get('c'), p('c', 0, 2, 12, 2));
  assert.deepEqual(parId.get('b'), p('b', 0, 4, 12, 2));
  assert.deepEqual(parId.get('a'), p('a', 0, 0, 12, 2));
});

test('agencementValide : détecte recouvrement et sortie de grille', () => {
  assert.equal(agencementValide([p('a', 0, 0, 6, 2), p('b', 5, 1, 6, 2)]), false);
  assert.equal(agencementValide([p('a', 8, 0, 6, 2)]), false);
  assert.equal(agencementValide([p('a', 0, 0, 6, 2), p('b', 6, 0, 6, 2)]), true);
});

test('agencementsIdentiques : ignore l’ordre, voit un déplacement, un retrait ou un doublon', () => {
  const a = p('a', 0, 0, 6, 2);
  const b = p('b', 6, 0, 6, 2);
  const base = [a, b];
  assert.equal(agencementsIdentiques(base, [b, a]), true);
  assert.equal(agencementsIdentiques(base, []), false);
  assert.equal(agencementsIdentiques([], []), true);
  assert.equal(agencementsIdentiques(base, [a, p('b', 6, 1, 6, 2)]), false);
  assert.equal(agencementsIdentiques(base, [a, p('b', 6, 0, 6, 3)]), false);
  assert.equal(agencementsIdentiques(base, [a, a]), false);
});

test('fusionnerPositions : rend le même tableau quand rien ne change', () => {
  const liste = [{ id: 'a', x: 0, y: 0, w: 6, h: 4, titre: 'A' }];
  assert.equal(fusionnerPositions(liste, [{ id: 'a', x: 0, y: 0, w: 6, h: 4 }]), liste);
});

test('fusionnerPositions : reporte positions et tailles, garde le reste, ignore les inconnus', () => {
  const liste = [
    { id: 'a', x: 0, y: 0, w: 6, h: 4, titre: 'A' },
    { id: 'b', x: 6, y: 0, w: 6, h: 4, titre: 'B' },
  ];
  const r = fusionnerPositions(liste, [
    { id: 'b', x: 0, y: 4, w: 12, h: 3 },
    { id: 'zzz', x: 1, y: 1, w: 1, h: 1 },
  ]);
  assert.notEqual(r, liste);
  assert.deepEqual(r[0], liste[0]);
  assert.deepEqual(r[1], { id: 'b', x: 0, y: 4, w: 12, h: 3, titre: 'B' });
});

test('resserrerChiffresCles : hauteur du contenu, ce qui est dessous remonte', () => {
  const widgets = [
    { id: 'kpis', x: 0, y: 0, w: 12, h: 5 },
    { id: 'type', x: 0, y: 5, w: 6, h: 9 },
    { id: 'evolution', x: 0, y: 14, w: 12, h: 9 },
  ];
  assert.deepEqual(
    resserrerChiffresCles(widgets).map((w) => [w.id, w.y, w.h]),
    [
      ['kpis', 0, 1],
      ['type', 1, 9],
      ['evolution', 10, 9],
    ],
  );
});

test('resserrerChiffresCles : sans effet en demi-largeur ou agrandi par l’utilisateur', () => {
  const demi = [{ id: 'kpis', x: 0, y: 0, w: 6, h: 5 }];
  const grand = [{ id: 'kpis', x: 0, y: 0, w: 12, h: 8 }];
  assert.equal(resserrerChiffresCles(demi), demi);
  assert.equal(resserrerChiffresCles(grand), grand);
});
