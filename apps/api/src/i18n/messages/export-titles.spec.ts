import { LOCALES } from '../config';
import { createTranslator } from '../translate';

/**
 * Les titres d'export servent de nom de feuille Excel : 31 caractères au plus et aucun des
 * caractères * ? : \ / [ ] (sinon l'export échoue, quelle que soit la langue).
 */
const EXPORT_TITLE_KEYS = [
  'Tableau de bord — synthèse',
  'Documents',
  'Types de document',
  'Plan de classement',
  'Géolocalisation',
  'Dossiers',
];

describe('titres d’export (noms de feuille Excel)', () => {
  for (const locale of LOCALES) {
    it(`${locale} : longueur et caractères autorisés`, () => {
      const tr = createTranslator(locale);
      for (const key of EXPORT_TITLE_KEYS) {
        const title = tr.t(key);
        expect(title.length).toBeGreaterThan(0);
        expect(title.length).toBeLessThanOrEqual(31);
        for (const interdit of ['*', '?', ':', '\\', '/', '[', ']']) {
          expect(title).not.toContain(interdit);
        }
      }
    });
  }
});
