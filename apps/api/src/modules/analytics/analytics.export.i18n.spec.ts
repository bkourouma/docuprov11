import { createRequire } from 'node:module';
import type { StreamableFile } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import type { AnalyticsExportDto } from './analytics.dto';
import type { AuthUser } from '../auth/auth.types';
import { runWithLocale, type Locale } from '../../i18n';

/**
 * Export de la synthèse du tableau de bord dans la langue de l'appelant : titre, en-têtes,
 * libellés de section/ligne produits par le système (les noms de type et de dossier restent des
 * données), nom de fichier et Content-Disposition. Le fichier produit est relu.
 */

const fromExports = createRequire(require.resolve('@archivage/exports'));
const ExcelJS = fromExports('exceljs') as typeof import('exceljs');
const JSZip = fromExports('jszip') as typeof import('jszip');

const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];
const admin = { isAdmin: true, userGroupId: 1 } as unknown as AuthUser;

const EXPECT: Record<
  Locale,
  {
    title: string;
    headers: string[];
    file: string;
    summary: string;
    first: string;
    indexation: string;
    byType: string;
    byDossier: string;
  }
> = {
  fr: {
    title: 'Tableau de bord — synthèse',
    headers: ['Section', 'Libellé', 'Valeur'],
    file: 'documents.xlsx',
    summary: 'Synthèse',
    first: 'Total archivé (documents)',
    indexation: "Taux d'indexation",
    byType: 'Par type',
    byDossier: 'Par dossier',
  },
  en: {
    title: 'Dashboard — summary',
    headers: ['Section', 'Label', 'Value'],
    file: 'documents.xlsx',
    summary: 'Summary',
    first: 'Total archived (documents)',
    indexation: 'Indexing rate',
    byType: 'By type',
    byDossier: 'By folder',
  },
  es: {
    title: 'Panel de control — resumen',
    headers: ['Sección', 'Etiqueta', 'Valor'],
    file: 'documentos.xlsx',
    summary: 'Resumen',
    first: 'Total archivado (documentos)',
    indexation: 'Tasa de indexación',
    byType: 'Por tipo',
    byDossier: 'Por carpeta',
  },
  ar: {
    title: 'لوحة المتابعة — ملخص',
    headers: ['القسم', 'التسمية', 'القيمة'],
    file: 'الوثائق.xlsx',
    summary: 'ملخص',
    first: 'إجمالي المؤرشف (وثائق)',
    indexation: 'معدل الفهرسة',
    byType: 'حسب النوع',
    byDossier: 'حسب المجلد',
  },
};

const overview = {
  kpis: { totalDocuments: 42, totalPages: 300, totalBytes: 1024, periodDocuments: 5, indexationRate: 0.5 },
  pipeline: { failureRate: 0.25 },
  byType: [{ name: 'Facture', value: 3 }],
  byDossier: [{ name: 'Dossier A', value: 4 }],
};

function makeController() {
  const service = new AnalyticsService({} as never);
  jest.spyOn(service, 'overview').mockResolvedValue(overview as never);
  return new AnalyticsController(service, {} as never);
}

async function bodyOf(file: StreamableFile): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of file.getStream()) chunks.push(Buffer.from(c as Buffer));
  return Buffer.concat(chunks);
}

const body = (format: AnalyticsExportDto['format']) => ({ format }) as AnalyticsExportDto;

function expectValidDisposition(header: string, filename: string): void {
  expect(header).toMatch(/^[\x20-\x7e]+$/);
  if (/^[A-Za-z0-9._ -]+$/.test(filename)) {
    expect(header).toBe(`attachment; filename="${filename}"`);
  } else {
    const m = /filename\*=UTF-8''([^;]+)$/.exec(header);
    expect(m).not.toBeNull();
    expect(decodeURIComponent(m![1])).toBe(filename);
  }
}

describe('export de la synthèse analytics (i18n)', () => {
  it.each(LOCALES)('xlsx en %s', async (locale) => {
    const exp = EXPECT[locale];
    const file = await runWithLocale(locale, () => makeController().export(body('xlsx'), admin));
    expectValidDisposition(file.getHeaders().disposition as string, exp.file);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await bodyOf(file)) as never);
    const ws = wb.worksheets[0];
    expect(ws.name).toBe(exp.title);
    expect(ws.name.length).toBeLessThanOrEqual(31);
    expect(ws.name).not.toMatch(/[\\/?*[\]:]/);
    expect(Boolean(ws.views?.[0]?.rightToLeft)).toBe(locale === 'ar');
    const rows = Array.from({ length: ws.rowCount }, (_, i) => (ws.getRow(i + 1).values as unknown[]).slice(1));
    expect(rows[0]).toEqual(exp.headers);
    expect(rows[1]).toEqual([exp.summary, exp.first, '42']);
    expect(rows[5]).toEqual([exp.summary, exp.indexation, '50%']);
    // Les noms de type et de dossier sont des données : jamais traduits.
    expect(rows[7]).toEqual([exp.byType, 'Facture', '3']);
    expect(rows[8]).toEqual([exp.byDossier, 'Dossier A', '4']);
  });

  it('fr : lignes identiques à l’existant', async () => {
    const service = new AnalyticsService({} as never);
    jest.spyOn(service, 'overview').mockResolvedValue(overview as never);
    expect(await service.overviewRows({} as never, admin)).toEqual([
      { section: 'Synthèse', libelle: 'Total archivé (documents)', valeur: 42 },
      { section: 'Synthèse', libelle: 'Pages numérisées', valeur: 300 },
      { section: 'Synthèse', libelle: 'Volume (octets)', valeur: 1024 },
      { section: 'Synthèse', libelle: 'Documents sur la période', valeur: 5 },
      { section: 'Synthèse', libelle: "Taux d'indexation", valeur: '50%' },
      { section: 'Synthèse', libelle: "Taux d'échec des lots", valeur: '25%' },
      { section: 'Par type', libelle: 'Facture', valeur: 3 },
      { section: 'Par dossier', libelle: 'Dossier A', valeur: 4 },
    ]);
  });

  it('csv en espagnol : en-têtes traduits', async () => {
    const file = await runWithLocale('es', () => makeController().export(body('csv'), admin));
    expect((await bodyOf(file)).toString('utf8').split(/\r?\n/)[0]).toBe('Sección,Etiqueta,Valor');
  });

  it('docx en arabe : titre, en-têtes et droite-à-gauche', async () => {
    const file = await runWithLocale('ar', () => makeController().export(body('docx'), admin));
    const zip = await JSZip.loadAsync(await bodyOf(file));
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('لوحة المتابعة — ملخص');
    expect(xml).toContain('القسم');
    expect(xml).toMatch(/<w:bidi|<w:rtl/);
  });

  it('docx en français : sans mise en forme RTL', async () => {
    const file = await makeController().export(body('docx'), admin);
    const zip = await JSZip.loadAsync(await bodyOf(file));
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Tableau de bord — synthèse');
    expect(xml).not.toMatch(/<w:bidi|<w:rtl/);
  });
});
