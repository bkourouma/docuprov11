import { contentDisposition } from './content-disposition';
import {
  EXPORT_MESSAGES,
  createExportTranslator,
  normalizeExportLocale,
  type ExportLocale,
} from './messages';

const vars = (text: string) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

describe('dictionnaire des exports', () => {
  it('chaque entrée a en, es, ar non vides et les mêmes variables {x} que le français', () => {
    for (const [key, entry] of Object.entries(EXPORT_MESSAGES)) {
      for (const loc of ['en', 'es', 'ar'] as const) {
        expect(entry[loc]?.trim()).toBeTruthy();
        expect({ key, loc, vars: vars(entry[loc]) }).toEqual({ key, loc, vars: vars(key) });
      }
    }
  });

  it('traduit dans chaque langue ; le français rend la clé', () => {
    expect(createExportTranslator('fr')('Documents')).toBe('Documents');
    expect(createExportTranslator('en')('Documents')).toBe('Documents');
    expect(createExportTranslator('es')('Provenance')).toBe('Procedencia');
    expect(createExportTranslator('ar')('Objet du courrier')).toBe('موضوع المراسلة');
  });

  it('repli : une clé inconnue rend la clé, interpolée', () => {
    const t = createExportTranslator('en');
    expect(t('Texte inconnu {n}', { n: 3 })).toBe('Texte inconnu 3');
    expect(t('toString')).toBe('toString');
  });

  it('même traduction que le web pour les termes communs (glossaire)', () => {
    expect(EXPORT_MESSAGES['Utilisateur']).toEqual({ en: 'User', es: 'Usuario', ar: 'المستخدم' });
    expect(EXPORT_MESSAGES['Destinataire']?.ar).toBe('المستلم');
    expect(EXPORT_MESSAGES['Date du courrier']?.es).toBe('Fecha de la correspondencia');
  });

  it('normalizeExportLocale : langue valide ou repli français', () => {
    const cases: Array<[string | null | undefined, ExportLocale]> = [
      ['ar', 'ar'],
      ['en', 'en'],
      ['es', 'es'],
      ['fr', 'fr'],
      ['de', 'fr'],
      ['', 'fr'],
      [null, 'fr'],
      [undefined, 'fr'],
    ];
    for (const [input, expected] of cases) expect(normalizeExportLocale(input)).toBe(expected);
  });
});

describe('contentDisposition', () => {
  it('nom ASCII sûr : EXACTEMENT comme avant', () => {
    expect(contentDisposition('attachment', 'documents.xlsx')).toBe(
      'attachment; filename="documents.xlsx"',
    );
    expect(contentDisposition('inline', 'FICHE_IMPUTATION_7_20260716080500.pdf')).toBe(
      'inline; filename="FICHE_IMPUTATION_7_20260716080500.pdf"',
    );
  });

  it('nom arabe : repli ASCII + filename* percent-encodé', () => {
    const header = contentDisposition('attachment', 'الوثائق.xlsx');
    expect(header).toBe(
      `attachment; filename="download.xlsx"; filename*=UTF-8''${encodeURIComponent('الوثائق.xlsx')}`,
    );
    // L'en-tête ne contient que de l'ASCII imprimable.
    expect(header).toMatch(/^[\x20-\x7e]+$/);
  });

  it('nom mixte : le repli garde la partie ASCII', () => {
    const header = contentDisposition(
      'attachment',
      'بطاقة_الإسناد_7_20260716080500.docx',
    );
    expect(header).toContain('filename="_7_20260716080500.docx"');
    expect(header).toContain("filename*=UTF-8''");
  });

  it('accents : repli sans diacritiques, nom réel dans filename*', () => {
    const header = contentDisposition('inline', 'Fiche déjà prête.pdf');
    expect(header).toBe(
      `inline; filename="Fiche deja prete.pdf"; filename*=UTF-8''${encodeURIComponent('Fiche déjà prête.pdf')}`,
    );
  });

  it('guillemets et caractères spéciaux : jamais dans le repli, apostrophe encodée', () => {
    const header = contentDisposition('attachment', `a"b'(c)*.pdf`);
    expect(header).toContain('filename="a_b_c_.pdf"');
    expect(header).toContain("filename*=UTF-8''a%22b%27%28c%29%2A.pdf");
  });
});
