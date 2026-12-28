import assert from 'node:assert/strict';
import { test } from 'node:test';
import { qrIncidents } from './qr-incidents';

test('qrIncidents : rien à signaler sans incident', () => {
  assert.equal(qrIncidents(null), null);
  assert.equal(qrIncidents({}), null);
  assert.equal(qrIncidents({ qrIncidentCount: 0, qrReport: { rejectedQr: [] } }), null);
});

test('qrIncidents : seuls le fichier et la page sont repris', () => {
  const item = { file: 2, page: 5, targetKind: 'x', reason: 'y' };
  assert.deepEqual(qrIncidents({ qrIncidentCount: 1, qrReport: { rejectedQr: [item] } }), {
    count: 1,
    pages: [{ file: 2, page: 5 }],
  });
});

test('qrIncidents : un compte sans détail reste signalé', () => {
  assert.deepEqual(qrIncidents({ qrIncidentCount: 3 }), { count: 3, pages: [] });
});
