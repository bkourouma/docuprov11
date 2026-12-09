// Texte arabe (droite-à-gauche) dans un PDF PDFKit + DejaVu.
//
// Ce que PDFKit/fontkit font bien : former les lettres arabes (formes liées) et ordonner les mots
// d'UN passage arabe de droite à gauche. Ce qu'ils font mal, constaté sur DejaVu :
//   - sans option `features`, PDFKit découpe le texte aux espaces et pose chaque morceau à part :
//     des ESPACES ENTRE MOTS disparaissent (en gras comme en régulier) ;
//   - AVEC `features`, le passage est composé d'un bloc, espaces présentes, mais fontkit renverse
//     alors toute la ligne : le latin et les chiffres sortent en miroir (« 6202/70/61 »).
// Parade : on découpe nous-mêmes la ligne en passages arabes (composés avec `features`, d'un bloc)
// et passages latins/chiffres (composés normalement, donc à l'endroit), puis on les pose un à un de
// droite à gauche dans l'ordre logique. C'est une version simplifiée de l'algorithme bidirectionnel
// d'Unicode, au niveau du passage : suffisante pour des libellés, des noms et des dates ; un nom
// latin au milieu d'une phrase arabe est correctement placé, mais l'imbrication de plusieurs
// niveaux (citation latine contenant de l'arabe) n'est pas gérée.

import { createRequire } from 'node:module';
import type PDFDocument from 'pdfkit';

const require_ = createRequire(__filename);

/** Chemin de la police embarquée, résolu depuis le paquet (pas de binaire versionné). */
export function dejaVuPath(weight: 'regular' | 'bold'): string {
  const pkg = require_.resolve('dejavu-fonts-ttf/package.json');
  const dir = pkg.slice(0, pkg.lastIndexOf('package.json'));
  return `${dir}ttf/DejaVuSans${weight === 'bold' ? '-Bold' : ''}.ttf`;
}

/** Enregistre `DejaVu` et `DejaVu-Bold` dans le document. */
export function registerDejaVu(pdf: InstanceType<typeof PDFDocument>): void {
  pdf.registerFont('DejaVu', dejaVuPath('regular'));
  pdf.registerFont('DejaVu-Bold', dejaVuPath('bold'));
}

type CharClass = 'R' | 'L' | 'N' | 'X'; // arabe/hébreu · autre lettre · chiffre · neutre

const RTL_RE = /[\u200f\u0590-\u05ff\u0600-\u065f\u066a-\u06ef\u06fa-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const DIGIT_RE = /[0-9\u0660-\u0669\u06f0-\u06f9]/;
const MARK_RE = /\p{M}/u;
const LETTER_RE = /\p{L}/u;

function classify(ch: string, prev: CharClass | undefined): CharClass {
  if (RTL_RE.test(ch)) return 'R';
  if (DIGIT_RE.test(ch)) return 'N';
  if (MARK_RE.test(ch)) return prev && prev !== 'X' ? prev : 'R';
  if (LETTER_RE.test(ch)) return 'L';
  return 'X';
}

export interface RtlRun {
  text: string;
  /** `true` : passage arabe (composé d'un bloc, lu de droite à gauche) ; `false` : latin/chiffres. */
  rtl: boolean;
}

/**
 * Découpe une ligne logique en passages de même direction. Un neutre (espace, ponctuation) entre
 * deux éléments « gauche-à-droite » (lettre latine ou chiffre) reste dans le passage latin
 * (« Jean Agent », « 16/07/2026 ») ; partout ailleurs il suit la direction du paragraphe (droite à
 * gauche) — d'où « الموضوع: » avec ses deux-points collés au mot arabe.
 */
export function splitRuns(line: string): RtlRun[] {
  const chars = [...line];
  const classes: CharClass[] = [];
  chars.forEach((ch, i) => classes.push(classify(ch, classes[i - 1])));

  const isLtr = (c: CharClass | undefined) => c === 'L' || c === 'N';
  const dirs: boolean[] = new Array<boolean>(chars.length).fill(true); // true = rtl
  for (let i = 0; i < chars.length; i++) {
    const c = classes[i]!;
    if (c === 'R') dirs[i] = true;
    else if (c === 'L' || c === 'N') dirs[i] = false;
  }
  for (let i = 0; i < chars.length; ) {
    if (classes[i] !== 'X') {
      i++;
      continue;
    }
    let j = i;
    while (j < chars.length && classes[j] === 'X') j++;
    const ltr = isLtr(classes[i - 1]) && isLtr(classes[j]);
    for (let k = i; k < j; k++) dirs[k] = !ltr;
    i = j;
  }

  const runs: RtlRun[] = [];
  chars.forEach((ch, i) => {
    const last = runs[runs.length - 1];
    if (last && last.rtl === dirs[i]) last.text += ch;
    else runs.push({ text: ch, rtl: dirs[i]! });
  });
  return runs;
}

const MIRROR: Record<string, string> = {
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
  '<': '>',
  '>': '<',
  '«': '»',
  '»': '«',
};

/**
 * Marque « droite-à-gauche » (U+200F) : sert à l'appelant à borner un séparateur (colonnes d'un
 * tableau) pour qu'il ne se fonde pas dans un passage latin voisin. Invisible, jamais dessinée.
 */
export const RLM = '\u200f';
const stripMarks = (s: string) => s.replace(/[\u200e\u200f]/g, '');

/** fontkit n'applique pas le miroir des parenthèses dans un passage inversé : on l'applique. */
const mirror = (s: string) => stripMarks(s).replace(/[()[\]{}<>«»]/g, (c) => MIRROR[c] ?? c);

type Pdf = InstanceType<typeof PDFDocument>;

export interface RtlStyle {
  font: string;
  size: number;
}

/** Largeur d'une ligne logique une fois composée. La police et la taille doivent être déjà posées. */
function lineWidth(pdf: Pdf, line: string): number {
  let w = 0;
  for (const run of splitRuns(line)) {
    w += run.rtl
      ? pdf.widthOfString(mirror(run.text), { features: ['liga'] })
      : pdf.widthOfString(stripMarks(run.text));
  }
  return w;
}

/** Retour à la ligne glouton sur les espaces, à la largeur `width`. Les `\n` sont respectés. */
export function wrapRtl(pdf: Pdf, text: string, width: number, style: RtlStyle): string[] {
  pdf.font(style.font).fontSize(style.size);
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    if (paragraph.trim() === '') {
      out.push('');
      continue;
    }
    let current = '';
    for (const word of paragraph.split(/ +/).filter((w) => w !== '')) {
      const candidate = current ? `${current} ${word}` : word;
      if (current && lineWidth(pdf, candidate) > width) {
        out.push(current);
        current = word;
      } else {
        current = candidate;
      }
      // Mot plus large que la ligne : on le coupe par morceaux plutôt que de déborder de la page.
      while (lineWidth(pdf, current) > width && [...current].length > 1) {
        const chars = [...current];
        let n = chars.length - 1;
        while (n > 1 && lineWidth(pdf, chars.slice(0, n).join('')) > width) n--;
        out.push(chars.slice(0, n).join(''));
        current = chars.slice(n).join('');
      }
    }
    out.push(current);
  }
  return out;
}

/**
 * Pose UNE ligne logique, alignée à droite (`right`) ou centrée, dans la boîte `[x, x + width]`.
 * Les passages sont posés de droite à gauche, dans l'ordre logique.
 */
export function drawRtlLine(
  pdf: Pdf,
  line: string,
  x: number,
  y: number,
  width: number,
  style: RtlStyle,
  align: 'right' | 'center' = 'right',
): void {
  pdf.font(style.font).fontSize(style.size);
  const runs = splitRuns(line);
  const widths = runs.map((r) =>
    r.rtl ? pdf.widthOfString(mirror(r.text), { features: ['liga'] }) : pdf.widthOfString(r.text),
  );
  const total = widths.reduce((a, b) => a + b, 0);
  let cursor = align === 'center' ? x + (width + total) / 2 : x + width;
  runs.forEach((run, i) => {
    cursor -= widths[i]!;
    if (run.text.trim() === '') return;
    if (run.rtl) {
      pdf.text(mirror(run.text), cursor, y, { lineBreak: false, features: ['liga'] });
    } else {
      pdf.text(stripMarks(run.text), cursor, y, { lineBreak: false });
    }
  });
}

/** Hauteur d'une ligne de texte dans le style donné. */
export function rtlLineHeight(pdf: Pdf, style: RtlStyle): number {
  pdf.font(style.font).fontSize(style.size);
  return pdf.currentLineHeight(true);
}
