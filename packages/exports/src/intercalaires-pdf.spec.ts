import { deflateSync } from 'node:zlib';
import { PDFDocument } from 'pdf-lib';
import {
  composeIntercalairesPdfUnicode,
  hasRtlChars,
  needsUnicodeFont,
} from './intercalaires-pdf';

// PNG 1x1 valide (CRC calculés) : PDFKit, plus strict que pdf-lib, refuse un PNG approximatif.
function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1, 0);
ihdr.writeUInt32BE(1, 4);
ihdr[8] = 8; // profondeur
ihdr[9] = 0; // niveaux de gris
const PNG_1x1 = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(Buffer.from([0, 0]))),
  chunk('IEND', Buffer.alloc(0)),
]);

describe('composeIntercalairesPdfUnicode', () => {
  it('compose une page A4 par feuille, en arabe, avec DejaVu embarquée', async () => {
    const bytes = await composeIntercalairesPdfUnicode(
      [
        { categoryLabel: 'نوع الوثيقة', itemLabel: 'فاتورة رقم 12', qrPng: PNG_1x1 },
        { categoryLabel: 'نوع الوثيقة', itemLabel: 'عقد', qrPng: PNG_1x1 },
        { categoryLabel: 'الفواصل', itemLabel: '(فاصل فارغ)', qrPng: PNG_1x1 },
      ],
      { rtl: true },
    );
    expect(Buffer.from(bytes.subarray(0, 5)).toString()).toBe('%PDF-');
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(3);
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595);
    expect(Math.round(doc.getPage(0).getHeight())).toBe(842);
    expect(Buffer.from(bytes).toString('latin1')).toMatch(/DejaVu/);
  });

  it('compose aussi du latin accentué et des caractères hors Latin-1 sans RTL', async () => {
    const bytes = await composeIntercalairesPdfUnicode(
      [{ categoryLabel: 'Localisation', itemLabel: 'Étagère n°4 — œuvre ≥ 5', qrPng: PNG_1x1 }],
      { rtl: false },
    );
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(Buffer.from(bytes).toString('latin1')).toMatch(/DejaVu/);
  });

  it('détecte arabe/hébreu et caractères hors Latin-1', () => {
    expect(hasRtlChars('الفواصل')).toBe(true);
    expect(hasRtlChars('Facture')).toBe(false);
    expect(needsUnicodeFont('Étagère')).toBe(false);
    expect(needsUnicodeFont('عقد')).toBe(true);
    expect(needsUnicodeFont('a — b')).toBe(true);
  });
});
