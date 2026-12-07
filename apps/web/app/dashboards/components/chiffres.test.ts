// Tests de l'alternative textuelle des graphiques (description, légende, tableau des chiffres).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dateFr,
  decrireCroissance,
  decrireRepartition,
  hauteurGraphique,
  libelleLegende,
  partEnPourcent,
  tableauCroissance,
  tableauRepartition,
  tronquerLibelle,
} from './chiffres';

// L'espace fine de fr-FR varie selon la version d'ICU : on compare sans elle.
const nu = (s: string) => s.replace(new RegExp('[\u202f\u00a0]', 'g'), ' ');

test('la légende écrit la valeur à côté du nom', () => {
  assert.equal(nu(libelleLegende('Contrat', 128)), 'Contrat — 128');
  assert.equal(nu(libelleLegende('Facture', 12345)), 'Facture — 12 345');
});

test('une répartition courte est décrite en entier, avec son total', () => {
  const t = nu(
    decrireRepartition('Par type de document', [
      { name: 'Contrat', value: 128 },
      { name: 'Facture', value: 40 },
    ]),
  );
  assert.equal(t, 'Par type de document : Contrat 128 et Facture 40 (total 168).');
});

test('une longue répartition garde les premières catégories et compte les autres', () => {
  const data = Array.from({ length: 8 }, (_, i) => ({ name: `T${i + 1}`, value: 10 }));
  const t = decrireRepartition('Par plan', data);
  assert.match(t, /^Par plan : T1 10, T2 10, T3 10, T4 10, T5 10 et 3 autres \(total 80\)\.$/);
  const six = decrireRepartition('Par plan', data.slice(0, 6));
  assert.match(six, /et 1 autre \(/);
});

test('une répartition vide le dit', () => {
  assert.equal(decrireRepartition('Par dossier', []), 'Par dossier : aucune donnée.');
  assert.equal(decrireCroissance('Croissance', []), 'Croissance : aucune donnée.');
});

test('la croissance donne le départ, l’arrivée et la variation', () => {
  const t = nu(
    decrireCroissance('Croissance du fonds', [
      { bucket: '2026-11-01', count: 5, cumulative: 100 },
      { bucket: '2026-11-15', count: 20, cumulative: 120 },
      { bucket: '2026-12-01', count: 30, cumulative: 150 },
    ]),
  );
  assert.equal(t, 'Croissance du fonds : de 100 au 01/11/2026 à 150 au 01/12/2026, soit +50.');
});

test('un seul point de croissance est décrit sans variation', () => {
  const t = decrireCroissance('Croissance', [{ bucket: '2026-11-01', count: 5, cumulative: 7 }]);
  assert.equal(t, 'Croissance : 7 au 01/11/2026.');
});

test('les parts sont en pour cent, sans division par zéro', () => {
  assert.equal(nu(partEnPourcent(1, 4)), '25 %');
  assert.equal(partEnPourcent(0, 0), '0 %');
  assert.equal(nu(partEnPourcent(1, 3)), '33,3 %');
});

test('le tableau d’une répartition a des en-têtes et une ligne par catégorie', () => {
  const tab = tableauRepartition([
    { name: 'Contrat', value: 3 },
    { name: 'Facture', value: 1 },
  ]);
  assert.deepEqual(tab.entetes, ['Catégorie', 'Documents', 'Part']);
  assert.deepEqual(tab.lignes.map((l) => l.cellules), [
    ['Contrat', '3', '75 %'],
    ['Facture', '1', '25 %'],
  ]);
  assert.equal(new Set(tab.lignes.map((l) => l.cle)).size, 2);
});

test('le tableau de croissance date, produit et cumule', () => {
  const tab = tableauCroissance([{ bucket: '2026-11-01', count: 5, cumulative: 100 }]);
  assert.deepEqual(tab.entetes, ['Date', 'Ajoutés', 'Cumul']);
  assert.deepEqual(tab.lignes[0]?.cellules, ['01/11/2026', '5', '100']);
});

test('une date non ISO est rendue telle quelle', () => {
  assert.equal(dateFr('2026-W45'), '2026-W45');
  assert.equal(dateFr(null), '');
});

test('tronquerLibelle : ellipse seulement si le libellé dépasse', () => {
  assert.equal(tronquerLibelle('Contrats', 18), 'Contrats');
  assert.equal(tronquerLibelle('Ressources humaines — dossiers du personnel', 18), 'Ressources humain…');
  assert.equal(tronquerLibelle('Ressources humaines — dossiers du personnel', 18).length <= 18, true);
  assert.equal(tronquerLibelle('abc', 1), 'abc');
});

test('hauteurGraphique : la place mesurée moins la réserve, jamais sous le plancher', () => {
  assert.equal(hauteurGraphique(300, 36, 230), 264);
  assert.equal(hauteurGraphique(300.9, 36, 230), 264);
  assert.equal(hauteurGraphique(100, 36, 230), 120);
});

test('hauteurGraphique : sans mesure exploitable, la hauteur de repli', () => {
  assert.equal(hauteurGraphique(null, 36, 230), 230);
  assert.equal(hauteurGraphique(undefined, 36, 230), 230);
  assert.equal(hauteurGraphique(0, 36, 230), 230);
  assert.equal(hauteurGraphique(Number.NaN, 36, 230), 230);
});
