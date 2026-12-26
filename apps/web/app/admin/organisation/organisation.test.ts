import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { NAV_FLAT, MODULES } from '../../components/nav';
import { ApiError } from '../../lib/api';
import {
  MAX_ACTIVE_SCAN_AGENT_KEYS,
  TENANT_ADMIN_ERROR_TEXTS,
  isForbidden,
  pickAiSettings,
  tenantAdminErrorMessage,
  type IssuedScanAgentKey,
  type ScanAgentKeyItem,
  type TenantAiSettings,
  type TenantProfile,
} from '../../lib/tenant-admin-api';
import { buildProfilePayload, firstInvalidProfileField, hasProfileChanges, profileFormFrom, validateProfileForm } from './profile-logic';
import {
  CLOSED_REVEAL,
  acknowledgeReveal,
  activeKeyCount,
  canCloseReveal,
  closeReveal,
  createInFlightGuard,
  loadAfterFailure,
  isKeyLimitReached,
  keyRowActions,
  keyStatus,
  revealIssued,
  validateKeyName,
} from './cles-agent/scan-keys-logic';
import { aiSaveErrorMessage, buildAiPayload, hasAiChanges, thresholdRatio, validateAiForm } from './ia/ai-logic';

const en = createTranslator('en').t;

const profile: TenantProfile = {
  name: 'Archives de Conakry',
  slug: 'archives-conakry',
  legalName: null,
  logoFileName: null,
  contactEmail: 'contact@exemple.test',
  contactPhone: null,
  address: null,
  country: 'GN',
  locale: 'fr',
  timeZone: 'Africa/Conakry',
  status: 'active',
};

// --- Profil -------------------------------------------------------------------------------

test('profil : le formulaire reprend le profil, champs vides pour les valeurs absentes', () => {
  const v = profileFormFrom(profile);
  assert.equal(v.name, 'Archives de Conakry');
  assert.equal(v.legalName, '');
  assert.equal(v.country, 'GN');
});

test('profil : validation du nom, de l’e-mail et du pays', () => {
  const bad = { ...profileFormFrom(profile), name: ' A ', contactEmail: 'pas-un-mail', country: 'GIN' };
  const errors = validateProfileForm(bad);
  assert.ok(errors.name && errors.contactEmail && errors.country);
  assert.equal(firstInvalidProfileField(errors), 'name');
  assert.deepEqual(validateProfileForm(profileFormFrom(profile)), {});
  assert.equal(validateProfileForm(bad, en).contactEmail, 'This email address is not valid.');
});

test('profil : bornes de longueur du serveur', () => {
  const v = { ...profileFormFrom(profile), name: 'x'.repeat(201), address: 'a'.repeat(501), contactPhone: 'p'.repeat(61) };
  const errors = validateProfileForm(v);
  assert.ok(errors.name && errors.address && errors.contactPhone);
});

test('profil : la charge utile ne contient que les champs modifiés', () => {
  const same = buildProfilePayload(profile, profileFormFrom(profile));
  assert.deepEqual(same, {});
  assert.equal(hasProfileChanges(same), false);

  const changed = buildProfilePayload(profile, {
    ...profileFormFrom(profile),
    name: '  Archives nationales ',
    contactPhone: ' +224 600 00 00 00 ',
    contactEmail: '',
    country: 'gn',
  });
  assert.deepEqual(changed, { name: 'Archives nationales', contactPhone: '+224 600 00 00 00', contactEmail: null });
});

test('profil : jamais d’identifiant court, d’état, de langue ni de fuseau dans la charge utile', () => {
  const payload = buildProfilePayload(profile, { ...profileFormFrom(profile), name: 'Autre nom' });
  for (const forbidden of ['slug', 'status', 'locale', 'timeZone', 'logoFileName']) {
    assert.ok(!(forbidden in payload), forbidden);
  }
});

// --- Erreurs par code ------------------------------------------------------------------------

test('erreurs : NAME_UNAVAILABLE garde un message générique, traduit', () => {
  const e = new ApiError(409, { message: 'Nom indisponible', code: 'NAME_UNAVAILABLE' });
  const fr = tenantAdminErrorMessage(e);
  assert.equal(fr, 'Ce nom n’est pas disponible. Choisissez-en un autre.');
  assert.ok(!/autre organisation|déjà (pris|utilisé|porté)/i.test(fr));
  assert.equal(tenantAdminErrorMessage(e, en), 'This name is not available. Please choose another one.');
});

test('erreurs : plafond, clé déjà révoquée, réglage réservé', () => {
  for (const code of ['SCAN_AGENT_KEY_LIMIT', 'SCAN_AGENT_KEY_REVOKED', 'AI_FIELD_OPERATOR_ONLY']) {
    const e = new ApiError(409, { message: 'x', code });
    assert.equal(tenantAdminErrorMessage(e), TENANT_ADMIN_ERROR_TEXTS[code]);
    assert.notEqual(tenantAdminErrorMessage(e, en), TENANT_ADMIN_ERROR_TEXTS[code]);
  }
});

test('erreurs : sans code connu, repli commun ; 403 reconnu comme refus d’accès', () => {
  const e = new ApiError(500);
  assert.equal(tenantAdminErrorMessage(e, en), en('Le service est momentanément indisponible. Réessayez dans un instant.'));
  assert.equal(isForbidden(new ApiError(403, { message: 'Réservé aux administrateurs' })), true);
  assert.equal(isForbidden(new ApiError(409)), false);
  assert.equal(isForbidden(new Error('x')), false);
});

// --- Clés d'agent ----------------------------------------------------------------------------

const key = (id: number, revoked = false): ScanAgentKeyItem => ({
  id,
  name: `Poste ${id}`,
  keyPrefix: 'sak_ab12',
  createdAt: '2026-12-01T10:00:00.000Z',
  lastUsedAt: null,
  revokedAt: revoked ? '2026-12-02T10:00:00.000Z' : null,
});

const issued: IssuedScanAgentKey = {
  id: 7,
  name: 'Poste 7',
  keyPrefix: 'sak_ab12',
  createdAt: '2026-12-01T10:00:00.000Z',
  key: 'sak_ab12_SECRET_VALUE_0123456789',
  replacesLegacyKey: false,
};

test('clés : plafond de 50 clés ACTIVES (les révoquées ne comptent pas)', () => {
  assert.equal(MAX_ACTIVE_SCAN_AGENT_KEYS, 50);
  const forty9 = Array.from({ length: 49 }, (_, i) => key(i + 1));
  assert.equal(isKeyLimitReached(forty9), false);
  assert.equal(isKeyLimitReached([...forty9, key(50)]), true);
  const withRevoked = [...forty9, key(50, true), key(51, true)];
  assert.equal(activeKeyCount(withRevoked), 49);
  assert.equal(isKeyLimitReached(withRevoked), false);
});

test('clés : état et actions d’une ligne', () => {
  assert.equal(keyStatus(key(1)), 'active');
  assert.equal(keyStatus(key(2, true)), 'revoked');
  assert.deepEqual(keyRowActions(key(1)), { renew: true, revoke: true });
  assert.deepEqual(keyRowActions(key(2, true)), { renew: false, revoke: false });
});

test('clés : validation du libellé', () => {
  assert.ok(validateKeyName('   '));
  assert.ok(validateKeyName('x'.repeat(201)));
  assert.equal(validateKeyName(' Poste 1 '), undefined);
});

test('clé en clair : affichée une seule fois, absente de l’état après fermeture', () => {
  const shown = revealIssued(issued, 'issued');
  assert.equal(shown.phase, 'shown');
  assert.equal(shown.phase === 'shown' && shown.key, issued.key);

  // Fermeture refusée tant que la copie n'est pas confirmée : l'état reste inchangé.
  assert.equal(canCloseReveal(shown), false);
  assert.equal(closeReveal(shown), shown);

  const confirmed = acknowledgeReveal(shown, true);
  assert.equal(canCloseReveal(confirmed), true);
  const closed = closeReveal(confirmed);
  assert.deepEqual(closed, CLOSED_REVEAL);
  assert.ok(!JSON.stringify(closed).includes('SECRET_VALUE'));
  assert.ok(!JSON.stringify(closed).includes(issued.key));
});

test('clé en clair : décocher la confirmation referme le verrou ; état fermé inchangé', () => {
  const shown = acknowledgeReveal(revealIssued(issued, 'renewed'), true);
  assert.equal(canCloseReveal(acknowledgeReveal(shown, false)), false);
  assert.equal(acknowledgeReveal(CLOSED_REVEAL, true), CLOSED_REVEAL);
  assert.equal(canCloseReveal(CLOSED_REVEAL), true);
});

test('clé en clair : la liste et les lignes ne portent jamais la clé', () => {
  const row = key(7);
  assert.ok(!('key' in row));
  assert.ok(!JSON.stringify([row]).includes('SECRET_VALUE'));
});

test('clé en clair : la mention de remplacement de l’ancienne clé vient de replacesLegacyKey', () => {
  const s = revealIssued({ ...issued, replacesLegacyKey: true, notice: 'texte du serveur' }, 'issued');
  assert.equal(s.phase === 'shown' && s.replacesLegacyKey, true);
  assert.ok(!JSON.stringify(s).includes('texte du serveur'));
});

// --- Réglages IA -----------------------------------------------------------------------------

const ai: TenantAiSettings = { mode: 0, maskingEnabled: true, autoApplyThreshold: 0.9, timeoutSeconds: 60 };

test('IA : la charge utile ne contient que les réglages modifiés du tenant', () => {
  assert.deepEqual(buildAiPayload(ai, { mode: 0, maskingEnabled: true }), {});
  assert.deepEqual(buildAiPayload(ai, { mode: 2, maskingEnabled: true }), { mode: 2 });
  assert.deepEqual(buildAiPayload(ai, { mode: 0, maskingEnabled: false }), { maskingEnabled: false });
  assert.equal(hasAiChanges(buildAiPayload(ai, { mode: 1, maskingEnabled: false })), true);
});

test('IA : jamais d’adresse, de référence de clé, de seuil ni de délai dans la charge utile', () => {
  const payload = buildAiPayload(ai, { mode: 1, maskingEnabled: false });
  for (const k of Object.keys(payload)) assert.ok(['mode', 'maskingEnabled'].includes(k), k);
});

test('IA : la réponse du serveur est réduite aux quatre réglages du tenant', () => {
  const view = pickAiSettings({
    mode: 1,
    maskingEnabled: false,
    autoApplyThreshold: 0.8,
    timeoutSeconds: 30,
    // @ts-expect-error champs que le web ne doit jamais conserver
    endpoint: 'https://exemple.invalid',
    apiKeyRef: 'NOM_VARIABLE',
    provider: 'x',
  });
  assert.deepEqual(Object.keys(view).sort(), ['autoApplyThreshold', 'maskingEnabled', 'mode', 'timeoutSeconds']);
  assert.equal(thresholdRatio({ autoApplyThreshold: null }), null);
  assert.equal(thresholdRatio(view), 0.8);
});

test('IA : le masquage est obligatoire en mode cloud', () => {
  assert.ok(validateAiForm({ mode: 2, maskingEnabled: false }).maskingEnabled);
  assert.deepEqual(validateAiForm({ mode: 2, maskingEnabled: true }), {});
  assert.deepEqual(validateAiForm({ mode: 1, maskingEnabled: false }), {});
});

test('IA : le 400 du mode local sans point d’accès est expliqué, dans la langue', () => {
  const e = new ApiError(400, { message: 'Le mode local n’est pas disponible : l’exploitant n’a pas encore fixé le point d’accès du modèle.' });
  assert.equal(
    aiSaveErrorMessage(e, 1),
    'Le mode local n’est pas disponible tant que l’exploitant n’a pas configuré de point d’accès pour votre organisation.',
  );
  assert.equal(
    aiSaveErrorMessage(e, 1, en),
    'Local mode is not available until the operator has configured an access point for your organization.',
  );
  assert.match(aiSaveErrorMessage(new ApiError(400, { message: 'x' }), 2), /fournisseur/);
});

test('IA : un refus de champ réservé passe par son code, une panne par le repli', () => {
  const reserved = new ApiError(403, { message: 'x', code: 'AI_FIELD_OPERATOR_ONLY' });
  assert.equal(aiSaveErrorMessage(reserved, undefined), TENANT_ADMIN_ERROR_TEXTS.AI_FIELD_OPERATOR_ONLY);
  assert.equal(aiSaveErrorMessage(new ApiError(0), 1), 'Le serveur est injoignable. Vérifiez votre connexion.');
});

// --- Navigation --------------------------------------------------------------------------------

test('navigation : trois entrées d’administration de l’organisation, réservées aux administrateurs', () => {
  for (const key of ['/admin/organisation', '/admin/organisation/cles-agent', '/admin/organisation/ia']) {
    const item = NAV_FLAT.find((i) => i.key === key);
    assert.ok(item, key);
    assert.equal(item.adminOnly, true, key);
    const homes = MODULES.filter((m) => m.groups.some((g) => g.items.includes(item)));
    assert.equal(homes.length, 1, key);
    assert.equal(homes[0]?.id, 'reglages');
  }
});

test('émission de clé : une seule à la fois', async () => {
  const run = createInFlightGuard();
  let calls = 0;
  let release = () => {};
  const first = run(() => new Promise<void>((done) => { calls += 1; release = done; }));
  assert.equal(await run(async () => { calls += 1; }), false);
  release();
  assert.equal(await first, true);
  assert.equal(await run(async () => { calls += 1; }), true);
  assert.equal(calls, 2);
});

test('lecture en échec : une liste affichée le reste, un refus d’accès l’emporte', () => {
  assert.equal(loadAfterFailure('ready', false), 'ready');
  assert.equal(loadAfterFailure('loading', false), 'failed');
  assert.equal(loadAfterFailure('ready', true), 'forbidden');
});
