import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  buildTenantListQuery,
  createTenant,
  listTenants,
  revokeTenantInvitation,
  suspendTenant,
  tenantPath,
  updateTenant,
  type CreateTenantBody,
} from './platform-api';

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

const headerOf = (call: Call, name: string): string | undefined => {
  const h = call.init.headers as Record<string, string>;
  const key = Object.keys(h).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? h[key] : undefined;
};

test('liste : requête construite sans les valeurs par défaut du serveur', () => {
  assert.equal(buildTenantListQuery({}), '');
  assert.equal(buildTenantListQuery({ page: 1, pageSize: 25, search: '  ', status: '' }), '');
  assert.equal(buildTenantListQuery({ search: ' Alpha ', status: 'suspended', page: 3 }), '?search=Alpha&status=suspended&page=3');
  assert.equal(buildTenantListQuery({ status: 'active', pageSize: 50 }), '?status=active&pageSize=50');
});

test('liste : recherche encodée, bornée à 200 caractères, page et taille bornées', () => {
  assert.equal(buildTenantListQuery({ search: 'a&b=c' }), '?search=a%26b%3Dc');
  const long = buildTenantListQuery({ search: 'x'.repeat(500) });
  assert.equal(long, `?search=${'x'.repeat(200)}`);
  assert.equal(buildTenantListQuery({ page: -4 }), '');
  assert.equal(buildTenantListQuery({ page: 2.9, pageSize: 1000 }), '?page=2&pageSize=100');
  assert.equal(buildTenantListQuery({ status: 'inconnu' as never }), '');
});

test('chemin : identifiant entier positif exigé', () => {
  assert.equal(tenantPath(12), '/platform/tenants/12');
  assert.equal(tenantPath(12, '/admins'), '/platform/tenants/12/admins');
  assert.throws(() => tenantPath(0), RangeError);
  assert.throws(() => tenantPath(1.5), RangeError);
  assert.throws(() => tenantPath(Number.NaN), RangeError);
});

test('listTenants : GET sur platform/tenants avec la requête', async () => {
  stub(200, { items: [], total: 0, page: 2, pageSize: 25 });
  await listTenants({ search: 'al', status: 'active', page: 2 });
  assert.equal(calls[0]!.url, '/api/platform/tenants?search=al&status=active&page=2');
  assert.equal(calls[0]!.init.method, undefined);
});

test('createTenant : POST avec l’en-tête Idempotency-Key et le corps tel quel', async () => {
  stub(201, { tenantId: 1, slug: 'a', name: 'A', status: 'active', replayed: false });
  const body: CreateTenantBody = {
    name: 'A',
    slug: 'a',
    locale: 'fr',
    timeZone: 'UTC',
    firstAdmin: { mode: 'invitation', name: 'Awa', email: 'awa@a.test' },
  };
  await createTenant(body, 'cle-de-test-0001');
  const call = calls[0]!;
  assert.equal(call.url, '/api/platform/tenants');
  assert.equal(call.init.method, 'POST');
  assert.equal(headerOf(call, 'Idempotency-Key'), 'cle-de-test-0001');
  assert.deepEqual(JSON.parse(call.init.body as string), body);
});

test('suspension et modification : routes et corps', async () => {
  stub(200, { tenantId: 4, status: 'suspended', changed: false, at: '2026-12-18T00:00:00Z' });
  const result = await suspendTenant(4, 'Impayé');
  assert.equal(result.changed, false);
  assert.equal(calls[0]!.url, '/api/platform/tenants/4/suspend');
  assert.deepEqual(JSON.parse(calls[0]!.init.body as string), { reason: 'Impayé' });
  stub(200, {});
  await updateTenant(4, { name: 'Neuf', legalName: null });
  assert.equal(calls[0]!.init.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0]!.init.body as string), { name: 'Neuf', legalName: null });
});

test('révocation : DELETE, réponse 204 sans corps', async () => {
  stub(204, null);
  const result = await revokeTenantInvitation(4, 9);
  assert.equal(result, undefined);
  assert.equal(calls[0]!.url, '/api/platform/tenants/4/invitations/9');
  assert.equal(calls[0]!.init.method, 'DELETE');
});
