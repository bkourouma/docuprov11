import {
  comparablePath,
  normalizeFolderRoot,
  normalizeHostRoot,
  pathsOverlap,
  RootValueError,
} from './connector-root-path';

describe('normalizeFolderRoot', () => {
  it.each([
    ['/data/partage', '/data/partage'],
    ['/data//partage/./x/', '/data/partage/x'],
    ['C:\\Partages\\Compta\\', 'C:/Partages/Compta'],
    ['c:/Partages//Compta', 'C:/Partages/Compta'],
    ['\\\\serveur\\partage\\dossier', '//serveur/partage/dossier'],
    ['//serveur/partage', '//serveur/partage'],
    ['  /data/a  ', '/data/a'],
  ])('normalise %s', (raw, expected) => {
    expect(normalizeFolderRoot(raw)).toBe(expected);
  });

  it.each(['/data/../etc', 'C:\\a\\..\\b', '/a/\0/b', '/', 'C:/', 'C:\\', '//hote', '\\\\hote', 'relatif/dossier', 'C:dossier', '', '   '])(
    'refuse %j',
    (raw) => {
      expect(() => normalizeFolderRoot(raw)).toThrow(RootValueError);
    },
  );

  it('refuse une valeur de plus de 1000 caractères', () => {
    expect(() => normalizeFolderRoot(`/${'a'.repeat(1000)}`)).toThrow(RootValueError);
    expect(normalizeFolderRoot(`/${'a'.repeat(999)}`)).toHaveLength(1000);
  });
});

describe('normalizeFolderRoot, formes Windows et UNC', () => {
  it.each([
    ['préfixe \\\\?\\ (volume)', '\\\\?\\C:\\Data\\x'],
    ['préfixe \\\\?\\ (UNC)', '\\\\?\\UNC\\hote\\partage\\x'],
    ['préfixe \\\\.\\', '\\\\.\\C:\\Data\\x'],
    ['préfixe //?/ avec barres obliques', '//?/C:/Data/x'],
    ['point final', 'C:\\Data\\dossier.'],
    ['points finaux multiples', 'C:\\Data\\dossier...\\x'],
    ['espace final en milieu de chemin', 'C:\\Data\\dossier \\x'],
    ['point final UNC', '\\\\hote\\partage\\dossier.\\x'],
    ['nom court 8.3', 'C:\\PROGRA~1\\x'],
    ['nom court avec extension', 'C:\\Data\\DOCUME~2.TXT\\x'],
    ['nom court UNC', '\\\\hote\\partage\\PROGRA~1'],
    ['partage administratif C$ UNC', '\\\\hote\\C$\\x'],
    ['partage administratif ADMIN$ UNC', '\\\\hote\\admin$\\x'],
    ['partage masqué UNC', '\\\\hote\\donnees$\\x'],
    ['partage administratif en chemin de volume', 'C:\\C$\\x'],
    ['flux de données', 'C:\\Data\\fichier:flux\\x'],
    ['deux-points dans un segment UNC', '\\\\hote\\partage\\a:b'],
    ['deux-points après la lettre', 'C::\\Data'],
    ['caractère <', 'C:\\Data\\a<b'],
    ['caractère >', 'C:\\Data\\a>b'],
    ['guillemet', 'C:\\Data\\a"b'],
    ['barre verticale', 'C:\\Data\\a|b'],
    ['point d’interrogation', 'C:\\Data\\a?b'],
    ['astérisque', 'C:\\Data\\a*b'],
    ['caractère de contrôle', 'C:\\Data\\a\u0007b'],
    ['périphérique CON', 'C:\\Data\\CON'],
    ['périphérique nul en minuscules', 'C:\\Data\\nul\\x'],
    ['périphérique COM1', 'C:\\Data\\COM1'],
    ['périphérique LPT9', 'C:\\Data\\LPT9'],
    ['périphérique avec extension', 'C:\\Data\\aux.txt'],
    ['périphérique avec espace avant extension', 'C:\\Data\\con .txt'],
    ['périphérique UNC', '\\\\hote\\partage\\PRN'],
    ['périphérique COM exposant', 'C:\\Data\\COM¹'],
  ])('refuse : %s', (_nom, raw) => {
    expect(() => normalizeFolderRoot(raw)).toThrow(RootValueError);
  });

  it.each([
    ['C:\\Data\\console', 'C:/Data/console'],
    ['C:\\Data\\com10', 'C:/Data/com10'],
    ['C:\\Data\\a~b', 'C:/Data/a~b'],
    ['C:\\Data\\v1.2\\x', 'C:/Data/v1.2/x'],
    ['C:\\Data\\.cache\\x', 'C:/Data/.cache/x'],
    ['\\\\hote\\partage\\dossier', '//hote/partage/dossier'],
    ['C:\\Data\\prix$', 'C:/Data/prix$'],
  ])('admet encore %s', (raw, expected) => {
    expect(normalizeFolderRoot(raw)).toBe(expected);
  });

  it('ne durcit pas les chemins POSIX', () => {
    expect(normalizeFolderRoot('/data/PROGRA~1/a:b/nul/x?/dossier.')).toBe('/data/PROGRA~1/a:b/nul/x?/dossier.');
    expect(normalizeFolderRoot('/data/C$/x')).toBe('/data/C$/x');
  });

  it('donne une raison en français', () => {
    expect(() => normalizeFolderRoot('C:\\PROGRA~1\\x')).toThrow(/noms courts/);
    expect(() => normalizeFolderRoot('\\\\?\\C:\\x')).toThrow(/préfixes/);
  });
});

describe('pathsOverlap / comparablePath', () => {
  it('compare sans tenir compte de la casse', () => {
    expect(comparablePath('C:/Data')).toBe('c:/data');
    expect(pathsOverlap('C:/Data', 'c:/data')).toBe(true);
  });
  it('égal, ancêtre, descendant', () => {
    expect(pathsOverlap('/data/a', '/data/a')).toBe(true);
    expect(pathsOverlap('/data', '/data/a/b')).toBe(true);
    expect(pathsOverlap('/data/a/b', '/data')).toBe(true);
  });
  it('voisins de préfixe et branches distinctes ne se recoupent pas', () => {
    expect(pathsOverlap('/data/a', '/data/ab')).toBe(false);
    expect(pathsOverlap('/data/a', '/data/b')).toBe(false);
    expect(pathsOverlap('//h/p', '/h/p')).toBe(false);
  });
});

describe('normalizeHostRoot', () => {
  it.each([
    ['Serveur.Interne.local', 'serveur.interne.local'],
    ['nas', 'nas'],
    ['10.0.0.5', '10.0.0.5'],
    ['::1', '::1'],
    ['FE80::ABCD', 'fe80::abcd'],
    ['hote.local.', 'hote.local'],
  ])('accepte %s', (raw, expected) => {
    expect(normalizeHostRoot(raw)).toBe(expected);
  });

  it.each([
    'http://hote',
    'hote:445',
    'hote/partage',
    'hote\\partage',
    'user@hote',
    '-hote.local',
    'hote_x.local',
    'a..b',
    '',
    'fe80::1%eth0',
    '[::1]',
    `${'a'.repeat(64)}.local`,
    `${'a.'.repeat(130)}com`,
  ])('refuse %j', (raw) => {
    expect(() => normalizeHostRoot(raw)).toThrow(RootValueError);
  });
});
