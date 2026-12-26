import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, test } from 'node:test';
import {
  clearOperatorMustChangePwd,
  operatorMustChangePwd,
  handleForeignTokenChange,
  handleRestoredPage,
  watchRestoredPage,
  CAN_OPEN_PLATFORM_KEY,
  canOpenPlatform,
  closeSession,
  openSession,
  purgeTenantScopedState,
  registerTenantCachePurger,
} from './tenant-session';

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

beforeEach(() => {
  g.window = { localStorage: new MemStorage(), sessionStorage: new MemStorage() };
});
afterEach(() => {
  delete g.window;
});

const w = () => g.window as { localStorage: MemStorage; sessionStorage: MemStorage };

test('la purge vide le jeton, le sessionStorage et les clés de tenant, garde les préférences d’interface', () => {
  w().localStorage.setItem('token', 'A');
  w().localStorage.setItem('da-sider-collapsed', '1');
  w().localStorage.setItem('workflow-positions:12', '{}');
  w().sessionStorage.setItem('inbox-memory', 'x');
  purgeTenantScopedState();
  assert.equal(w().localStorage.getItem('token'), null);
  assert.equal(w().localStorage.getItem('workflow-positions:12'), null);
  assert.equal(w().sessionStorage.getItem('inbox-memory'), null);
  assert.equal(w().localStorage.getItem('da-sider-collapsed'), '1');
});

test('openSession purge l’ancien état avant de poser le nouveau jeton (changement de tenant)', () => {
  w().localStorage.setItem('token', 'tenantA');
  w().sessionStorage.setItem('filters', 'tenantA');
  openSession('tenantB');
  assert.equal(w().localStorage.getItem('token'), 'tenantB');
  assert.equal(w().sessionStorage.getItem('filters'), null);
});

test('les purgeurs de cache en mémoire sont appelés au changement de session et à la fermeture', () => {
  let calls = 0;
  const off = registerTenantCachePurger(() => {
    calls += 1;
  });
  openSession('t1');
  closeSession();
  assert.equal(calls, 2);
  off();
  closeSession();
  assert.equal(calls, 2);
});

test('un purgeur qui lève n’empêche ni la purge ni les autres purgeurs', () => {
  let ok = 0;
  const a = registerTenantCachePurger(() => {
    throw new Error('x');
  });
  const b = registerTenantCachePurger(() => {
    ok += 1;
  });
  w().localStorage.setItem('token', 'A');
  closeSession();
  assert.equal(ok, 1);
  assert.equal(w().localStorage.getItem('token'), null);
  a();
  b();
});

test('l’indicateur « console exploitant » est posé à la connexion et effacé à la fermeture', () => {
  openSession('t', { canOpenPlatform: true });
  assert.equal(canOpenPlatform(), true);
  assert.equal(w().localStorage.getItem(CAN_OPEN_PLATFORM_KEY), '1');
  closeSession();
  assert.equal(canOpenPlatform(), false);
});

test('hors navigateur, rien ne lève', () => {
  delete g.window;
  assert.doesNotThrow(() => {
    purgeTenantScopedState();
    openSession('x');
    closeSession();
  });
  assert.equal(canOpenPlatform(), false);
});

test('jeton changé dans un autre onglet : sessionStorage et caches purgés, onglet rechargé, jeton partagé conservé', () => {
  w().localStorage.setItem('token', 'nouveau');
  w().sessionStorage.setItem('filtres', 'ancien tenant');
  let purged = 0;
  const off = registerTenantCachePurger(() => {
    purged += 1;
  });
  let reloads = 0;
  const handled = handleForeignTokenChange({ key: 'token', oldValue: 'ancien', newValue: 'nouveau' }, () => {
    reloads += 1;
  });
  assert.equal(handled, true);
  assert.equal(reloads, 1);
  assert.equal(purged, 1);
  assert.equal(w().sessionStorage.getItem('filtres'), null);
  assert.equal(w().localStorage.getItem('token'), 'nouveau');
  off();
});

test('autre clé ou valeur inchangée : rien n’est purgé ni rechargé', () => {
  w().sessionStorage.setItem('filtres', 'x');
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };
  assert.equal(handleForeignTokenChange({ key: 'da-sider-collapsed', oldValue: '0', newValue: '1' }, reload), false);
  assert.equal(handleForeignTokenChange({ key: 'token', oldValue: 'a', newValue: 'a' }, reload), false);
  assert.equal(reloads, 0);
  assert.equal(w().sessionStorage.getItem('filtres'), 'x');
});

test('exploitant : l’obligation de changer le mot de passe suit la session et est purgée avec elle', () => {
  openSession('plateforme', { operatorMustChangePwd: true });
  assert.equal(operatorMustChangePwd(), true);
  clearOperatorMustChangePwd();
  assert.equal(operatorMustChangePwd(), false);
  openSession('plateforme', { operatorMustChangePwd: true });
  closeSession();
  assert.equal(operatorMustChangePwd(), false);
  openSession('tenant');
  assert.equal(operatorMustChangePwd(), false);
});

test('page reprise du cache d’historique : rechargée seulement si le jeton a changé', () => {
  let reloads = 0;
  const reload = () => {
    reloads += 1;
  };
  w().localStorage.setItem('token', 'B');
  w().sessionStorage.setItem('filtres', 'ancien');
  assert.equal(handleRestoredPage({ persisted: false }, 'A', 'B', reload), false);
  assert.equal(handleRestoredPage({ persisted: true }, 'B', 'B', reload), false);
  assert.equal(w().sessionStorage.getItem('filtres'), 'ancien');
  assert.equal(handleRestoredPage({ persisted: true }, 'A', 'B', reload), true);
  assert.equal(reloads, 1);
  assert.equal(w().sessionStorage.getItem('filtres'), null);
  // Le jeton de la nouvelle session, partagé entre onglets, n'est pas touché.
  assert.equal(w().localStorage.getItem('token'), 'B');
});

test('abonnement pageshow : jetons lus à l’événement, désabonnement effectif', () => {
  const target = new EventTarget();
  let builtWith = 'A';
  let current = 'A';
  let reloads = 0;
  const stop = watchRestoredPage(target, () => builtWith, () => current, () => {
    reloads += 1;
  });
  const show = (persisted: boolean) => target.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
  show(true);
  current = 'B';
  show(false);
  assert.equal(reloads, 0);
  show(true);
  assert.equal(reloads, 1);
  builtWith = 'B';
  show(true);
  assert.equal(reloads, 1);
  stop();
  current = 'C';
  show(true);
  assert.equal(reloads, 1);
});

test('la coque branche le retour arrière sur la fenêtre, avec le jeton de l’identité affichée', () => {
  const shell = readFileSync(new URL('../components/AuthShell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /return watchRestoredPage\(window, \(\) => builtWithRef\.current, readToken,/);
  assert.match(shell, /builtWithRef\.current = read\.stamp\.token;/);
});
