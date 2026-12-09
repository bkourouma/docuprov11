import { variablesOf } from '../translate';
import type { Messages, TranslationValue } from '../types';
import { zones } from './index';

/**
 * Complétude des dictionnaires de l'API (même contrôle que apps/web/app/i18n/i18n.test.ts) :
 * passe aussi quand les zones sont vides.
 */

const TARGETS = ['en', 'es', 'ar'] as const;
const PLURAL_KEYS = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

function formsOf(value: TranslationValue): string[] {
  return typeof value === 'string' ? [value] : Object.values(value);
}

/** Problèmes d'un jeu de zones : traduction absente/vide, variables `{x}` différentes, doublons divergents, pluriels incomplets. */
export function checkZones(zoneMap: Record<string, Messages>): string[] {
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
          // Chaîne simple ou `other` : mêmes variables que le français. Autre forme plurielle :
          // sous-ensemble (« deux documents » peut se passer de {count}).
          const same = vars.join() === keyVars.join();
          const subset = vars.every((v) => keyVars.includes(v));
          const isOther = typeof value === 'object' && value.other === form;
          if (typeof value === 'string' || isOther ? !same : !subset) {
            problems.push(`${where} : variables ${loc} {${vars.join(',')}} ≠ français {${keyVars.join(',')}}`);
          }
        }
        // Arabe pluriel : les six formes sont attendues (zero/one/two/few/many/other).
        if (loc === 'ar' && typeof value === 'object') {
          for (const k of PLURAL_KEYS) {
            if (!value[k]?.trim()) problems.push(`${where} : forme plurielle ar.${k} absente`);
          }
        }
        if (loc === 'en' && typeof value === 'object' && !value.one?.trim()) {
          problems.push(`${where} : forme plurielle en.one absente`);
        }
      }
      if (entry.fr !== undefined) {
        if (!entry.fr.one?.trim() || !entry.fr.other?.trim()) {
          problems.push(`${where} : fr doit fournir one et other`);
        } else if (entry.fr.other !== key) {
          problems.push(`${where} : fr.other doit être égal à la clé`);
        }
      }
      const hasPlural = TARGETS.some((l) => typeof entry[l] === 'object');
      if (hasPlural && !entry.fr?.one?.trim()) problems.push(`${where} : entrée plurielle sans forme française \`fr.one\``);
      const json = JSON.stringify(entry);
      const prev = seen.get(key);
      if (prev && prev.json !== json) problems.push(`${where} : traduit autrement dans la zone « ${prev.zone} »`);
      else if (!prev) seen.set(key, { zone, json });
    }
  }
  return problems;
}

describe('complétude des dictionnaires API', () => {
  it('chaque entrée a en, es, ar non vides et les mêmes variables que le français', () => {
    const problems = checkZones(zones);
    expect(problems).toEqual([]);
  });

  it('les 16 zones attendues sont branchées au registre', () => {
    const expected = [
      'common', 'workflows', 'connectors', 'assistant', 'ai', 'governance', 'courriers', 'documents',
      'spaces', 'collab', 'referentials', 'archives', 'auth', 'mailer', 'exports', 'notifications',
    ];
    for (const z of expected) expect(Object.keys(zones)).toContain(z);
  });

  it('le contrôle détecte réellement les défauts', () => {
    const bad = {
      z1: {
        'Bonjour {nom}': { en: 'Hello', es: 'Hola {nom}', ar: '' },
        Manquant: { en: 'Missing', es: 'Falta' },
        Commun: { en: 'Common', es: 'Común', ar: 'مشترك' },
        '{count} lots': { en: { one: '{count} lot', other: '{count} lots' }, es: '{count} lotes', ar: { other: '{count} دفعة' } },
      },
      z2: { Commun: { en: 'Shared', es: 'Común', ar: 'مشترك' } },
    } as unknown as Record<string, Messages>;
    const problems = checkZones(bad).join('\n');
    expect(problems).toMatch(/variables en/);
    expect(problems).toMatch(/traduction ar vide/);
    expect(problems).toMatch(/traduction ar absente/);
    expect(problems).toMatch(/traduit autrement/);
    expect(problems).toMatch(/ar\.zero absente/);
    expect(problems).toMatch(/sans forme française/);
  });
});
