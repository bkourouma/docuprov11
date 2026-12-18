// @archivage/exports — P3 grid exports (T051): xlsx (ExcelJS), csv (fast-csv),
// docx (docx), pdf (PDFKit). Each reflects exactly the rows/columns it is given.
//
// Remplissage d'un gabarit .docx existant : voir ./docx-template (la lib `docx` ci-dessous CRÉE
// des documents, elle ne sait pas remplir un modèle).
export { fillDocxTemplate, findDocxTokens } from './docx-template';
export { fichePdfDoc, renderFichePdf, type FichePdfDoc, type FicheSection } from './fiche-pdf';
// Langues : dictionnaire local au paquet (voir ./messages) et en-tête Content-Disposition valide
// pour un nom non ASCII.
export {
  EXPORT_MESSAGES,
  createExportTranslator,
  normalizeExportLocale,
  type ExportEntry,
  type ExportLocale,
  type ExportVars,
} from './messages';
export { contentDisposition } from './content-disposition';
import ExcelJS from 'exceljs';
import { writeToBuffer } from 'fast-csv';
import {
  AlignmentType,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  HeadingLevel,
} from 'docx';
import PDFDocument from 'pdfkit';
import { createExportTranslator, normalizeExportLocale, type ExportLocale } from './messages';
import {
  RLM,
  drawRtlLine,
  registerDejaVu,
  rtlLineHeight,
  wrapRtl,
  type RtlStyle,
} from './pdf-rtl';

export interface ExportColumn {
  key: string;
  header: string;
}

export interface ExportRequest {
  columns: ExportColumn[];
  rows: Array<Record<string, unknown>>;
  /** Titre déjà traduit par l'appelant ; absent : « Documents » dans la langue de `locale`. */
  title?: string;
  /**
   * Langue du fichier (défaut `fr`, sortie inchangée). N'affecte PAS le texte — en-têtes et titre
   * sont fournis déjà traduits — mais la mise en forme : `ar` = droite-à-gauche (feuille Excel,
   * tableau Word, PDF en DejaVu aligné à droite). Le titre et le nom de feuille par défaut, eux,
   * sont traduits.
   */
  locale?: ExportLocale;
}

export type ExportFormat = 'xlsx' | 'csv' | 'docx' | 'pdf';

/**
 * Identité « Plus Admin » (relook 002) reportée ici en valeurs littérales.
 *
 * Ce paquet tourne côté Node (API et worker) : il ne peut pas importer `apps/web/app/theme/tokens.ts`
 * (module du front), et ni ExcelJS ni PDFKit ne savent lire une variable CSS — ils veulent un ARGB
 * ou un hex. Les valeurs sont donc RECOPIÉES depuis les tokens et doivent être mises à jour à la
 * main si les tokens évoluent. Volontairement sobre : ces fichiers sont imprimés et archivés, pas
 * consultés dans un navigateur — pas d'aplat massif, pas de dégradé.
 *
 * primary #0033c4 · border #e4e9f0 · text #030303 · borderControl #8d95a5 (cf. design-tokens.md).
 */
const BRAND = {
  /** Bleu roi : en-tête de tableau Excel, titres de document. */
  primary: '#0033c4',
  primaryArgb: 'FF0033C4',
  /** Blanc posé sur le bleu roi : 9,25:1. */
  onPrimaryArgb: 'FFFFFFFF',
  /** Filets et bordures de cellules (token `border`). */
  rule: '#e4e9f0',
  ruleArgb: 'FFE4E9F0',
  /** Corps de texte (token `text`). */
  text: '#030303',
} as const;

function cell(value: unknown): string {
  return value == null ? '' : String(value);
}

export async function toXlsx(req: ExportRequest): Promise<Buffer> {
  const locale = normalizeExportLocale(req.locale);
  const rtl = locale === 'ar';
  const wb = new ExcelJS.Workbook();
  // Nom de feuille : 31 caractères au plus, sans \ / ? * [ ] : — celui par défaut (traduit) les respecte.
  const ws = wb.addWorksheet(
    req.title ?? createExportTranslator(locale)('Documents'),
    rtl ? { views: [{ rightToLeft: true }] } : undefined,
  );
  ws.columns = req.columns.map((c) => ({ header: c.header, key: c.key, width: 24 }));
  for (const row of req.rows) {
    ws.addRow(Object.fromEntries(req.columns.map((c) => [c.key, cell(row[c.key])])));
  }

  // Habillage : ligne 1 en bleu roi / blanc gras, filets fins sur toutes les cellules. Aucune
  // donnée ni colonne n'est touchée — uniquement le style des cellules déjà écrites.
  const thin = { style: 'thin' as const, color: { argb: BRAND.ruleArgb } };
  ws.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    row.eachCell({ includeEmpty: true }, (c) => {
      c.border = { top: thin, left: thin, bottom: thin, right: thin };
      if (rowNumber === 1) {
        c.font = { bold: true, color: { argb: BRAND.onPrimaryArgb } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND.primaryArgb } };
        c.alignment = rtl
          ? { vertical: 'middle', readingOrder: 'rtl' }
          : { vertical: 'middle' };
      } else if (rtl) {
        c.alignment = { readingOrder: 'rtl' };
      }
    });
  });
  ws.getRow(1).height = 20;

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function toCsv(req: ExportRequest): Promise<Buffer> {
  // Inchangé quelle que soit la langue : le CSV n'a pas de mise en forme (UTF-8 sans BOM, comme
  // avant — Excel, lui, n'identifie l'UTF-8 que s'il y a un BOM).
  const data: string[][] = [
    req.columns.map((c) => c.header),
    ...req.rows.map((r) => req.columns.map((c) => cell(r[c.key]))),
  ];
  return writeToBuffer(data);
}

export async function toDocx(req: ExportRequest): Promise<Buffer> {
  const locale = normalizeExportLocale(req.locale);
  const rtl = locale === 'ar';
  // Arabe : paragraphes en droite-à-gauche et runs marqués RTL (Word applique alors gras/taille
  // « complexes »). Les autres langues gardent exactement les objets d'avant.
  const text = (value: string, bold = false) =>
    rtl
      ? new TextRun({ text: value, bold, rightToLeft: true })
      : new TextRun({ text: value, bold });
  const para = (value: string, bold = false) =>
    rtl
      ? new Paragraph({ children: [text(value, bold)], bidirectional: true })
      : bold
        ? new Paragraph({ children: [text(value, true)] })
        : new Paragraph(value);

  const headerRow = new TableRow({
    children: req.columns.map((c) => new TableCell({ children: [para(c.header, true)] })),
  });
  const bodyRows = req.rows.map(
    (r) =>
      new TableRow({
        children: req.columns.map((c) => new TableCell({ children: [para(cell(r[c.key]))] })),
      }),
  );
  const title = req.title ?? createExportTranslator(locale)('Documents');
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: title,
            heading: HeadingLevel.HEADING_1,
            ...(rtl ? { bidirectional: true, alignment: AlignmentType.START } : {}),
          }),
          new Table({
            rows: [headerRow, ...bodyRows],
            ...(rtl ? { visuallyRightToLeft: true } : {}),
          }),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

/** Séparateur de colonnes en arabe : borné par des marques RTL pour ne pas se fondre dans un passage latin. */
const SEP = `  ${RLM}|${RLM}  `;

/** Grille en arabe : lignes « colonne | colonne » posées de droite à gauche (1re colonne à droite). */
function toPdfRtl(doc: InstanceType<typeof PDFDocument>, req: ExportRequest, title: string): void {
  registerDejaVu(doc);
  const left = doc.page.margins.left;
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  let y = doc.page.margins.top;
  const ensure = (h: number) => {
    if (y + h > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
      y = doc.page.margins.top;
    }
  };
  const lines = (text: string, style: RtlStyle) => {
    const lh = rtlLineHeight(doc, style);
    for (const line of wrapRtl(doc, text, width, style)) {
      ensure(lh);
      drawRtlLine(doc, line, left, y, width, style);
      y += lh;
    }
  };

  const titleStyle = { font: 'DejaVu-Bold', size: 16 };
  doc.fillColor(BRAND.primary);
  lines(title, titleStyle);
  y += rtlLineHeight(doc, titleStyle) * 0.35;
  doc
    .moveTo(left, y)
    .lineTo(left + width, y)
    .lineWidth(0.5)
    .strokeColor(BRAND.rule)
    .stroke();
  y += rtlLineHeight(doc, titleStyle) * 0.5;

  doc.fillColor(BRAND.text);
  lines(req.columns.map((c) => c.header).join(SEP), { font: 'DejaVu-Bold', size: 9 });
  for (const row of req.rows) {
    lines(req.columns.map((c) => cell(row[c.key])).join(SEP), { font: 'DejaVu', size: 9 });
  }
}

export function toPdf(req: ExportRequest): Promise<Buffer> {
  const locale = normalizeExportLocale(req.locale);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 30, layout: 'landscape' });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const title = req.title ?? createExportTranslator(locale)('Documents');

    if (locale === 'ar') {
      // Helvetica (WinAnsi) n'a pas l'arabe : DejaVu, posé ligne à ligne de droite à gauche.
      try {
        toPdfRtl(doc, req, title);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
      doc.end();
      return;
    }

    // Titre en bleu roi, puis filet de séparation sur toute la largeur utile : le seul habillage
    // du document (mêmes colonnes, mêmes libellés, même ordre qu'avant).
    doc.font('Helvetica-Bold').fontSize(16).fillColor(BRAND.primary);
    doc.text(title);
    doc.moveDown(0.35);

    const ruleY = doc.y;
    doc
      .moveTo(doc.page.margins.left, ruleY)
      .lineTo(doc.page.width - doc.page.margins.right, ruleY)
      .lineWidth(0.5)
      .strokeColor(BRAND.rule)
      .stroke();
    doc.moveDown(0.5);

    doc.fillColor(BRAND.text).fontSize(9);
    doc.font('Helvetica-Bold').text(req.columns.map((c) => c.header).join('  |  '));
    doc.font('Helvetica');
    for (const row of req.rows) {
      doc.text(req.columns.map((c) => cell(row[c.key])).join('  |  '));
    }
    doc.end();
  });
}

export async function exportRows(
  format: ExportFormat,
  req: ExportRequest,
): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
  // Nom par défaut traduit (`documents` en français), extension inchangée.
  const base = createExportTranslator(normalizeExportLocale(req.locale))('documents');
  switch (format) {
    case 'xlsx':
      return {
        buffer: await toXlsx(req),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${base}.xlsx`,
      };
    case 'csv':
      return {
        buffer: await toCsv(req),
        contentType: 'text/csv; charset=utf-8',
        filename: `${base}.csv`,
      };
    case 'docx':
      return {
        buffer: await toDocx(req),
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        filename: `${base}.docx`,
      };
    case 'pdf':
      return {
        buffer: await toPdf(req),
        contentType: 'application/pdf',
        filename: `${base}.pdf`,
      };
  }
}
// Feuilles d'intercalaires en DejaVu (arabe et caractères hors Latin-1) ; voie fr/en/es : @archivage/pdf.
export {
  composeIntercalairesPdfUnicode,
  hasRtlChars,
  needsUnicodeFont,
  type IntercalaireUnicodeSheet,
  type IntercalairesUnicodeOptions,
} from './intercalaires-pdf';
