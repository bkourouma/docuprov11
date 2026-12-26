import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEBSITE_URL_PATTERN,
  emailLogoPreviewUrl,
  emailSettingsState,
  mergeLogoOnly,
  type EmailTemplateSetting,
} from './parametres';

const base: EmailTemplateSetting = {
  orgName: 'Direction',
  logoFileName: null,
  logoOriginalName: null,
  contactEmail: 'a@b.ci',
  websiteUrl: null,
  updatedAt: '2026-12-01T10:00:00.000Z',
};

test('mergeLogoOnly ne reprend que le logo de la réponse', () => {
  const next: EmailTemplateSetting = {
    ...base,
    orgName: 'Valeur serveur',
    contactEmail: null,
    logoFileName: 'email-logo.png',
    logoOriginalName: 'logo.png',
    updatedAt: '2026-12-06T08:00:00.000Z',
  };
  const merged = mergeLogoOnly(base, next);
  assert.equal(merged.logoFileName, 'email-logo.png');
  assert.equal(merged.logoOriginalName, 'logo.png');
  assert.equal(merged.updatedAt, '2026-12-06T08:00:00.000Z');
  assert.equal(merged.orgName, 'Direction');
  assert.equal(merged.contactEmail, 'a@b.ci');
});

test('mergeLogoOnly sans état précédent reprend la réponse', () => {
  assert.equal(mergeLogoOnly(null, base), base);
});

test('emailSettingsState distingue chargement, échec et prêt', () => {
  assert.equal(emailSettingsState({ loading: true, loadFailed: false, hasSetting: false }), 'loading');
  assert.equal(emailSettingsState({ loading: false, loadFailed: true, hasSetting: false }), 'failed');
  assert.equal(emailSettingsState({ loading: false, loadFailed: false, hasSetting: true }), 'ready');
  // Un échec prime, même si d'anciennes valeurs sont en mémoire.
  assert.equal(emailSettingsState({ loading: false, loadFailed: true, hasSetting: true }), 'failed');
  // Lecture finie sans réglage en mémoire : jamais « prêt ».
  assert.equal(emailSettingsState({ loading: false, loadFailed: false, hasSetting: false }), 'loading');
});

test('URL du site : http(s) absolue seulement, comme l’API', () => {
  assert.equal(WEBSITE_URL_PATTERN.test('https://exemple.ci'), true);
  for (const url of ['ftp://exemple.ci', 'www.exemple.ci', '//exemple.ci']) {
    assert.equal(WEBSITE_URL_PATTERN.test(url), false);
  }
});

test('aperçu du logo : adresse propre à l’organisation, avec anticache', () => {
  assert.match(
    emailLogoPreviewUrl('mairie-nord', 2) ?? '',
    /\/parametres\/email-template\/logo\/mairie-nord\?v=2$/,
  );
});

test('aperçu du logo : aucune adresse sans identifiant court', () => {
  assert.equal(emailLogoPreviewUrl(null, 0), null);
  assert.equal(emailLogoPreviewUrl(undefined, 0), null);
});
