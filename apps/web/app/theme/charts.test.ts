import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fmtBytes, fmtDateFr, fmtInt } from './charts';

const norm = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');

describe('formateurs de graphique', () => {
  it('fmtDateFr : français par défaut, entrée non datée rendue telle quelle', () => {
    assert.equal(fmtDateFr('2026-12-09'), '09/12/2026');
    assert.equal(fmtDateFr('2026-12-09T10:00:00Z'), '09/12/2026');
    assert.equal(fmtDateFr('hier'), 'hier');
    assert.equal(fmtDateFr(null), '');
    assert.equal(fmtDateFr(undefined, 'ar'), '');
  });
  it('fmtDateFr : autres langues, jour calendaire sans décalage de fuseau', () => {
    assert.equal(fmtDateFr('2026-12-09', 'en'), '09/12/2026');
    assert.equal(fmtDateFr('2026-12-09', 'es'), '9/12/26');
    assert.match(fmtDateFr('2026-12-09', 'ar'), /9\W*\/12\W*\/2026/);
    assert.equal(fmtDateFr('texte', 'en'), 'texte');
  });
  it('fmtInt : séparateur de milliers de la langue', () => {
    assert.equal(norm(fmtInt(11020)), '11 020');
    assert.equal(fmtInt(11020, 'en'), '11,020');
    assert.equal(fmtInt(null), '0');
    assert.equal(fmtInt(11020, 'ar'), '11,020');
  });
  it('fmtBytes : unités françaises en fr, internationales sinon', () => {
    assert.equal(fmtBytes(0), '0 o');
    assert.equal(norm(fmtBytes(1536)), '1,5 Ko');
    assert.equal(norm(fmtBytes(5 * 1024 * 1024)), '5 Mo');
    assert.equal(fmtBytes(1536, 'en'), '1.5 kB');
    assert.equal(fmtBytes(1536, 'ar'), '1.5 كيلوبايت');
  });
});
