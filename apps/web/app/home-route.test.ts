import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MODULES, isRouteDenied } from './components/nav';
import { firstAllowedPath, loginDestination } from './home-route';

const compte = (menuKeys: string[], extra: { isAdmin?: boolean; role?: { roleId: number; name: string } } = {}) => ({
  isAdmin: false,
  role: null,
  menuKeys,
  ...extra,
});

test('le tableau de bord quand le menu est détenu', () => {
  assert.equal(firstAllowedPath(compte(['/', '/search', '/dashboards'])), '/dashboards');
});

test('sans le menu du tableau de bord : premier écran autorisé, dans l’ordre de la navigation', () => {
  assert.equal(firstAllowedPath(compte(['/', '/admin/dossiers', '/search'])), '/search');
  assert.equal(firstAllowedPath(compte(['/', '/admin/dossiers'])), '/admin/dossiers');
});

const role = { roleId: 1, name: 'Agent' };

test('rôle avec un seul menu : ce menu passe avant la boîte de tâches', () => {
  assert.equal(firstAllowedPath(compte(['/', '/admin/dossiers'], { role })), '/admin/dossiers');
});

test('rôle sans menu : la boîte de tâches', () => {
  assert.equal(firstAllowedPath(compte(['/'], { role })), '/workflows/boite');
});

test('sans rôle : la boîte de tâches', () => {
  assert.equal(firstAllowedPath(compte(['/'])), '/workflows/boite');
  assert.equal(firstAllowedPath(compte([])), '/workflows/boite');
});

test('administrateur : premier écran de la navigation, écrans ouverts à tous compris', () => {
  const keys = MODULES.flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => i.key)));
  assert.equal(firstAllowedPath(compte(keys, { isAdmin: true })), '/dashboards');
  assert.equal(firstAllowedPath(compte(['/'], { isAdmin: true })), '/workflows/boite');
});

test('menus inconnus : le tableau de bord, jamais la racine', () => {
  assert.equal(firstAllowedPath(null), '/dashboards');
  assert.equal(firstAllowedPath({ isAdmin: false }), '/dashboards');
});

test('après connexion : la page demandée, sinon la racine', () => {
  assert.equal(loginDestination(''), '/');
  assert.equal(loginDestination('?next=%2Fsearch'), '/search');
  assert.equal(loginDestination('?next=%2F%2Fevil.example'), '/');
});

// La racine redirige vers cette destination : ni « / » (boucle), ni un écran refusé.
test('la destination n’est jamais la racine', () => {
  const keys = MODULES.flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => i.key)));
  const identities = [
    null,
    compte([]),
    compte(['/']),
    compte(['/', ...keys]),
    compte(['/'], { isAdmin: true }),
    compte(['/'], { role }),
    ...keys.map((key) => compte(['/', key])),
    ...keys.map((key) => compte(['/', key], { role })),
  ];
  for (const me of identities) {
    const cible = firstAllowedPath(me);
    assert.notEqual(cible, '/');
    assert.equal(isRouteDenied(cible, me), false, cible);
  }
});
