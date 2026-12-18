// Feuilles d'intercalaires (A4, une page par feuille) en PDFKit + DejaVu : voie utilisée quand un
// libellé ne tient pas dans Helvetica/WinAnsi (arabe, hébreu, caractères hors Latin-1). Même mise
// en page que `composeIntercalairesPdf` (@archivage/pdf, pdf-lib) qui reste la voie fr/en/es.
import PDFDocument from 'pdfkit';
import { drawRtlLine, registerDejaVu, rtlLineHeight, wrapRtl, type RtlStyle } from './pdf-rtl';

export interface IntercalaireUnicodeSheet {
  categoryLabel: string;
  itemLabel: string;
  qrPng: Uint8Array;
}

export interface IntercalairesUnicodeOptions {
  /** `true` : libellés posés avec le tracé droite-à-gauche (arabe), centrés. */
  rtl: boolean;
}

const A4: [number, number] = [595.28, 841.89];
const QR_SIZE = 280;
const SIDE_MARGIN = 50;
const RTL_CHARS = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

/** Vrai si le texte contient de l'arabe ou de l'hébreu. */
export function hasRtlChars(text: string): boolean {
  return RTL_CHARS.test(text);
}

/** Vrai si Helvetica (WinAnsi) remplacerait un caractère du texte par « ? » (hors U+0020-U+00FF). */
export function needsUnicodeFont(text: string): boolean {
  return /[^\x20-\xFF]/.test(text);
}

export function composeIntercalairesPdfUnicode(
  sheets: IntercalaireUnicodeSheet[],
  opts: IntercalairesUnicodeOptions,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: A4, margin: 0, autoFirstPage: false });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(new Uint8Array(Buffer.concat(chunks))));
    doc.on('error', reject);

    try {
      registerDejaVu(doc);
      const [width, height] = A4;
      const boxX = SIDE_MARGIN;
      const boxW = width - 2 * SIDE_MARGIN;

      const drawLabel = (text: string, style: RtlStyle, y: number) => {
        doc.fillColor('#000000');
        if (opts.rtl) {
          const lh = rtlLineHeight(doc, style);
          wrapRtl(doc, text, boxW, style).forEach((line, i) => {
            drawRtlLine(doc, line, boxX, y + i * lh, boxW, style, 'center');
          });
        } else {
          doc.font(style.font).fontSize(style.size);
          doc.text(text, boxX, y, { width: boxW, align: 'center' });
        }
      };

      for (const sheet of sheets) {
        doc.addPage({ size: A4, margin: 0 });
        // Majuscules pour le latin seulement (sans effet sur l'arabe ; on évite de toucher l'hébreu).
        const category = hasRtlChars(sheet.categoryLabel)
          ? sheet.categoryLabel
          : sheet.categoryLabel.toUpperCase();
        drawLabel(category, { font: 'DejaVu-Bold', size: 22 }, 118);
        const qrY = (height - QR_SIZE) / 2;
        doc.image(Buffer.from(sheet.qrPng), (width - QR_SIZE) / 2, qrY, {
          width: QR_SIZE,
          height: QR_SIZE,
        });
        drawLabel(sheet.itemLabel, { font: 'DejaVu', size: 16 }, qrY + QR_SIZE + 32);
      }
      doc.end();
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}
