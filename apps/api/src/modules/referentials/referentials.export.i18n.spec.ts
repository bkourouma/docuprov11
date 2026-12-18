import { createRequire } from 'node:module';
import type { StreamableFile } from '@nestjs/common';
import { ReferentialsController } from './referentials.controller';
import { ReferentialsService } from './referentials.service';
import { runWithLocale, type Locale } from '../../i18n';

/**
 * Exports des référentiels dans la langue de l'appelant : titre de feuille, en-têtes, nom de
 * fichier et Content-Disposition (valide aussi pour un nom arabe). Prisma est simulé ; le fichier
 * produit est relu (ExcelJS / JSZip).
 */

// exceljs et jszip sont des dépendances du paquet d'export : on les résout depuis lui.
const fromExports = createRequire(require.resolve('@archivage/exports'));
const ExcelJS = fromExports('exceljs') as typeof import('exceljs');
const JSZip = fromExports('jszip') as typeof import('jszip');

const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];

interface Expect {
  title: Record<Locale, string>;
  headers: Record<Locale, string[]>;
  file: Record<Locale, string>;
}

const NAME: Record<Locale, string> = {
  fr: "Nom de l'élément",
  en: 'Item name',
  es: 'Nombre del elemento',
  ar: 'اسم العنصر',
};
const CODE: Record<Locale, string> = { fr: 'Code', en: 'Code', es: 'Código', ar: 'الرمز' };
const PARENT: Record<Locale, string> = { fr: 'Parent', en: 'Parent', es: 'Superior', ar: 'الأصل' };
const PARENT_ITEM: Record<Locale, string> = {
  fr: 'Élément parent',
  en: 'Parent item',
  es: 'Elemento principal',
  ar: 'العنصر الأصل',
};
const LABEL: Record<Locale, string> = { fr: 'Libellé', en: 'Label', es: 'Etiqueta', ar: 'التسمية' };
const per = (f: (l: Locale) => string[]): Record<Locale, string[]> => ({
  fr: f('fr'),
  en: f('en'),
  es: f('es'),
  ar: f('ar'),
});

const EXPECT: Record<'types' | 'plans' | 'locations' | 'dossiers', Expect> = {
  types: {
    title: { fr: 'Types de document', en: 'Document types', es: 'Tipos de documento', ar: 'أنواع الوثائق' },
    headers: per((l) => [LABEL[l]]),
    file: { fr: 'types-document', en: 'document-types', es: 'tipos-de-documento', ar: 'أنواع-الوثائق' },
  },
  plans: {
    title: {
      fr: 'Plan de classement',
      en: 'Classification plan',
      es: 'Cuadro de clasificación',
      ar: 'خطة التصنيف',
    },
    headers: per((l) => [NAME[l], CODE[l], PARENT[l]]),
    file: {
      fr: 'plan-classement',
      en: 'classification-plan',
      es: 'cuadro-de-clasificacion',
      ar: 'خطة-التصنيف',
    },
  },
  locations: {
    title: { fr: 'Géolocalisation', en: 'Geolocation', es: 'Geolocalización', ar: 'تحديد الموقع الجغرافي' },
    headers: per((l) => [NAME[l], CODE[l], PARENT[l]]),
    file: { fr: 'geolocalisation', en: 'geolocation', es: 'geolocalizacion', ar: 'تحديد-الموقع-الجغرافي' },
  },
  dossiers: {
    title: { fr: 'Dossiers', en: 'Folders', es: 'Carpetas', ar: 'المجلدات' },
    headers: per((l) => [NAME[l], CODE[l], PARENT_ITEM[l]]),
    file: { fr: 'dossiers', en: 'folders', es: 'carpetas', ar: 'المجلدات' },
  },
};

const tree = [
  { id: 1, label: 'Racine', code: 'R', parentId: null, depth: 0 },
  { id: 2, label: 'Enfant', code: null, parentId: 1, depth: 1 },
];

function makeService() {
  const prisma = {
    documentType: { findMany: jest.fn().mockResolvedValue([{ label: 'Facture' }]) },
    classificationPlan: {
      findMany: jest.fn().mockResolvedValue(tree.map((n) => ({ ...n, planId: n.id }))),
    },
    location: { findMany: jest.fn().mockResolvedValue(tree.map((n) => ({ ...n, locationId: n.id }))) },
    dossier: { findMany: jest.fn().mockResolvedValue(tree.map((n) => ({ ...n, dossierId: n.id }))) },
  };
  return new ReferentialsService(prisma as never, {} as never);
}

async function bodyOf(file: StreamableFile): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of file.getStream()) chunks.push(Buffer.from(c as Buffer));
  return Buffer.concat(chunks);
}

/** Un en-tête HTTP brut n'accepte que du latin1 : ici, de l'ASCII imprimable. */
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

type Name = keyof typeof EXPECT;
const CALLS: Array<[Name, (c: ReferentialsController) => Promise<StreamableFile>]> = [
  ['types', (c) => c.exportDocumentTypes('xlsx')],
  ['plans', (c) => c.exportPlans('xlsx')],
  ['locations', (c) => c.exportLocations('xlsx')],
  ['dossiers', (c) => c.exportDossiers('xlsx')],
];

describe('exports des référentiels (i18n)', () => {
  let controller: ReferentialsController;
  beforeEach(() => {
    controller = new ReferentialsController(makeService());
  });

  describe.each(CALLS)('%s', (name, call) => {
    it.each(LOCALES)('xlsx en %s : titre, en-têtes, nom de fichier, Content-Disposition', async (locale) => {
      const exp = EXPECT[name];
      const file = await runWithLocale(locale, () => call(controller));
      const filename = `${exp.file[locale]}.xlsx`;
      expectValidDisposition(file.getHeaders().disposition as string, filename);

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load((await bodyOf(file)) as never);
      const ws = wb.worksheets[0];
      expect(ws.name).toBe(exp.title[locale]);
      expect(ws.name.length).toBeLessThanOrEqual(31);
      expect(ws.name).not.toMatch(/[\\/?*[\]:]/);
      expect((ws.getRow(1).values as unknown[]).slice(1)).toEqual(exp.headers[locale]);
      expect(Boolean(ws.views?.[0]?.rightToLeft)).toBe(locale === 'ar');
    });
  });

  it('fr : sortie identique à l’existant (libellés indentés et parent conservés)', async () => {
    const file = await runWithLocale('fr', () => controller.exportPlans('xlsx'));
    expect(file.getHeaders().disposition).toBe('attachment; filename="plan-classement.xlsx"');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await bodyOf(file)) as never);
    const ws = wb.worksheets[0];
    expect((ws.getRow(3).values as unknown[]).slice(1)).toEqual(['    Enfant', '', 'Racine']);
  });

  it('sans contexte de langue : français', async () => {
    const res = await makeService().exportDocumentTypes('csv');
    expect(res.filename).toBe('types-document.csv');
    expect(res.buffer.toString('utf8').split(/\r?\n/)[0]).toBe('Libellé');
  });

  it.each(LOCALES)('csv en %s : en-têtes et nom de fichier du service', async (locale) => {
    const res = await runWithLocale(locale, () => makeService().exportDossiers('csv'));
    expect(res.filename).toBe(`${EXPECT.dossiers.file[locale]}.csv`);
    expect(res.buffer.toString('utf8').split(/\r?\n/)[0]).toBe(EXPECT.dossiers.headers[locale].join(','));
  });

  it('docx en arabe : titre, en-têtes et mise en forme droite-à-gauche', async () => {
    const res = await runWithLocale('ar', () => makeService().exportLocations('docx'));
    expect(res.filename).toBe('تحديد-الموقع-الجغرافي.docx');
    const zip = await JSZip.loadAsync(res.buffer);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('تحديد الموقع الجغرافي');
    expect(xml).toContain('اسم العنصر');
    expect(xml).toMatch(/<w:bidi|<w:rtl/);
  });

  it('docx en anglais : en-têtes traduits, pas de mise en forme RTL', async () => {
    const res = await runWithLocale('en', () => makeService().exportPlans('docx'));
    expect(res.filename).toBe('classification-plan.docx');
    const zip = await JSZip.loadAsync(res.buffer);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).toContain('Item name');
    expect(xml).not.toMatch(/<w:bidi|<w:rtl/);
  });
});
