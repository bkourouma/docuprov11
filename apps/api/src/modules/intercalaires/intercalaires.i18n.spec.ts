import { runWithLocale, type Locale } from '../../i18n';
import { IntercalairesController } from './intercalaires.controller';
import { IntercalairesService } from './intercalaires.service';

const composeMock = jest.fn(async () => new Uint8Array([37, 80, 68, 70]));
jest.mock('@archivage/pdf', () => ({ composeIntercalairesPdf: (...a: unknown[]) => composeMock(...(a as [])) }));

const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];

// La voie arabe compose un vrai PDF (police embarquée) : délai élargi pour une machine chargée.
jest.setTimeout(60_000);

function makeService(cat: { label: string; isBlank: boolean }) {
  const prisma = {
    intercalaireCategory: { findUnique: jest.fn(async () => cat) },
    documentType: { findMany: jest.fn(async () => [{ documentTypeId: 1, label: 'Facture' }]) },
  };
  return new IntercalairesService(prisma as never);
}

describe('intercalaires : nom de fichier', () => {
  const EXPECTED: Record<Locale, string> = {
    fr: 'inline; filename="intercalaires.pdf"',
    en: 'inline; filename="dividers.pdf"',
    es: 'inline; filename="separadores.pdf"',
    ar:
      'inline; filename="download.pdf"; filename*=UTF-8\'\'' +
      encodeURIComponent('الفواصل.pdf'),
  };
  it.each(LOCALES)('Content-Disposition en %s', async (locale) => {
    const service = { generate: jest.fn(async () => new Uint8Array([1])) };
    const controller = new IntercalairesController(service as never);
    const file = await runWithLocale(locale, () =>
      controller.generate({ category: 'BLANK', itemIds: [] } as never),
    );
    expect(file.getHeaders().disposition).toBe(EXPECTED[locale]);
  });
});

describe('intercalaires : libellés des feuilles', () => {
  beforeEach(() => composeMock.mockClear());

  const BLANK: Record<Locale, [string, string]> = {
    fr: ['Séparateur vierge', '(séparateur vierge)'],
    en: ['Blank divider', '(blank divider)'],
    es: ['Separador en blanco', '(separador en blanco)'],
    ar: ['فاصل فارغ', '(فاصل فارغ)'],
  };
  it.each(['fr', 'en', 'es'] as Locale[])('séparateur vierge en %s (voie pdf-lib)', async (locale) => {
    const service = makeService({ label: 'Séparateur vierge', isBlank: true });
    await runWithLocale(locale, () => service.generate('BLANK', []));
    expect(composeMock).toHaveBeenCalledTimes(1);
    const sheets = (composeMock.mock.calls[0] as unknown as [Array<Record<string, string>>])[0];
    expect(sheets[0]!.categoryLabel).toBe(BLANK[locale][0]);
    expect(sheets[0]!.itemLabel).toBe(BLANK[locale][1]);
  });

  it('arabe : voie DejaVu, PDF A4 d’une page', async () => {
    const service = makeService({ label: 'Séparateur vierge', isBlank: true });
    const bytes = await runWithLocale('ar', () => service.generate('BLANK', []));
    expect(composeMock).not.toHaveBeenCalled();
    expect(Buffer.from(bytes).toString('latin1')).toMatch(/DejaVu/);
  });

  it('catégorie traduite, libellé d’élément et catégorie personnalisée intacts', async () => {
    const service = makeService({ label: 'Type de document', isBlank: false });
    await runWithLocale('en', () => service.generate('TYPE_DOCUMENT', [1]));
    const sheets = (composeMock.mock.calls[0] as unknown as [Array<Record<string, string>>])[0];
    expect(sheets[0]).toMatchObject({ categoryLabel: 'Document type', itemLabel: 'Facture' });

    composeMock.mockClear();
    const custom = makeService({ label: 'Rayon spécial', isBlank: false });
    await runWithLocale('es', () => custom.generate('TYPE_DOCUMENT', [1]));
    const s2 = (composeMock.mock.calls[0] as unknown as [Array<Record<string, string>>])[0];
    expect(s2[0]!.categoryLabel).toBe('Rayon spécial');
  });

  it('libellé arabe en langue fr : voie DejaVu (pas de « ? »)', async () => {
    const prisma = {
      intercalaireCategory: { findUnique: jest.fn(async () => ({ label: 'Type de document', isBlank: false })) },
      documentType: { findMany: jest.fn(async () => [{ documentTypeId: 1, label: 'فاتورة' }]) },
    };
    const service = new IntercalairesService(prisma as never);
    const bytes = await runWithLocale('fr', () => service.generate('TYPE_DOCUMENT', [1]));
    expect(composeMock).not.toHaveBeenCalled();
    expect(Buffer.from(bytes).toString('latin1')).toMatch(/DejaVu/);
  });
});
