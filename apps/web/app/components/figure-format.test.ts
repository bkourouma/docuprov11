import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { figureText } from './figure-format';

describe('figureText', () => {
  it('sépare les milliers d’un nombre, avec une espace insécable', () => {
    assert.equal(figureText(11020), '11\u00a0020');
    assert.equal(figureText(1234567), '1\u00a0234\u00a0567');
  });
  it('laisse un petit nombre tel quel', () => {
    assert.equal(figureText(14), '14');
    assert.equal(figureText(0), '0');
  });
  it('rend une chaîne sans la reformater', () => {
    assert.equal(figureText('11020'), '11020');
    assert.equal(figureText('93 %'), '93 %');
  });
  it('donne un tiret pour une valeur absente', () => {
    assert.equal(figureText(null), '—');
  });
  it('suit la langue demandée', () => {
    assert.equal(figureText(11020, 'en'), '11,020');
    assert.equal(figureText(11020, 'fr'), '11 020');
  });
});
