// Tests de l'ordre de la liste des connecteurs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newestFirst } from '../../lib/connecteurs';

const ids = (rows: { gedSourceConnectorId: number }[]) => rows.map((r) => r.gedSourceConnectorId);

test('newestFirst : le connecteur le plus récent en tête, entrée intacte', () => {
  const rows = [1, 7, 3].map((gedSourceConnectorId) => ({ gedSourceConnectorId }));
  assert.deepEqual(ids(newestFirst(rows)), [7, 3, 1]);
  assert.deepEqual(ids(rows), [1, 7, 3]);
  assert.deepEqual(newestFirst([]), []);
});
