// Tests de la règle de droit des écrans de navigation (menu, palette, page demandée par son adresse).
// Lancer : cd apps/web && npx tsx --test app/components/access-guard.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isCommandAllowed } from './command-search';
import { HIDDEN_ROUTE_KEYS, NAV_FLAT, allowedNavKeys, isNavItemAllowed, isRouteDenied, type NavIdentity } from './nav';

const agent = (menuKeys: string[] = []): NavIdentity => ({
  isAdmin: false,
  role: { roleId: 1, name: 'Agent' },
  menuKeys,
});

const ECRANS_GARDES = [
  '/courriers/enregistrement',
  '/courriers/depart',
  ...NAV_FLAT.map((i) => i.key).filter((k) => k.startsWith('/admin/courriers/')),
  '/dashboards',
];

test('un écran demandé par son adresse est refusé sans sa clé et ouvert avec', () => {
  assert.ok(ECRANS_GARDES.length > 3, 'les écrans /admin/courriers/* sont absents de NAV');
  for (const path of ECRANS_GARDES) {
    assert.equal(isRouteDenied(path, agent()), true, `sans la clé : ${path}`);
    assert.equal(isRouteDenied(`${path}/`, agent()), true, `barre finale : ${path}`);
    assert.equal(isRouteDenied(path, agent([path])), false, `avec la clé : ${path}`);
  }
});

test('les fiches, le profil et les écrans hors menu restent ouverts', () => {
  for (const path of [
    '/',
    '/profil',
    '/admin',
    '/courriers/suivi/42',
    '/espaces/3',
    '/workflows/instances/7',
  ]) {
    assert.equal(isRouteDenied(path, agent()), false, path);
  }
});

test('un écran masqué du catalogue est refusé sans sa clé et ouvert avec', () => {
  for (const path of HIDDEN_ROUTE_KEYS) {
    assert.equal(isRouteDenied(path, agent()), true, `sans la clé : ${path}`);
    assert.equal(isRouteDenied(path, agent([path])), false, `avec la clé : ${path}`);
    assert.equal(isRouteDenied(path, null), false, `identité inconnue : ${path}`);
  }
});

test('une permission alternative ouvre l’écran', () => {
  assert.equal(isRouteDenied('/courriers/suivi', agent()), true);
  assert.equal(isRouteDenied('/courriers/suivi', agent(['/courriers/suivi-dc'])), false);
});

test('un écran d’administration est ouvert à l’administrateur seulement, sans clé', () => {
  assert.equal(isRouteDenied('/admin/organisation', agent()), true);
  assert.equal(isRouteDenied('/admin/organisation', { isAdmin: true, role: null, menuKeys: [] }), false);
});

test('la boîte de tâches n’est jamais refusée par son adresse, même sans profil ni permission', () => {
  const identites: NavIdentity[] = [
    agent(),
    { isAdmin: true, role: null, menuKeys: [] },
    { isAdmin: false, role: null, menuKeys: [] },
    { isAdmin: false, menuKeys: ['/workflows/lancer'] },
  ];
  for (const me of identites) {
    // `/workflows` redirige vers la boîte : ni l'un ni l'autre n'est refusé.
    for (const path of ['/workflows', '/workflows/boite', '/workflows/boite/']) {
      assert.equal(isRouteDenied(path, me), false, path);
    }
  }
});

test('dans le menu, la boîte de tâches apparaît à tout profil et pas à un compte sans rôle', () => {
  const boite = '/workflows/boite';
  assert.deepEqual(allowedNavKeys(agent()), [boite]);
  assert.deepEqual(allowedNavKeys({ isAdmin: false, role: null, menuKeys: [] }), []);
});

test('sans identité ou sans menuKeys (backend pas à jour), rien n’est filtré', () => {
  for (const me of [null, { isAdmin: false }]) {
    assert.equal(allowedNavKeys(me), null);
    assert.equal(isRouteDenied('/courriers/depart', me), false);
    for (const item of NAV_FLAT) assert.equal(isNavItemAllowed(item, me), true, item.key);
  }
});

test('la palette propose exactement les écrans que le menu montre', () => {
  const identites: NavIdentity[] = [
    agent(),
    agent(['/courriers/suivi-dc', '/workflows/lancer']),
    agent(['/workflows/administration']),
    { isAdmin: true, role: null, menuKeys: [] },
    { isAdmin: false, role: null, menuKeys: ['/search'] },
  ];
  for (const me of identites) {
    const keys = allowedNavKeys(me);
    for (const item of NAV_FLAT) {
      assert.equal(isCommandAllowed({ ...item, keywords: [] }, keys), isNavItemAllowed(item, me), item.key);
    }
  }
});
