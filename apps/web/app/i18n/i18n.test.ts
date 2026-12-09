import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ANTD_LOCALES } from './antd';
import { DEFAULT_LOCALE, LOCALES, LOCALE_NAMES, dirOf, intlTag, isLocale, normalizeLocale } from './config';
import { formatDate, formatDateTime, formatFileSize, formatNumber, formatPercent } from './format';
import { zones } from './messages';
import { createTranslator, interpolate, variablesOf } from './translate';
import type { Messages, TranslationValue } from './types';

const norm = (s: string) => s.replace(/[\u202f\u00a0]/g, ' ');

describe('config', () => {
  it('langue par défaut française, quatre langues', () => {
    assert.equal(DEFAULT_LOCALE, 'fr');
    assert.deepEqual([...LOCALES], ['fr', 'en', 'es', 'ar']);
  });
  it('normalizeLocale replie sur le français', () => {
    assert.equal(normalizeLocale('ar'), 'ar');
    assert.equal(normalizeLocale('de'), 'fr');
    assert.equal(normalizeLocale(undefined), 'fr');
    assert.equal(normalizeLocale(''), 'fr');
    assert.equal(isLocale('constructor'), false);
  });
  it('seul l’arabe est de droite à gauche', () => {
    assert.deepEqual(LOCALES.filter((l) => dirOf(l) === 'rtl'), ['ar']);
  });
  it('noms de langue dans leur propre langue', () => {
    assert.deepEqual(LOCALE_NAMES, { fr: 'Français', en: 'English', es: 'Español', ar: 'العربية' });
  });
  it('locales AntD alignées sur les langues', () => {
    for (const l of LOCALES) assert.equal(ANTD_LOCALES[l].locale.slice(0, 2), l);
  });
});

describe('interpolation et repli', () => {
  const registry: Messages = {
    'Bonjour {nom}': { en: 'Hello {nom}', es: 'Hola {nom}', ar: 'مرحبا {nom}' },
    Vide: { en: '', es: 'Vacío', ar: '  ' },
    '{count} documents': {
      en: { one: '{count} document', other: '{count} documents' },
      es: '{count} doc.',
      ar: { zero: 'لا وثائق', one: 'وثيقة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' },
    },
  };

  it('interpolate remplace les variables, laisse celles qui manquent visibles', () => {
    assert.equal(interpolate('Bonjour {nom}, {n} fois', { nom: 'Awa', n: 2 }), 'Bonjour Awa, 2 fois');
    assert.equal(interpolate('Bonjour {nom}', {}), 'Bonjour {nom}');
    assert.equal(interpolate('Sans variable'), 'Sans variable');
    assert.equal(interpolate('{x}', { x: 0 }), '0');
  });
  it('variablesOf liste les variables sans doublon', () => {
    assert.deepEqual(variablesOf('{b} et {a} et {b}'), ['a', 'b']);
    assert.deepEqual(variablesOf('rien'), []);
  });
  it('le français rend la clé interpolée', () => {
    assert.equal(createTranslator('fr', registry).t('Bonjour {nom}', { nom: 'Awa' }), 'Bonjour Awa');
  });
  it('traduit et interpole dans les autres langues', () => {
    assert.equal(createTranslator('en', registry).t('Bonjour {nom}', { nom: 'Awa' }), 'Hello Awa');
    assert.equal(createTranslator('es', registry).t('Bonjour {nom}', { nom: 'Awa' }), 'Hola Awa');
    assert.equal(createTranslator('ar', registry).t('Bonjour {nom}', { nom: 'Awa' }), 'مرحبا Awa');
  });
  it('repli sur le français : clé inconnue, traduction vide, clé de prototype', () => {
    const en = createTranslator('en', registry);
    assert.equal(en.t('Texte inconnu {x}', { x: 1 }), 'Texte inconnu 1');
    assert.equal(en.t('Vide'), 'Vide');
    assert.equal(createTranslator('ar', registry).t('Vide'), 'Vide');
    assert.equal(createTranslator('es', registry).t('Vide'), 'Vacío');
    assert.equal(en.t('constructor'), 'constructor');
    assert.equal(en.t('__proto__'), '__proto__');
  });
  it('registre vide : tout se replie sur le français', () => {
    for (const l of LOCALES) assert.equal(createTranslator(l, {}).t('Bonjour {nom}', { nom: 'X' }), 'Bonjour X');
  });
  it('tn : pluriel français (0 et 1 au singulier) sans traduction', () => {
    const { tn } = createTranslator('fr', {});
    assert.equal(tn(0, 'Un document', '{count} documents'), 'Un document');
    assert.equal(tn(1, 'Un document', '{count} documents'), 'Un document');
    assert.equal(tn(2, 'Un document', '{count} documents'), '2 documents');
  });
  it('tn : formes plurielles de la langue cible, repli sur other', () => {
    const en = createTranslator('en', registry).tn;
    assert.equal(en(1, 'Un document', '{count} documents'), '1 document');
    assert.equal(en(5, 'Un document', '{count} documents'), '5 documents');
    const ar = createTranslator('ar', registry).tn;
    assert.equal(ar(0, 'Un document', '{count} documents'), 'لا وثائق');
    assert.equal(ar(2, 'Un document', '{count} documents'), 'وثيقتان');
    assert.equal(ar(5, 'Un document', '{count} documents'), '5 وثائق');
    assert.equal(ar(100, 'Un document', '{count} documents'), '100 وثيقة');
    assert.equal(createTranslator('es', registry).tn(3, 'Un document', '{count} documents'), '3 doc.');
  });
  it('tn : {count} et variables additionnelles', () => {
    const { tn } = createTranslator('fr', {});
    assert.equal(tn(3, 'Un fichier dans {dossier}', '{count} fichiers dans {dossier}', { dossier: 'A' }), '3 fichiers dans A');
  });
});

describe('formatage selon la langue', () => {
  it('nombres', () => {
    assert.equal(norm(formatNumber('fr', 1234567)), '1 234 567');
    assert.equal(formatNumber('en', 1234567), '1,234,567');
    assert.match(formatNumber('ar', 12), /^12$/, 'chiffres latins en arabe');
    assert.equal(formatNumber('fr', null), '');
    assert.equal(formatNumber('fr', Number.NaN), '');
  });
  it('pourcentage', () => {
    assert.equal(norm(formatPercent('fr', 0.25)), '25 %');
    assert.equal(formatPercent('en', 0.25), '25%');
  });
  it('dates : valeur absente ou invalide → chaîne vide', () => {
    assert.equal(formatDate('fr', null), '');
    assert.equal(formatDate('fr', 'pas une date'), '');
    assert.equal(formatDateTime('en', undefined), '');
  });
  it('dates : ordre jour/mois propre à la langue', () => {
    const d = new Date(2026, 11, 9, 14, 5); // heure locale : indépendant du fuseau
    assert.equal(formatDate('fr', d), '09/12/2026');
    assert.equal(formatDate('en', d), '09/12/2026');
    assert.equal(formatDate('es', d), '9/12/26');
    assert.ok(formatDateTime('fr', d).startsWith('09/12/2026'));
    assert.match(formatDate('ar', d), /^[\d/‏‎]+$/, 'chiffres latins en arabe');
  });
  it('tailles de fichier', () => {
    assert.equal(norm(formatFileSize('fr', 0)), '0 o');
    assert.equal(norm(formatFileSize('fr', 1536)), '1,5 ko');
    assert.equal(norm(formatFileSize('en', 5 * 1024 * 1024)), '5 MB');
    assert.equal(formatFileSize('fr', null), '');
    assert.equal(formatFileSize('fr', -1), '');
  });
  it('intlTag : l’arabe en chiffres latins', () => {
    assert.match(intlTag('ar'), /nu-latn/);
  });
});

// ---------------------------------------------------------------------------
// Complétude des dictionnaires (passe aussi quand ils sont vides)
// ---------------------------------------------------------------------------

const TARGETS = ['en', 'es', 'ar'] as const;

function formsOf(value: TranslationValue): string[] {
  return typeof value === 'string' ? [value] : Object.values(value);
}

/** Problèmes d'un jeu de zones : traduction absente/vide, variables `{x}` différentes, doublons divergents. */
function checkZones(zoneMap: Record<string, Messages>): string[] {
  const problems: string[] = [];
  const seen = new Map<string, { zone: string; json: string }>();
  for (const [zone, dict] of Object.entries(zoneMap)) {
    for (const [key, entry] of Object.entries(dict)) {
      const where = `${zone} › « ${key} »`;
      if (!key.trim()) problems.push(`${where} : clé vide`);
      const keyVars = variablesOf(key);
      for (const loc of TARGETS) {
        const value = entry[loc] as TranslationValue | undefined;
        if (value === undefined || value === null) {
          problems.push(`${where} : traduction ${loc} absente`);
          continue;
        }
        if (typeof value === 'object' && !value.other?.trim()) {
          problems.push(`${where} : ${loc}.other absent ou vide`);
        }
        for (const form of formsOf(value)) {
          if (!form.trim()) {
            problems.push(`${where} : traduction ${loc} vide`);
            continue;
          }
          const vars = variablesOf(form);
          // Chaîne simple : mêmes variables que le français. Forme plurielle : sous-ensemble
          // (« deux documents » peut se passer de {count}), sauf `other` qui les garde toutes.
          const same = vars.join() === keyVars.join();
          const subset = vars.every((v) => keyVars.includes(v));
          const isOther = typeof value === 'object' && value.other === form;
          if (typeof value === 'string' || isOther ? !same : !subset) {
            problems.push(`${where} : variables ${loc} {${vars.join(',')}} ≠ français {${keyVars.join(',')}}`);
          }
        }
      }
      const json = JSON.stringify(entry);
      const prev = seen.get(key);
      if (prev && prev.json !== json) problems.push(`${where} : traduit autrement dans la zone « ${prev.zone} »`);
      else if (!prev) seen.set(key, { zone, json });
    }
  }
  return problems;
}

describe('complétude des dictionnaires', () => {
  it('chaque entrée a en, es, ar non vides et les mêmes variables que le français', () => {
    const problems = checkZones(zones);
    assert.deepEqual(problems, [], problems.join('\n'));
  });

  it('les 24 zones attendues sont branchées au registre', () => {
    const expected = [
      'shared', 'shell', 'login', 'profil', 'lib', 'workflows', 'admin', 'courriers', 'archives',
      'acquisition', 'intercalaires', 'connecteurs', 'gouvernance', 'dashboards', 'design', 'search',
      'recherche-ia', 'espaces', 'editeur', 'documents', 'assistant', 'viewer', 'mail', 'i18n',
    ];
    for (const z of expected) assert.ok(z in zones, `zone « ${z} » absente du registre`);
  });

  it('le contrôle détecte réellement les défauts (pas vide de sens)', () => {
    const bad = {
      z1: {
        'Bonjour {nom}': { en: 'Hello', es: 'Hola {nom}', ar: '' },
        Manquant: { en: 'Missing', es: 'Falta' },
        Commun: { en: 'Common', es: 'Común', ar: 'مشترك' },
      },
      z2: { Commun: { en: 'Shared', es: 'Común', ar: 'مشترك' } },
    } as unknown as Record<string, Messages>;
    const problems = checkZones(bad).join('\n');
    assert.match(problems, /variables en/);
    assert.match(problems, /traduction ar vide/);
    assert.match(problems, /traduction ar absente/);
    assert.match(problems, /traduit autrement/);
  });
});
