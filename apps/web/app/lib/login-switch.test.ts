import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { ApiError } from './api';
import { decideAfterLogin } from './login-flow';
import { openPlatformConsole, switchToTenant } from './login-switch';
import { CAN_OPEN_PLATFORM_KEY, registerTenantCachePurger } from './tenant-session';

class MemStorage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}
type G = { window?: unknown };
const g = globalThis as unknown as G;
const w = () => g.window as { localStorage: MemStorage; sessionStorage: MemStorage };

beforeEach(() => {
  g.window = { localStorage: new MemStorage(), sessionStorage: new MemStorage() };
  w().localStorage.setItem('token', 'ANCIEN');
  w().localStorage.setItem('workflow-positions:1', '{}');
  w().sessionStorage.setItem('filtre', 'tenant-A');
});
afterEach(() => {
  delete g.window;
});

const sessionOf = (token: string, extra: Record<string, unknown> = {}) =>
  decideAfterLogin({
    accessToken: token,
    mustChangePwd: false,
    isAdmin: false,
    tenant: { tenantId: 2, name: 'B', slug: 'b' },
    ...extra,
  });

test('changement de tenant : purge l’ancien état, pose le nouveau jeton, recharge le tableau de bord', async () => {
  let purged = 0;
  const off = registerTenantCachePurger(() => (purged += 1));
  const calls: Array<[string, number]> = [];
  const reloads: string[] = [];
  await switchToTenant(2, {
    postSwitch: async (token, id) => {
      calls.push([token, id]);
      return sessionOf('NOUVEAU', { canOpenPlatform: true });
    },
    reload: (p) => reloads.push(p),
    token: 'ANCIEN',
  });
  off();
  assert.deepEqual(calls, [['ANCIEN', 2]]);
  assert.equal(purged, 1);
  assert.equal(w().localStorage.getItem('token'), 'NOUVEAU');
  assert.equal(w().localStorage.getItem('workflow-positions:1'), null);
  assert.equal(w().sessionStorage.getItem('filtre'), null);
  assert.equal(w().localStorage.getItem(CAN_OPEN_PLATFORM_KEY), '1');
  assert.deepEqual(reloads, ['/dashboards']);
});

test('changement de tenant refusé : la session en place est intacte', async () => {
  await assert.rejects(
    switchToTenant(2, {
      postSwitch: async () => {
        throw new ApiError(403, { code: 'TENANT_SUSPENDED' });
      },
      reload: () => assert.fail('pas de rechargement'),
      token: 'ANCIEN',
    }),
    (e: unknown) => e instanceof ApiError && e.code === 'TENANT_SUSPENDED',
  );
  assert.equal(w().localStorage.getItem('token'), 'ANCIEN');
  assert.equal(w().sessionStorage.getItem('filtre'), 'tenant-A');
});

test('réponse inattendue au changement : rien n’est purgé', async () => {
  await assert.rejects(
    switchToTenant(2, { postSwitch: async () => ({ kind: 'invalid' }), reload: () => undefined, token: 'ANCIEN' }),
  );
  assert.equal(w().localStorage.getItem('token'), 'ANCIEN');
});

test('sans jeton : refus sans appel', async () => {
  await assert.rejects(
    switchToTenant(2, {
      token: null,
      postSwitch: async () => assert.fail('pas d’appel'),
    }),
    (e: unknown) => e instanceof ApiError && e.status === 401,
  );
});

test('console exploitant : session d’exploitant posée, /platform', async () => {
  const reloads: string[] = [];
  await openPlatformConsole({
    token: 'ANCIEN',
    postPlatform: async () => decideAfterLogin({ accessToken: 'PLAT', platform: true, isOperator: true, isAdmin: false, mustChangePwd: false }),
    reload: (p) => reloads.push(p),
  });
  assert.equal(w().localStorage.getItem('token'), 'PLAT');
  assert.equal(w().sessionStorage.getItem('filtre'), null);
  assert.deepEqual(reloads, ['/platform']);
  await assert.rejects(
    openPlatformConsole({ token: 'X', postPlatform: async () => sessionOf('Z'), reload: () => undefined }),
  );
});
