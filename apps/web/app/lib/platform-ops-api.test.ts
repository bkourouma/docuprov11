import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  buildConnectorRootsQuery,
  connectorRootPath,
  createConnectorRoot,
  createOperator,
  deactivateOperator,
  deleteConnectorRoot,
  getOperatorAiSettings,
  listAudit,
  listConnectorRoots,
  listOperators,
  operatorAiPath,
  reactivateOperator,
  updateOperatorAiSettings,
} from './platform-ops-api';

interface Call {
  url: string;
  init: RequestInit;
}

const realFetch = globalThis.fetch;
let calls: Call[] = [];

function stub(status: number, body: unknown) {
  calls = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(status === 204 ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

test('exploitants : routes et méthodes', async () => {
  stub(200, []);
  await listOperators();
  assert.match(calls[0]!.url, /\/platform\/operators$/);
  assert.ok(!calls[0]!.init.method || calls[0]!.init.method === 'GET');

  stub(201, { accountId: 9 });
  await createOperator({ login: 'op', firstName: 'A', lastName: 'B', password: 'x'.repeat(12) });
  assert.match(calls[0]!.url, /\/platform\/operators$/);
  assert.equal(calls[0]!.init.method, 'POST');
  assert.deepEqual(Object.keys(JSON.parse(calls[0]!.init.body as string)).sort(), ['firstName', 'lastName', 'login', 'password']);

  stub(200, { accountId: 9 });
  await deactivateOperator(9);
  assert.match(calls[0]!.url, /\/platform\/operators\/9\/deactivate$/);
  assert.equal(calls[0]!.init.method, 'POST');
  await reactivateOperator(9);
  assert.match(calls[1]!.url, /\/platform\/operators\/9\/reactivate$/);
});

test('racines : filtre par tenant, création, suppression 204', async () => {
  assert.equal(buildConnectorRootsQuery(), '');
  assert.equal(buildConnectorRootsQuery(0), '');
  assert.equal(buildConnectorRootsQuery(null), '');
  assert.equal(buildConnectorRootsQuery(7), '?tenantId=7');
  assert.equal(connectorRootPath(4), '/platform/connector-roots/4');
  assert.throws(() => connectorRootPath(0));

  stub(200, []);
  await listConnectorRoots(7);
  assert.match(calls[0]!.url, /\/platform\/connector-roots\?tenantId=7$/);

  stub(201, { connectorRootId: 1 });
  await createConnectorRoot({ tenantId: 7, kind: 'folder', value: '/srv/x' });
  assert.equal(calls[0]!.init.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0]!.init.body as string), { tenantId: 7, kind: 'folder', value: '/srv/x' });

  stub(204, null);
  const out = await deleteConnectorRoot(4);
  assert.equal(out, undefined);
  assert.equal(calls[0]!.init.method, 'DELETE');
  assert.match(calls[0]!.url, /\/platform\/connector-roots\/4$/);
});

test('journal : requête GET avec filtres et curseur', async () => {
  stub(200, { items: [], nextBefore: null });
  const page = await listAudit({ tenantId: 3, before: '500', limit: 50 });
  assert.deepEqual(page, { items: [], nextBefore: null });
  assert.match(calls[0]!.url, /\/platform\/audit\?tenantId=3&before=500$/);
  assert.ok(!calls[0]!.init.method || calls[0]!.init.method === 'GET');
});

test('réglages IA : GET puis PUT sur le tenant visé', async () => {
  assert.equal(operatorAiPath(12), '/platform/tenants/12/ai-settings');
  assert.throws(() => operatorAiPath(0));
  assert.throws(() => operatorAiPath(Number.NaN));

  stub(200, { tenantId: 12 });
  await getOperatorAiSettings(12);
  assert.match(calls[0]!.url, /\/platform\/tenants\/12\/ai-settings$/);

  stub(200, { tenantId: 12 });
  await updateOperatorAiSettings(12, { provider: 'x', timeoutSeconds: 30 });
  assert.equal(calls[0]!.init.method, 'PUT');
  assert.deepEqual(JSON.parse(calls[0]!.init.body as string), { provider: 'x', timeoutSeconds: 30 });
});
