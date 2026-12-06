// Tests purs des filtres de propositions dans l'URL.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GovernanceKind } from '@archivage/types';
import { buildProposalsSearch, DEFAULT_PROPOSALS_STATE, parseProposalsUrl } from './proposals-url';

test('parseProposalsUrl : valeurs par défaut', () => {
  assert.deepEqual(parseProposalsUrl(''), DEFAULT_PROPOSALS_STATE);
});

test('parseProposalsUrl : lit nature, statut, confiance, groupe et page', () => {
  const s = parseProposalsUrl(`?nature=${GovernanceKind.Sensibilite}&statut=2&confiance=0.7&groupe=dup%3A12&page=3`);
  assert.deepEqual(s, {
    kind: GovernanceKind.Sensibilite,
    status: 2,
    minConfidence: 0.7,
    groupKey: 'dup:12',
    page: 3,
  });
});

test('parseProposalsUrl : « tous » les statuts', () => {
  assert.equal(parseProposalsUrl('statut=tous').status, 'all');
});

test('parseProposalsUrl : valeurs invalides ignorées', () => {
  assert.deepEqual(parseProposalsUrl('nature=inconnue&statut=9&confiance=abc&page=0'), DEFAULT_PROPOSALS_STATE);
  assert.equal(parseProposalsUrl('confiance=3').minConfidence, 0);
  assert.equal(parseProposalsUrl('page=-2').page, 1);
});

test('buildProposalsSearch : retire les valeurs par défaut', () => {
  assert.equal(buildProposalsSearch('', DEFAULT_PROPOSALS_STATE), '');
});

test('buildProposalsSearch : écrit les filtres et garde les paramètres étrangers', () => {
  const out = buildProposalsSearch('?x=1', {
    kind: GovernanceKind.DoublonExact,
    status: 'all',
    minConfidence: 0.5,
    groupKey: 'dup:7',
    page: 2,
  });
  const p = new URLSearchParams(out);
  assert.equal(p.get('x'), '1');
  assert.equal(p.get('nature'), GovernanceKind.DoublonExact);
  assert.equal(p.get('statut'), 'tous');
  assert.equal(p.get('confiance'), '0.5');
  assert.equal(p.get('groupe'), 'dup:7');
  assert.equal(p.get('page'), '2');
});

test('aller-retour : ce qui est écrit est relu à l’identique', () => {
  const state = { kind: GovernanceKind.DonneesPersonnelles, status: 1, minConfidence: 0.9, groupKey: undefined, page: 4 };
  assert.deepEqual(parseProposalsUrl(buildProposalsSearch('', state)), state);
});
