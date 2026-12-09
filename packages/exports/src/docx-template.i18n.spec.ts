import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import JSZip from 'jszip';
import { fillDocxTemplate, findDocxTokens } from './docx-template';
import { createExportTranslator, type ExportLocale } from './messages';

const DIR = join(__dirname, '../../../apps/api/assets/templates');
const NORMAL = 'FICHE_IMPUTATION.docx';
const ALTERNATE = 'FICHE_IMPUTATION - Copie.docx';

const replacements: Record<string, string> = {
  '%date_arrivee%': '16/07/2026',
  '%date_courrier%': '10/07/2026',
  '%numero_enregistrement%': '00042',
  '%numero_origine%': 'REF-88',
  '%correspondant%': 'Ministère des Finances',
  '%destinataire%': 'Admin Système',
  '%objet%': 'Demande de subvention & <2026>',
  '%description%': 'courrier-scanne',
  '%imputations%': 'Jean Agent',
  '%instructions%': 'Pour Suivi',
  '%datebutoire%': '18/07/2026',
  '%copies%': '- Paul Copie',
  '%name_stamp%': 'Agent BO',
  '%date_now%': '17/07/2026',
  '%grid_historique%': 'Aucun historique disponible',
};

async function parts(buf: Buffer): Promise<Record<string, string>> {
  const zip = await JSZip.loadAsync(buf);
  const out: Record<string, string> = {};
  for (const name of Object.keys(zip.files)) {
    if (/^word\/(document|header\d*)\.xml$/.test(name)) {
      out[name] = await zip.file(name)!.async('string');
    }
  }
  return out;
}

/** Texte des paragraphes (runs recomposés), un par ligne. */
const paragraphTexts = (xml: string): string[] =>
  (xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? [])
    .map((p) => [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => m[1]).join(''))
    .filter((t) => t !== '');

/** Contrôle minimal de bonne formation : balises appariées, aucune `<` ni `&` isolée. */
function assertWellFormed(xml: string): void {
  const stack: string[] = [];
  for (const m of xml.matchAll(/<(\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>/g)) {
    const [, closing, name, , selfClosing] = m;
    if (selfClosing) continue;
    if (closing) expect(stack.pop()).toBe(name);
    else stack.push(name!);
  }
  expect(stack).toEqual([]);
  // Hors balises : pas de `<` ni de `&` non échappés.
  const text = xml.replace(/<\?[\s\S]*?\?>/g, '').replace(/<[^>]*>/g, '');
  expect(text).not.toMatch(/[<>]/);
  expect(text.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, '')).not.toContain('&');
}

describe('fillDocxTemplate — langue du gabarit', () => {
  let normal: Buffer;
  let alternate: Buffer;
  beforeAll(async () => {
    normal = await readFile(join(DIR, NORMAL));
    alternate = await readFile(join(DIR, ALTERNATE));
  });

  it('français (option absente ou `fr`) : mêmes parties que la sortie historique, sans RTL', async () => {
    const legacy = await parts(await fillDocxTemplate(normal, replacements));
    const fr = await parts(await fillDocxTemplate(normal, replacements, { locale: 'fr' }));
    expect(fr).toEqual(legacy);
    expect(fr['word/document.xml']).not.toContain('<w:bidi');
    const text = paragraphTexts(fr['word/document.xml']!).join('\n');
    expect(text).toContain('FICHE DE TRAITEMENT DU COURRIER');
    expect(text).toContain('Date d’arrivée du courrier');
    expect(text).toMatch(/Date\s:\s+17\/07\/2026/);
  });

  const translated: ExportLocale[] = ['en', 'es', 'ar'];

  it.each(translated)('%s : libellés fixes traduits, jetons remplis, en-tête intact', async (loc) => {
    const t = createExportTranslator(loc);
    for (const template of [normal, alternate]) {
      const out = await fillDocxTemplate(template, replacements, { locale: loc });
      const p = await parts(out);
      const text = paragraphTexts(p['word/document.xml']!).join('\n');

      expect(text).toContain(t('FICHE DE TRAITEMENT DU COURRIER'));
      expect(text).toContain(t('I. INFORMATIONS GÉNÉRALES'));
      expect(text).toContain(`${t('Date d’arrivée du courrier')}:`);
      expect(text).toContain(`${t('Date du courrier')}:`);
      expect(text).toContain(`${t('Objet du courrier')}:`);
      expect(text).toContain(`${t('Agent du Service courrier')}:`);
      // Paragraphe mixte « Date :  %date_now% » : le libellé est traduit, la valeur substituée.
      expect(text).toContain(`${t('Date')}:  17/07/2026`);
      // Plus aucun libellé français du gabarit.
      for (const fr of [
        'FICHE DE TRAITEMENT',
        'INFORMATIONS GÉNÉRALES',
        'IMPUTATION DU COURRIER',
        'Numéro d’enregistrement',
        'Pièces jointes',
        'Provenance',
        'Agent du Service courrier',
      ]) {
        expect(text).not.toContain(fr);
      }
      // Jetons remplis (valeurs échappées en XML), jamais traduits.
      expect(text).toContain('16/07/2026');
      expect(text).toContain('Demande de subvention &amp; &lt;2026&gt;');
      expect(text).toContain('Ministère des Finances');
      // En-tête institutionnel du gabarit : volontairement NON traduit.
      const header = paragraphTexts(p['word/header1.xml']!).join('\n');
      expect(header).toContain('SENAT');
      expect(header).toContain('REPUBLIQUE DE COTE D’IVOIRE');
      expect(p['word/header1.xml']).not.toContain('<w:bidi');
      // XML bien formé, jetons restants = ceux volontairement non fournis.
      for (const xml of Object.values(p)) assertWellFormed(xml);
      expect(await findDocxTokens(out)).not.toContain('%objet%');
    }
  });

  it('gabarit alternatif : DESTINATAIRES / INSTRUCTIONS traduits', async () => {
    const t = createExportTranslator('en');
    const out = await fillDocxTemplate(alternate, replacements, { locale: 'en' });
    const text = paragraphTexts((await parts(out))['word/document.xml']!);
    expect(text).toContain(t('DESTINATAIRES'));
    expect(text).toContain(t('INSTRUCTIONS'));
    expect(text).not.toContain('DESTINATAIRES');
  });

  it('en / es : aucune mise en forme droite-à-gauche', async () => {
    for (const loc of ['en', 'es'] as const) {
      const xml = (await parts(await fillDocxTemplate(normal, replacements, { locale: loc })))[
        'word/document.xml'
      ]!;
      expect(xml).not.toContain('<w:bidi');
    }
  });

  it('ar : paragraphes du corps en `w:bidi`, 3 tableaux en `w:bidiVisual`, gras complexe', async () => {
    const p = await parts(await fillDocxTemplate(normal, replacements, { locale: 'ar' }));
    const xml = p['word/document.xml']!;
    const paragraphs = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? [];
    expect(paragraphs.length).toBeGreaterThan(20);
    for (const para of paragraphs) expect(para).toContain('<w:bidi/>');
    expect((xml.match(/<w:bidiVisual\/>/g) ?? []).length).toBe(3);
    // Un titre en gras reçoit aussi sa version « script complexe ».
    expect(xml).toContain('<w:b/><w:bCs/>');
    // L'en-tête institutionnel reste en gauche-à-droite.
    expect(p['word/header1.xml']).not.toContain('<w:bidi');
  });

  it('ar : `w:bidi` respecte l’ordre du schéma (avant jc/spacing/rPr, après pStyle/tabs)', async () => {
    const xml = (await parts(await fillDocxTemplate(normal, replacements, { locale: 'ar' })))[
      'word/document.xml'
    ]!;
    for (const pPr of xml.match(/<w:pPr>[\s\S]*?<\/w:pPr>/g) ?? []) {
      const at = pPr.indexOf('<w:bidi/>');
      expect(at).toBeGreaterThan(-1);
      const after = pPr.slice(at);
      const before = pPr.slice(0, at);
      expect(before).not.toMatch(/<w:(jc|spacing|ind|rPr|outlineLvl)\b/);
      expect(after).not.toMatch(/<w:(pStyle|tabs|numPr|keepNext|pBdr)\b/);
    }
    // `w:bidiVisual` : après tblStyle, avant tblW.
    expect(xml).toMatch(/<w:tblStyle[^>]*\/><w:bidiVisual\/><w:tblW/);
    expect(xml).toMatch(/<w:tblPr><w:bidiVisual\/><w:tblW/);
  });

  it('ar : une valeur multi-ligne et un jeton non fourni restent corrects', async () => {
    const out = await fillDocxTemplate(normal, { '%copies%': 'a\nb' }, { locale: 'ar' });
    const xml = (await parts(out))['word/document.xml']!;
    expect(xml).toContain('<w:br/>');
    expect(await findDocxTokens(out)).toContain('%objet%');
    assertWellFormed(xml);
  });
});
