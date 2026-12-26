import assert from 'node:assert/strict';
import { test } from 'node:test';
import { relocateRequired, type SelectWrapper } from './select-required-logic';

function element(initial: Record<string, string>) {
  const attrs = new Map(Object.entries(initial));
  return {
    attrs,
    getAttribute: (n: string) => attrs.get(n) ?? null,
    setAttribute: (n: string, v: string) => void attrs.set(n, v),
    removeAttribute: (n: string) => void attrs.delete(n),
  };
}

test('aria-required passe de l’enveloppe à la saisie', () => {
  const input = element({});
  const wrapper = element({ 'aria-required': 'true' });
  relocateRequired({ ...wrapper, querySelector: () => input } satisfies SelectWrapper);
  assert.equal(wrapper.attrs.has('aria-required'), false);
  assert.equal(input.attrs.get('aria-required'), 'true');
});

test('sans saisie, l’attribut reste où il est', () => {
  const wrapper = element({ 'aria-required': 'true' });
  relocateRequired({ ...wrapper, querySelector: () => null } satisfies SelectWrapper);
  assert.equal(wrapper.attrs.get('aria-required'), 'true');
});
