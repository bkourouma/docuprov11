import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKER, overflows, syncScrollRegion, type ScrollZone } from './table-scroll-logic';

function zone(sizes: Partial<ScrollZone> = {}, initial: Record<string, string> = {}) {
  const attrs = new Map(Object.entries(initial));
  let writes = 0;
  const el: ScrollZone = {
    scrollWidth: 300,
    clientWidth: 300,
    scrollHeight: 100,
    clientHeight: 100,
    getAttribute: (n) => attrs.get(n) ?? null,
    setAttribute: (n, v) => {
      writes += 1;
      attrs.set(n, v);
    },
    removeAttribute: (n) => {
      attrs.delete(n);
    },
    ...sizes,
  };
  return { el, attrs, writes: () => writes };
}

const both = { x: true, y: true };

test('débordement : seulement sur un axe qui défile, au-delà d’un pixel', () => {
  assert.equal(overflows(zone().el, both), false);
  assert.equal(overflows(zone({ scrollWidth: 301 }).el, both), false);
  assert.equal(overflows(zone({ scrollWidth: 600 }).el, both), true);
  assert.equal(overflows(zone({ scrollWidth: 600 }).el, { x: false, y: false }), false);
  assert.equal(overflows(zone({ scrollHeight: 400 }).el, { x: false, y: true }), true);
});

test('zone débordante : focalisable, région nommée, sans réécriture inutile', () => {
  const z = zone();
  syncScrollRegion(z.el, true, 'Tableau défilant');
  assert.equal(z.attrs.get('tabindex'), '0');
  assert.equal(z.attrs.get('role'), 'region');
  assert.equal(z.attrs.get('aria-label'), 'Tableau défilant');
  const before = z.writes();
  syncScrollRegion(z.el, true, 'Tableau défilant');
  assert.equal(z.writes(), before);
});

test('la zone qui ne déborde plus perd les attributs posés', () => {
  const z = zone();
  syncScrollRegion(z.el, true, 'Tableau défilant');
  syncScrollRegion(z.el, false, 'Tableau défilant');
  assert.equal(z.attrs.size, 0);
});

test('les attributs posés par un autre composant sont conservés', () => {
  const z = zone({}, { tabindex: '-1' });
  syncScrollRegion(z.el, true, 'Tableau défilant');
  syncScrollRegion(z.el, false, 'Tableau défilant');
  assert.deepEqual([...z.attrs], [['tabindex', '-1']]);
  assert.equal(z.attrs.has(MARKER), false);
});
