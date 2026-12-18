import { LOCALES, localeFromAcceptLanguage, normalizeLocale, isLocale } from './config';
import { currentLocale, runWithLocale } from './locale-context';
import { LocaleMiddleware } from './locale.middleware';
import { createTranslator, interpolate, translateKey, variablesOf } from './translate';
import { t, tFor, tn, tnFor } from './index';
import type { Messages } from './types';

const registry: Messages = {
  'Bonjour {nom}': { en: 'Hello {nom}', es: 'Hola {nom}', ar: 'مرحبا {nom}' },
  Vide: { en: '', es: 'Vacío', ar: '  ' },
  '{count} documents': {
    fr: { one: 'Un document', other: '{count} documents' },
    en: { one: '{count} document', other: '{count} documents' },
    es: '{count} doc.',
    ar: { zero: 'لا وثائق', one: 'وثيقة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' },
  },
  '{count} pièces': { en: '{count} pieces', es: '{count} piezas', ar: '{count} قطع' },
};

describe('config', () => {
  it('quatre langues, français par défaut', () => {
    expect([...LOCALES]).toEqual(['fr', 'en', 'es', 'ar']);
    expect(normalizeLocale(undefined)).toBe('fr');
    expect(normalizeLocale('de')).toBe('fr');
    expect(normalizeLocale('ar')).toBe('ar');
    expect(isLocale('constructor')).toBe(false);
  });

  it('Accept-Language : langue principale, qualité, repli', () => {
    expect(localeFromAcceptLanguage(undefined)).toBe('fr');
    expect(localeFromAcceptLanguage('')).toBe('fr');
    expect(localeFromAcceptLanguage('en-GB')).toBe('en');
    expect(localeFromAcceptLanguage('ES-es')).toBe('es');
    expect(localeFromAcceptLanguage('de,ar;q=0.5,en;q=0.8')).toBe('en');
    expect(localeFromAcceptLanguage('ar-EG,ar;q=0.9,en;q=0.8')).toBe('ar');
    expect(localeFromAcceptLanguage('de-DE,it;q=0.9')).toBe('fr');
    expect(localeFromAcceptLanguage('en;q=0')).toBe('fr');
    expect(localeFromAcceptLanguage('en;q=abc')).toBe('fr');
    expect(localeFromAcceptLanguage('*')).toBe('fr');
    expect(localeFromAcceptLanguage(['de', 'es'])).toBe('es');
    expect(localeFromAcceptLanguage('x'.repeat(10_000))).toBe('fr');
  });
});

describe('interpolation et repli', () => {
  it('interpolate / variablesOf', () => {
    expect(interpolate('Bonjour {nom}, {n} fois', { nom: 'Awa', n: 2 })).toBe('Bonjour Awa, 2 fois');
    expect(interpolate('Bonjour {nom}', {})).toBe('Bonjour {nom}');
    expect(interpolate('{x}', { x: 0 })).toBe('0');
    expect(variablesOf('{b} et {a} et {b}')).toEqual(['a', 'b']);
  });

  it('traduit dans chaque langue, le français rend la clé', () => {
    expect(createTranslator('fr', registry).t('Bonjour {nom}', { nom: 'Awa' })).toBe('Bonjour Awa');
    expect(createTranslator('en', registry).t('Bonjour {nom}', { nom: 'Awa' })).toBe('Hello Awa');
    expect(createTranslator('es', registry).t('Bonjour {nom}', { nom: 'Awa' })).toBe('Hola Awa');
    expect(createTranslator('ar', registry).t('Bonjour {nom}', { nom: 'Awa' })).toBe('مرحبا Awa');
  });

  it('repli sur le français : clé inconnue, traduction vide, clé de prototype', () => {
    const en = createTranslator('en', registry);
    expect(en.t('Texte inconnu {x}', { x: 1 })).toBe('Texte inconnu 1');
    expect(en.t('Vide')).toBe('Vide');
    expect(createTranslator('ar', registry).t('Vide')).toBe('Vide');
    expect(createTranslator('es', registry).t('Vide')).toBe('Vacío');
    expect(en.t('constructor')).toBe('constructor');
    expect(en.t('__proto__')).toBe('__proto__');
    expect(translateKey('en', 'constructor', registry)).toBeNull();
    expect(translateKey('en', 'Vide', registry)).toBeNull();
    expect(translateKey('fr', 'Bonjour {nom}', registry)).toBeNull();
    expect(translateKey('es', 'Bonjour {nom}', registry)).toBe('Hola {nom}');
  });
});

describe('tn : pluriels', () => {
  it('français : forme fr de l’entrée (0 et 1 au singulier), sinon la clé', () => {
    const { tn: trn } = createTranslator('fr', registry);
    expect(trn('{count} documents', 0)).toBe('Un document');
    expect(trn('{count} documents', 1)).toBe('Un document');
    expect(trn('{count} documents', 2)).toBe('2 documents');
    expect(trn('{count} fichiers', 3)).toBe('3 fichiers');
  });

  it('anglais : formes de la langue cible', () => {
    const { tn: trn } = createTranslator('en', registry);
    expect(trn('{count} documents', 1)).toBe('1 document');
    expect(trn('{count} documents', 5)).toBe('5 documents');
  });

  it('arabe : zero / one / two / few / many / other', () => {
    const { tn: trn } = createTranslator('ar', registry);
    expect(trn('{count} documents', 0)).toBe('لا وثائق');
    expect(trn('{count} documents', 1)).toBe('وثيقة');
    expect(trn('{count} documents', 2)).toBe('وثيقتان');
    expect(trn('{count} documents', 5)).toBe('5 وثائق');
    expect(trn('{count} documents', 11)).toBe('11 وثيقة');
    expect(trn('{count} documents', 100)).toBe('100 وثيقة');
  });

  it('chaîne simple pour toutes les valeurs, variables additionnelles, repli', () => {
    expect(createTranslator('es', registry).tn('{count} documents', 3)).toBe('3 doc.');
    expect(createTranslator('en', registry).tn('{count} pièces', 4)).toBe('4 pieces');
    // pas de traduction dans cette langue ni de forme fr : repli sur la clé
    expect(createTranslator('en', {}).tn('{count} fichiers dans {dossier}', 3, { dossier: 'A' })).toBe('3 fichiers dans A');
  });
});

describe('contexte de langue (AsyncLocalStorage) et fonctions globales', () => {
  it('hors contexte : français', () => {
    expect(currentLocale()).toBe('fr');
    expect(t('Trop d’essais de connexion. Réessayez plus tard.')).toBe('Trop d’essais de connexion. Réessayez plus tard.');
  });

  it('runWithLocale pose la langue pour t/tn, y compris à travers un await', async () => {
    await runWithLocale('en', async () => {
      await Promise.resolve();
      expect(currentLocale()).toBe('en');
      expect(t('Trop d’essais de connexion. Réessayez plus tard.')).toBe('Too many sign-in attempts. Please try again later.');
      expect(tn('{count} clés inconnues', 2)).toBe('2 clés inconnues');
    });
    expect(currentLocale()).toBe('fr');
  });

  it('deux contextes concurrents restent isolés', async () => {
    const key = 'Trop d’essais de connexion. Réessayez plus tard.';
    const [a, b] = await Promise.all([
      runWithLocale('es', async () => { await new Promise((r) => setTimeout(r, 5)); return t(key); }),
      runWithLocale('ar', async () => t(key)),
    ]);
    expect(a).toMatch(/Demasiados/);
    expect(b).toMatch(/محاولات/);
  });

  it('tFor / tnFor : langue explicite, sans contexte', () => {
    const key = 'Trop d’essais de connexion. Réessayez plus tard.';
    expect(tFor('en', key)).toMatch(/Too many/);
    expect(tFor('fr', key)).toBe(key);
    expect(tFor('ar', 'Texte inconnu')).toBe('Texte inconnu');
    expect(tnFor('es', '{count} inconnus', 2)).toBe('2 inconnus');
  });

  it('le middleware lit Accept-Language et ne casse pas sans en-tête', () => {
    const mw = new LocaleMiddleware();
    let seen = '';
    mw.use({ headers: { 'accept-language': 'es-ES,es;q=0.9' } }, {}, () => { seen = currentLocale(); });
    expect(seen).toBe('es');
    mw.use({ headers: {} }, {}, () => { seen = currentLocale(); });
    expect(seen).toBe('fr');
  });
});
