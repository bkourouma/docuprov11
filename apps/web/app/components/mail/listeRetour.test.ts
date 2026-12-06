// Tests de l'adresse de retour vers une liste de courriers.
// Lancer : cd apps/web && npx tsx --test app/components/mail/listeRetour.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  choisirAdresseRetour,
  choisirRetour,
  cleListeRetour,
  memoriserAdresse,
  type StockageRetour,
} from './listeRetour';

const LISTE = '/courriers/controle';

function faux(): StockageRetour & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

test('valeur absente ou vide : la liste par défaut', () => {
  assert.equal(choisirAdresseRetour(null, LISTE), LISTE);
  assert.equal(choisirAdresseRetour(undefined, LISTE), LISTE);
  assert.equal(choisirAdresseRetour('', LISTE), LISTE);
});

test('adresse valide, avec ou sans paramètres', () => {
  assert.equal(choisirAdresseRetour(LISTE, LISTE), LISTE);
  assert.equal(
    choisirAdresseRetour('/courriers/controle?page=2&pageSize=50', LISTE),
    '/courriers/controle?page=2&pageSize=50',
  );
  assert.equal(choisirAdresseRetour('/courriers/controle#haut', LISTE), '/courriers/controle#haut');
});

test('autre liste, URL absolue, //hôte, javascript:, préfixe trompeur : refusés', () => {
  for (const bad of [
    '/courriers/parapheur?page=2',
    'http://evil.example/courriers/controle',
    'https://evil.example',
    '//evil.example',
    '//evil',
    'javascript:alert(1)',
    '/courriers/controle-x',
    '/courriers/controle/42',
    '/courriers/controlex?page=2',
  ]) {
    assert.equal(choisirAdresseRetour(bad, LISTE), LISTE, bad);
  }
});

test('mémorisation puis lecture par liste', () => {
  const s = faux();
  memoriserAdresse(s, LISTE, '/courriers/controle?page=3');
  assert.equal(s.data.get(cleListeRetour(LISTE)), '/courriers/controle?page=3');
  assert.equal(choisirRetour(s, LISTE), '/courriers/controle?page=3');
  assert.equal(choisirRetour(s, '/courriers/suivi'), '/courriers/suivi');
});

test('stockage absent ou qui échoue : jamais d’exception', () => {
  assert.equal(choisirRetour(null, LISTE), LISTE);
  memoriserAdresse(null, LISTE, LISTE);
  const casse: StockageRetour = {
    getItem: () => {
      throw new Error('refusé');
    },
    setItem: () => {
      throw new Error('plein');
    },
  };
  memoriserAdresse(casse, LISTE, LISTE);
  assert.equal(choisirRetour(casse, LISTE), LISTE);
});
