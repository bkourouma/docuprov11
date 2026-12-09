import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { exportRows, toCsv, toDocx, toPdf, toXlsx, type ExportRequest } from '../src';

const base: ExportRequest = {
  columns: [
    { key: 'label', header: 'Libellé' },
    { key: 'cote', header: 'Cote' },
  ],
  rows: [
    { label: 'Facture 2026', cote: 'C-001' },
    { label: 'Contrat annuel', cote: 'C-002' },
  ],
};
const arabic: ExportRequest = {
  columns: [
    { key: 'label', header: 'التسمية' },
    { key: 'cote', header: 'الرمز' },
  ],
  rows: [{ label: 'وثيقة 1', cote: 'C-001' }],
  locale: 'ar',
};

/** Première feuille d'un classeur xlsx (le typage de `load` attend l'ancien `Buffer`). */
async function firstSheet(buf: Buffer): Promise<ExcelJS.Worksheet> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);
  return wb.worksheets[0]!;
}

const docXml = async (buf: Buffer) =>
  (await (await JSZip.loadAsync(buf)).file('word/document.xml')!.async('string')) as string;

describe('exports — langue (mise en forme et noms par défaut)', () => {
  it('noms de fichier par défaut : français inchangé, autres langues traduites', async () => {
    const expected = { fr: 'documents', en: 'documents', es: 'documentos', ar: 'الوثائق' } as const;
    for (const [locale, name] of Object.entries(expected)) {
      for (const format of ['xlsx', 'csv', 'docx', 'pdf'] as const) {
        const out = await exportRows(format, { ...base, locale: locale as 'fr' });
        expect(out.filename).toBe(`${name}.${format}`);
      }
    }
    expect((await exportRows('xlsx', base)).filename).toBe('documents.xlsx');
  });

  it('xlsx : sans locale (ou fr), feuille « Documents » et lecture de gauche à droite', async () => {
    const ws = await firstSheet(await toXlsx(base));
    expect(ws.name).toBe('Documents');
    expect(ws.views?.[0]?.rightToLeft ?? false).toBe(false);
  });

  it('xlsx ar : feuille traduite, mode droite-à-gauche, titre explicite conservé', async () => {
    const ws = await firstSheet(await toXlsx(arabic));
    expect(ws.name).toBe('الوثائق');
    expect(ws.name.length).toBeLessThanOrEqual(31);
    expect(ws.views?.[0]?.rightToLeft).toBe(true);
    expect(ws.getCell('A1').value).toBe('التسمية');
    expect(ws.getCell('A2').value).toBe('وثيقة 1');

    expect((await firstSheet(await toXlsx({ ...arabic, title: 'مستندات' }))).name).toBe('مستندات');
  });

  it('xlsx en / es : nom de feuille traduit, pas de droite-à-gauche', async () => {
    for (const [locale, name] of [
      ['en', 'Documents'],
      ['es', 'Documentos'],
    ] as const) {
      const ws = await firstSheet(await toXlsx({ ...base, locale }));
      expect(ws.name).toBe(name);
      expect(ws.views?.[0]?.rightToLeft ?? false).toBe(false);
    }
  });

  it('docx : français sans droite-à-gauche', async () => {
    const xml = await docXml(await toDocx(base));
    expect(xml).toContain('Documents');
    expect(xml).not.toContain('<w:bidi');
    expect(xml).not.toContain('<w:rtl');
  });

  it('docx ar : paragraphes bidi, tableau visuellement RTL, titre par défaut traduit', async () => {
    const xml = await docXml(await toDocx(arabic));
    expect(xml).toContain('<w:bidi/>');
    expect(xml).toContain('<w:bidiVisual/>');
    expect(xml).toContain('<w:rtl/>');
    expect(xml).toContain('الوثائق');
    expect(xml).toContain('التسمية');
    // Le titre explicite de l'appelant l'emporte.
    expect(await docXml(await toDocx({ ...arabic, title: 'قائمة' }))).toContain('قائمة');
  });

  it('pdf : français en Helvetica (inchangé), arabe en DejaVu', async () => {
    const fr = (await toPdf(base)).toString('latin1');
    expect(fr).toMatch(/Helvetica/);
    expect(fr).not.toMatch(/DejaVu/);

    const ar = await toPdf(arabic);
    expect(ar.subarray(0, 4).toString('ascii')).toBe('%PDF');
    expect(ar.toString('latin1')).toMatch(/DejaVuSans/);
  });

  it('pdf ar : beaucoup de lignes tiennent sur plusieurs pages sans erreur', async () => {
    const rows = Array.from({ length: 150 }, (_, i) => ({ label: `وثيقة ${i}`, cote: `C-${i}` }));
    const buf = await toPdf({ ...arabic, rows });
    expect((buf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length).toBeGreaterThan(1);
  });

  it('csv : identique quelle que soit la langue', async () => {
    const fr = (await toCsv(base)).toString('utf8');
    expect((await toCsv({ ...base, locale: 'ar' })).toString('utf8')).toBe(fr);
    expect((await toCsv({ ...base, locale: 'en' })).toString('utf8')).toBe(fr);
  });
});
