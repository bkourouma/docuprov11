import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { buildAuditQuery } from '../../lib/platform-ops-api';
import {
  DETAILS_CELL_MAX,
  detailsPretty,
  detailsText,
  emptyAuditFilters,
  filtersToQuery,
  firstPage,
  goNext,
  goPrevious,
  hasDetails,
  isSensitiveKey,
  objectLabel,
  objectText,
  pageQuery,
  sanitizeDetails,
  validateAuditFilters,
} from './audit-logic';

test('filtres : valeurs vides acceptées, invalides signalées', () => {
  assert.deepEqual(validateAuditFilters(emptyAuditFilters()), {});
  const errors = validateAuditFilters({ tenantId: '0', actorAccountId: 'abc', action: 'x'.repeat(81) });
  assert.deepEqual(Object.keys(errors).sort(), ['action', 'actorAccountId', 'tenantId']);
  assert.deepEqual(validateAuditFilters({ tenantId: '12', actorAccountId: '3', action: 'tenant.suspend' }), {});
});

test('filtres -> requête : seuls les filtres valides sont émis', () => {
  assert.deepEqual(filtersToQuery({ tenantId: ' 12 ', actorAccountId: '', action: ' tenant.suspend ' }), {
    tenantId: 12,
    action: 'tenant.suspend',
  });
  assert.deepEqual(filtersToQuery({ tenantId: 'x', actorAccountId: '-1', action: '' }), {});
});

test('construction de la requête : paramètres exacts du serveur, curseur et taille par défaut omise', () => {
  assert.equal(buildAuditQuery({}), '');
  assert.equal(buildAuditQuery({ tenantId: 3, actorAccountId: 9, action: 'tenant.create' }), '?tenantId=3&actorAccountId=9&action=tenant.create');
  assert.equal(buildAuditQuery({ before: '1234', limit: 50 }), '?before=1234');
  assert.equal(buildAuditQuery({ limit: 100 }), '?limit=100');
  assert.equal(buildAuditQuery({ limit: 5000 }), '?limit=200');
  assert.equal(buildAuditQuery({ before: '12a' }), '');
  assert.equal(buildAuditQuery({ before: '1'.repeat(19) }), '');
  assert.equal(buildAuditQuery({ tenantId: 0, actorAccountId: -2, action: '  ' }), '');
  assert.equal(buildAuditQuery({ action: 'a&b=c' }), '?action=a%26b%3Dc');
  assert.equal(buildAuditQuery({ action: 'x'.repeat(81) }), '');
});

test('pagination par curseur : suivant, précédent, retour à la première page', () => {
  let state = firstPage();
  assert.deepEqual(pageQuery({ tenantId: 2 }, state), { tenantId: 2, before: null, limit: 50 });
  state = goNext(state, '900');
  assert.deepEqual(state, { current: '900', previous: [null] });
  state = goNext(state, '800');
  assert.deepEqual(state, { current: '800', previous: [null, '900'] });
  assert.equal(buildAuditQuery(pageQuery({}, state)), '?before=800');
  state = goPrevious(state);
  assert.deepEqual(state, { current: '900', previous: [null] });
  state = goPrevious(state);
  assert.deepEqual(state, firstPage());
  assert.deepEqual(goPrevious(firstPage()), firstPage());
  // Un curseur absent ou mal formé ne change rien.
  assert.deepEqual(goNext(firstPage(), null), firstPage());
  assert.deepEqual(goNext(firstPage(), 'abc'), firstPage());
});

test('champs sensibles : reconnus par nom, jamais affichés', () => {
  for (const key of ['password', 'newPassword', 'passwd', 'apiKey', 'api_key', 'secretValue', 'accessToken', 'authorization', 'passwordHash', 'cookie', 'creationKey', 'jeton', 'mot_de_passe']) {
    assert.equal(isSensitiveKey(key), true, key);
  }
  for (const key of ['login', 'kind', 'value', 'reason', 'count']) assert.equal(isSensitiveKey(key), false, key);
  const text = detailsText({ login: 'exploit', password: 'x', nested: { token: 'y', ok: 1 }, list: [{ apiKey: 'z', n: 2 }] });
  assert.equal(text, '{"login":"exploit","nested":{"ok":1},"list":[{"n":2}]}');
  assert.ok(!/password|token|apiKey|"x"|"y"|"z"/.test(text));
  assert.ok(!/password|token/.test(detailsPretty({ password: 'p', a: { token: 't', b: 1 } })));
});

test('détails : texte seulement, tronqué, entrées dangereuses écartées', () => {
  assert.equal(detailsText(null), '');
  assert.equal(detailsText(undefined), '');
  assert.equal(detailsText({}), '');
  assert.equal(hasDetails({}), false);
  assert.equal(hasDetails({ a: 1 }), true);
  const long = detailsText({ note: 'x'.repeat(5000) });
  assert.ok(long.length <= DETAILS_CELL_MAX + 1);
  assert.ok(long.endsWith('…'));
  // Du HTML reste du texte : rien n'est interprété ni retiré, l'écran l'affiche échappé.
  assert.equal(detailsText({ html: '<img src=x onerror=alert(1)>' }), '{"html":"<img src=x onerror=alert(1)>"}');
  const proto = JSON.parse('{"__proto__":{"polluted":true},"a":1}');
  assert.equal(detailsText(proto), '{"a":1}');
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});

test('détails : profondeur et nombre de clés bornés', () => {
  const deep = { a: { b: { c: { d: { e: 'trop profond' } } } } };
  assert.equal(JSON.stringify(sanitizeDetails(deep)), '{"a":{"b":{"c":{"d":"…"}}}}');
  const many: Record<string, number> = {};
  for (let i = 0; i < 100; i++) many[`k${i}`] = i;
  assert.equal(Object.keys(sanitizeDetails(many) as object).length, 40);
  assert.equal(detailsPretty({ a: 'x'.repeat(100) }, 20).length, 21);
});

test('objet concerné : type et identifiant sur une ligne', () => {
  assert.equal(objectLabel('account', '7'), 'account 7');
  assert.equal(objectLabel(null, null), '');
  assert.equal(objectLabel('connector_root', null), 'connector_root');
});

test('objet du journal : type connu traduit, type inconnu ou sans numéro laissé tel quel', () => {
  const t = createTranslator('fr').t;
  assert.equal(objectText('connector_root', '2', t), 'Racine n° 2');
  assert.equal(objectText('tenant_invitation', '5', t), 'Invitation n° 5');
  assert.equal(objectText('account', '7', t), 'Compte n° 7');
  assert.equal(objectText('tenant', '9', createTranslator('en').t), 'Organization no. 9');
  assert.equal(objectText('autre', '1', t), 'autre 1');
  assert.equal(objectText('tenant', null, t), 'tenant');
  assert.equal(objectText(null, null, t), '');
});
