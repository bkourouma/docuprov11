import { createRequire } from 'node:module';
import type { StreamableFile } from '@nestjs/common';
import { DocumentsController } from './documents.controller';
import type { ExportDto } from '../search/search.dto';
import type { AuthUser } from '../auth/auth.types';
import { runWithLocale, type Locale } from '../../i18n';

/**
 * Export de la recherche de documents dans la langue de l'appelant : titre, en-têtes de colonnes,
 * nom de fichier et Content-Disposition. Les valeurs (libellés, cotes…) sont des données.
 */

const fromExports = createRequire(require.resolve('@archivage/exports'));
const ExcelJS = fromExports('exceljs') as typeof import('exceljs');
const JSZip = fromExports('jszip') as typeof import('jszip');

const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];
const user = { isAdmin: true, userGroupId: 1 } as unknown as AuthUser;

const EXPECT: Record<Locale, { title: string; file: string; headers: string[] }> = {
  fr: {
    title: 'Documents',
    file: 'documents.xlsx',
    headers: ['Libellé', 'Type de document', 'N° pièce', 'Date document', 'Dossier', 'Plan de classement', 'Localisation'],
  },
  en: {
    title: 'Documents',
    file: 'documents.xlsx',
    headers: ['Label', 'Document type', 'Piece no.', 'Document date', 'Folder', 'Classification plan', 'Location'],
  },
  es: {
    title: 'Documentos',
    file: 'documentos.xlsx',
    headers: [
      'Etiqueta',
      'Tipo de documento',
      'N.º de pieza',
      'Fecha del documento',
      'Carpeta',
      'Cuadro de clasificación',
      'Ubicación',
    ],
  },
  ar: {
    title: 'الوثائق',
    file: 'الوثائق.xlsx',
    headers: ['التسمية', 'نوع الوثيقة', 'رقم القطعة', 'تاريخ الوثيقة', 'مجلد', 'خطة التصنيف', 'الموقع'],
  },
};

const docRows = [
  {
    label: 'Facture 1',
    documentType: 'Facture',
    cote: 'C-1',
    documentDate: '2026-01-02',
    dossier: 'Dossier A',
    plan: 'Plan 1',
    location: 'Salle 3',
  },
];

function makeController() {
  const search = { searchAll: jest.fn().mockResolvedValue(docRows) };
  return new DocumentsController(search as never, {} as never, {} as never, {} as never, {} as never);
}

async function bodyOf(file: StreamableFile): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of file.getStream()) chunks.push(Buffer.from(c as Buffer));
  return Buffer.concat(chunks);
}

const dto = (format: ExportDto['format']) => ({ format }) as ExportDto;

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

describe('export des documents (i18n)', () => {
  it.each(LOCALES)('xlsx en %s', async (locale) => {
    const exp = EXPECT[locale];
    const file = await runWithLocale(locale, () => makeController().export(dto('xlsx'), user));
    expectValidDisposition(file.getHeaders().disposition as string, exp.file);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await bodyOf(file)) as never);
    const ws = wb.worksheets[0];
    expect(ws.name).toBe(exp.title);
    expect(Boolean(ws.views?.[0]?.rightToLeft)).toBe(locale === 'ar');
    expect((ws.getRow(1).values as unknown[]).slice(1)).toEqual(exp.headers);
    expect((ws.getRow(2).values as unknown[]).slice(1)).toEqual([
      'Facture 1',
      'Facture',
      'C-1',
      '2026-01-02',
      'Dossier A',
      'Plan 1',
      'Salle 3',
    ]);
  });

  it('fr sans contexte : Content-Disposition identique à l’existant', async () => {
    const file = await makeController().export(dto('csv'), user);
    expect(file.getHeaders().disposition).toBe('attachment; filename="documents.csv"');
    expect((await bodyOf(file)).toString('utf8').split(/\r?\n/)[0]).toBe(EXPECT.fr.headers.join(','));
  });

  it('docx en arabe : droite-à-gauche et en-têtes arabes', async () => {
    const file = await runWithLocale('ar', () => makeController().export(dto('docx'), user));
    const zip = await JSZip.loadAsync(await bodyOf(file));
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('نوع الوثيقة');
    expect(xml).toMatch(/<w:bidi|<w:rtl/);
  });

  it('docx en espagnol : en-têtes espagnols', async () => {
    const file = await runWithLocale('es', () => makeController().export(dto('docx'), user));
    const zip = await JSZip.loadAsync(await bodyOf(file));
    expect(await zip.file('word/document.xml')!.async('string')).toContain('Cuadro de clasificación');
  });
});
