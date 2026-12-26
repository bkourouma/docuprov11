import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ROOT_ERRORS,
  buildRootBody,
  checkFolderRoot,
  checkHostRoot,
  emptyRootForm,
  parseTenantNumber,
  rootFilterError,
  rootFilterTenant,
  rootKindLabel,
  validateRootForm,
} from './connector-roots-logic';

const okValue = (r: ReturnType<typeof checkFolderRoot>) => (r.ok ? r.value : `ERR:${r.error}`);

test('dossier : formes absolues normalisées comme le serveur', () => {
  assert.equal(okValue(checkFolderRoot('/srv/partage/')), '/srv/partage');
  assert.equal(okValue(checkFolderRoot('/srv//a/./b')), '/srv/a/b');
  assert.equal(okValue(checkFolderRoot('c:\\Donnees\\Scans')), 'C:/Donnees/Scans');
  assert.equal(okValue(checkFolderRoot('C:/Donnees')), 'C:/Donnees');
  assert.equal(okValue(checkFolderRoot('\\\\serveur\\partage\\dossier')), '//serveur/partage/dossier');
  assert.equal(okValue(checkFolderRoot('  /srv/x  ')), '/srv/x');
});

test('dossier : relatif, remontée, NUL et vide refusés', () => {
  assert.equal(okValue(checkFolderRoot('')), `ERR:${ROOT_ERRORS.required}`);
  assert.equal(okValue(checkFolderRoot('   ')), `ERR:${ROOT_ERRORS.required}`);
  assert.equal(okValue(checkFolderRoot('dossier/relatif')), `ERR:${ROOT_ERRORS.notAbsolute}`);
  assert.equal(okValue(checkFolderRoot('./x')), `ERR:${ROOT_ERRORS.notAbsolute}`);
  assert.equal(okValue(checkFolderRoot('/srv/../etc')), `ERR:${ROOT_ERRORS.parent}`);
  assert.equal(okValue(checkFolderRoot('C:\\a\\..\\b')), `ERR:${ROOT_ERRORS.parent}`);
  assert.equal(okValue(checkFolderRoot('/srv/a\0b')), `ERR:${ROOT_ERRORS.forbiddenChar}`);
  assert.equal(okValue(checkFolderRoot(`/${'a'.repeat(1000)}`)), `ERR:${ROOT_ERRORS.tooLong}`);
});

test('dossier : racine seule, partage réseau incomplet, préfixes d’appareil', () => {
  assert.equal(okValue(checkFolderRoot('/')), `ERR:${ROOT_ERRORS.volumeRoot}`);
  assert.equal(okValue(checkFolderRoot('C:\\')), `ERR:${ROOT_ERRORS.volumeRoot}`);
  assert.equal(okValue(checkFolderRoot('\\\\serveur')), `ERR:${ROOT_ERRORS.uncShare}`);
  assert.equal(okValue(checkFolderRoot('\\\\?\\C:\\x')), `ERR:${ROOT_ERRORS.devicePrefix}`);
  assert.equal(okValue(checkFolderRoot('\\\\.\\pipe\\x')), `ERR:${ROOT_ERRORS.devicePrefix}`);
});

test('dossier Windows : formes ambiguës refusées', () => {
  assert.equal(okValue(checkFolderRoot('C:\\PROGRA~1\\x')), `ERR:${ROOT_ERRORS.shortName}`);
  assert.equal(okValue(checkFolderRoot('C:\\a\\b.')), `ERR:${ROOT_ERRORS.trailingDot}`);
  assert.equal(okValue(checkFolderRoot('C:\\a\\NUL')), `ERR:${ROOT_ERRORS.reserved}`);
  assert.equal(okValue(checkFolderRoot('C:\\a\\com1.txt')), `ERR:${ROOT_ERRORS.reserved}`);
  assert.equal(okValue(checkFolderRoot('C:\\a\\f:flux')), `ERR:${ROOT_ERRORS.colon}`);
  assert.equal(okValue(checkFolderRoot('C:\\a\\b?c')), `ERR:${ROOT_ERRORS.windowsChars}`);
  assert.equal(okValue(checkFolderRoot('\\\\srv\\c$\\x')), `ERR:${ROOT_ERRORS.adminShare}`);
  assert.equal(okValue(checkFolderRoot('\\\\srv\\data$')), `ERR:${ROOT_ERRORS.adminShare}`);
  // Un nom d'hôte UNC peut s'appeler comme un appareil : seul le chemin interne est contrôlé.
  assert.equal(okValue(checkFolderRoot('\\\\nul\\partage')), '//nul/partage');
  // Sous POSIX, ces noms n'ont rien de spécial.
  assert.equal(okValue(checkFolderRoot('/srv/NUL')), '/srv/NUL');
  assert.equal(okValue(checkFolderRoot('/srv/a?b')), '/srv/a?b');
});

test('hôte : nom DNS ou adresse IP, minuscules, sans port ni schéma', () => {
  const host = (v: string) => {
    const r = checkHostRoot(v);
    return r.ok ? r.value : `ERR:${r.error}`;
  };
  assert.equal(host(' Serveur.Interne.LOCAL. '), 'serveur.interne.local');
  assert.equal(host('10.0.0.5'), '10.0.0.5');
  assert.equal(host('::1'), '::1');
  assert.equal(host(''), `ERR:${ROOT_ERRORS.hostRequired}`);
  assert.equal(host('x'.repeat(254)), `ERR:${ROOT_ERRORS.hostTooLong}`);
  assert.equal(host('https://hote'), `ERR:${ROOT_ERRORS.hostForm}`);
  assert.equal(host('hote:8080'), `ERR:${ROOT_ERRORS.hostForm}`);
  assert.equal(host('hote/chemin'), `ERR:${ROOT_ERRORS.hostForm}`);
  assert.equal(host('hôte'), `ERR:${ROOT_ERRORS.hostInvalid}`);
  assert.equal(host('-hote.local'), `ERR:${ROOT_ERRORS.hostInvalid}`);
  assert.equal(host('a..b'), `ERR:${ROOT_ERRORS.hostInvalid}`);
});

test('numéro de tenant : entier positif seulement', () => {
  assert.equal(parseTenantNumber(' 12 '), 12);
  for (const bad of ['', '0', '-3', '1.5', 'abc', '1e3', '9'.repeat(16)]) assert.equal(parseTenantNumber(bad), null);
  assert.equal(rootFilterTenant('7'), 7);
  assert.equal(rootFilterTenant('x'), undefined);
});

test('formulaire : erreurs par champ et corps de création', () => {
  assert.deepEqual(Object.keys(validateRootForm(emptyRootForm())).sort(), ['tenantId', 'value']);
  const form = { tenantId: '4', kind: 'folder' as const, value: ' C:\\Scans ', label: ' Scans ' };
  assert.deepEqual(validateRootForm(form), {});
  assert.deepEqual(buildRootBody(form), { tenantId: 4, kind: 'folder', value: 'C:\\Scans', label: 'Scans' });
  assert.deepEqual(buildRootBody({ ...form, label: '  ' }), { tenantId: 4, kind: 'folder', value: 'C:\\Scans' });
  assert.equal(buildRootBody({ ...form, value: '../x' }), null);
  assert.equal(buildRootBody({ ...form, tenantId: '' }), null);
  assert.ok(validateRootForm({ ...form, label: 'x'.repeat(201) }).label);
  const host = { tenantId: '4', kind: 'host' as const, value: 'srv.local', label: '' };
  assert.deepEqual(buildRootBody(host), { tenantId: 4, kind: 'host', value: 'srv.local' });
  // Un chemin de dossier n'est pas un hôte valide.
  assert.ok(validateRootForm({ ...host, value: '/srv/x' }).value);
});

test('types de racine : libellés connus, inconnu laissé à l’appelant', () => {
  assert.equal(rootKindLabel('folder'), 'Dossier partagé');
  assert.equal(rootKindLabel('host'), 'Hôte autorisé');
  assert.equal(rootKindLabel('autre'), null);
});

test('filtre par tenant : une saisie invalide est signalée, le vide n’est pas une erreur', () => {
  assert.equal(rootFilterError(''), null);
  assert.equal(rootFilterError('  '), null);
  assert.equal(rootFilterError('12'), null);
  assert.notEqual(rootFilterError('abc'), null);
  assert.notEqual(rootFilterError('0'), null);
});
