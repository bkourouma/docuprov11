import PDFDocument from 'pdfkit';
import { RLM, registerDejaVu, splitRuns, wrapRtl } from './pdf-rtl';

describe('splitRuns — passages arabes / latins d’une ligne', () => {
  it('une phrase arabe pure est un seul passage RTL', () => {
    expect(splitRuns('بطاقة معالجة المراسلة')).toEqual([
      { text: 'بطاقة معالجة المراسلة', rtl: true },
    ]);
  });

  it('un libellé arabe suivi d’une valeur latine : deux-points collés à l’arabe', () => {
    expect(splitRuns('الموضوع: Demande de subvention 2026')).toEqual([
      { text: 'الموضوع: ', rtl: true },
      { text: 'Demande de subvention 2026', rtl: false },
    ]);
  });

  it('une date reste un passage latin entier (jamais en miroir)', () => {
    expect(splitRuns('تاريخ المراسلة : 16/07/2026')).toEqual([
      { text: 'تاريخ المراسلة : ', rtl: true },
      { text: '16/07/2026', rtl: false },
    ]);
  });

  it('un texte latin pur reste latin, espaces comprises', () => {
    expect(splitRuns('Jean Agent')).toEqual([{ text: 'Jean Agent', rtl: false }]);
  });

  it('un nom latin au milieu d’une phrase arabe est isolé', () => {
    const runs = splitRuns('إلى عناية Jean Agent بخصوص الملف');
    expect(runs.map((r) => r.rtl)).toEqual([true, false, true]);
    expect(runs[1]?.text).toBe('Jean Agent');
  });

  it('la marque RTL borne un séparateur de colonnes entre deux passages latins', () => {
    const runs = splitRuns(`Facture 1  ${RLM}|${RLM}  16/07/2026`);
    expect(runs.map((r) => r.rtl)).toEqual([false, true, false]);
  });
});

describe('wrapRtl', () => {
  it('coupe aux espaces à la largeur demandée sans perdre de mot', () => {
    const pdf = new PDFDocument({ size: 'A4', margin: 48 });
    registerDejaVu(pdf);
    const text = 'هذه جملة طويلة جدا لاختبار التفاف الأسطر في ملف البطاقة عند الحاجة إليها فعلا';
    const lines = wrapRtl(pdf, text, 150, { font: 'DejaVu', size: 10 });
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(' ')).toBe(text);
    pdf.end();
  });

  it('respecte les sauts de ligne et les lignes vides', () => {
    const pdf = new PDFDocument({ size: 'A4', margin: 48 });
    registerDejaVu(pdf);
    expect(wrapRtl(pdf, 'أ\n\nب', 300, { font: 'DejaVu', size: 10 })).toEqual(['أ', '', 'ب']);
    pdf.end();
  });
});
