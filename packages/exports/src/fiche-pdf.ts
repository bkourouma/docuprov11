// Rendu PDF de la Fiche d'Imputation (§09).
//
// ÉCART ASSUMÉ vs source : le source produit son PDF en CONVERTISSANT le .docx rempli
// (Syncfusion DocIORenderer). La stack V6 est « 100 % libs OSS » et n'embarque aucun convertisseur
// DOCX→PDF : on re-rend donc la fiche avec PDFKit à partir des MÊMES substitutions. Même contenu,
// même ordre de sections, mise en page approchante — arbitrage validé.
//
// Police : DejaVuSans. Les polices standard de PDFKit sont limitées à WinAnsi, qui ne contient PAS
// « ☐ » (U+2610) — or les replis du §09 en sont truffés (« ☐ Rôle »). Vérifié : ni Liberation, ni
// Noto latin, ni même Arial/Segoe UI ne portent ce glyphe (Windows le rend par repli de police, ce
// que PDFKit ne sait pas faire). DejaVu le porte, et sa licence Bitstream Vera autorise la
// redistribution.

import PDFDocument from 'pdfkit';
import { createExportTranslator, normalizeExportLocale, type ExportLocale } from './messages';
import { RLM, drawRtlLine, registerDejaVu, rtlLineHeight, wrapRtl } from './pdf-rtl';

/** Une ligne « libellé : valeur » de la fiche. */
export interface FicheField {
  label: string;
  value: string;
}
export interface FicheSection {
  title: string;
  fields?: FicheField[];
  /** Bloc de texte brut (historique tabulé, ou mentions du formulaire vierge). */
  block?: string;
}
export interface FichePdfDoc {
  title: string;
  sections: FicheSection[];
  /** Langue du document (`ar` : mise en page droite-à-gauche). Absente = français. */
  locale?: ExportLocale;
}

/**
 * Construit la structure du PDF depuis les substitutions du gabarit : les deux rendus (DOCX et PDF)
 * partent ainsi des mêmes valeurs, et ne peuvent pas diverger sur le fond.
 */
export function fichePdfDoc(
  template: string,
  r: Record<string, string>,
  locale: ExportLocale = 'fr',
): FichePdfDoc {
  const t = createExportTranslator(normalizeExportLocale(locale));
  // `template` est un NOM DE FICHIER de gabarit, pas un texte à traduire.
  const isAlternate = template.includes('Copie');
  const sections: FicheSection[] = [
    {
      title: t('I. INFORMATIONS GÉNÉRALES'),
      fields: [
        { label: t('Date d’arrivée du courrier'), value: r['%date_arrivee%'] ?? '' },
        { label: t('Date du courrier'), value: r['%date_courrier%'] ?? '' },
        { label: t('Numéro d’enregistrement'), value: r['%numero_enregistrement%'] ?? '' },
        { label: t('N° d’origine'), value: r['%numero_origine%'] ?? '' },
        { label: t('Provenance'), value: r['%correspondant%'] ?? '' },
        { label: t('Destinataire'), value: r['%destinataire%'] ?? '' },
        { label: t('Objet du courrier'), value: r['%objet%'] ?? '' },
        { label: t('Pièces jointes'), value: r['%description%'] ?? '' },
      ],
    },
  ];

  // Le gabarit alternatif est un formulaire vierge : mêmes intitulés, sans valeur (§09, règle 2).
  sections.push(
    isAlternate
      ? { title: t('II. IMPUTATION DU COURRIER'), block: `${t('DESTINATAIRES')}\n\n${t('INSTRUCTIONS')}` }
      : {
          title: t('II. IMPUTATION DU COURRIER'),
          fields: [
            { label: t('Imputations principales'), value: r['%imputations%'] ?? '' },
            { label: t('Instruction'), value: r['%instructions%'] ?? '' },
            { label: t('Date butoire'), value: r['%datebutoire%'] ?? '' },
            { label: t('Copie à'), value: r['%copies%'] ?? '' },
          ],
        },
  );

  sections.push({
    title: t('III. TRAITEMENT DU COURRIER'),
    fields: [
      { label: t('Agent du Service courrier'), value: r['%name_stamp%'] ?? '' },
      { label: t('Date'), value: r['%date_now%'] ?? '' },
    ],
  });

  // Le formulaire vierge n'a pas de section historique.
  if (!isAlternate) {
    sections.push({
      title: t('IV. HISTORIQUE DE TRAITEMENT DU COURRIER'),
      block: r['%grid_historique%'] ?? '',
    });
  }

  return { title: t('FICHE DE TRAITEMENT DU COURRIER'), sections, locale };
}

/**
 * Habillage « Plus Admin » (relook 002) — valeurs recopiées des tokens du front, que ce paquet Node
 * ne peut pas importer et que PDFKit ne saurait de toute façon pas résoudre (il veut un hex).
 *
 * `rule` : le token de bordure de carte est `#e4e9f0` (1,22:1), pensé pour un écran. Sur une fiche
 * IMPRIMÉE puis archivée — et souvent photocopiée — ce gris s'efface complètement : les filets de
 * section deviendraient invisibles alors qu'ils portent la structure du formulaire. On retient donc
 * `#8d95a5`, le token `borderControl` (3,01:1 sur blanc, seuil WCAG 1.4.11 des éléments non
 * textuels), qui reste discret à l'écran et survit à l'impression. Écart assumé et documenté.
 */
const BRAND = {
  primary: '#0033c4', // titre de la fiche
  text: '#030303', // corps
  rule: '#8d95a5', // filets de section (cf. ci-dessus)
} as const;

type Pdf = InstanceType<typeof PDFDocument>;

/**
 * Mise en page droite-à-gauche (arabe) : titres et blocs alignés à droite, chaque champ en deux
 * colonnes (libellé à droite, valeur à sa gauche). Le texte est posé ligne à ligne par `pdf-rtl`
 * (voir ce module pour la parade sur les espaces et le latin), la pagination est donc gérée ici.
 */
function renderRtl(pdf: Pdf, doc: FichePdfDoc): void {
  const left = pdf.page.margins.left;
  const width = pdf.page.width - pdf.page.margins.left - pdf.page.margins.right;
  const bottom = () => pdf.page.height - pdf.page.margins.bottom;
  let y = pdf.page.margins.top;
  const ensure = (h: number) => {
    if (y + h > bottom()) {
      pdf.addPage();
      y = pdf.page.margins.top;
    }
  };

  const bold = (size: number) => ({ font: 'DejaVu-Bold', size });
  const regular = (size: number) => ({ font: 'DejaVu', size });

  const titleStyle = bold(14);
  pdf.fillColor(BRAND.primary);
  for (const line of wrapRtl(pdf, doc.title, width, titleStyle)) {
    const lh = rtlLineHeight(pdf, titleStyle);
    ensure(lh);
    drawRtlLine(pdf, line, left, y, width, titleStyle, 'center');
    y += lh;
  }
  y += rtlLineHeight(pdf, titleStyle);
  pdf.fillColor(BRAND.text);

  for (const section of doc.sections) {
    const sectionStyle = bold(11);
    const lhS = rtlLineHeight(pdf, sectionStyle);
    ensure(lhS * 3);
    for (const line of wrapRtl(pdf, section.title, width, sectionStyle)) {
      drawRtlLine(pdf, line, left, y, width, sectionStyle);
      y += lhS;
    }
    pdf
      .moveTo(left, y + 2)
      .lineTo(left + width, y + 2)
      .lineWidth(0.5)
      .strokeColor(BRAND.rule)
      .stroke();
    y += lhS * 0.6;

    const small = regular(9);
    const labelStyle = bold(9);
    const lh = rtlLineHeight(pdf, small);
    const labelWidth = width * 0.38;
    const gap = 10;
    const valueWidth = width - labelWidth - gap;
    for (const f of section.fields ?? []) {
      const labelLines = wrapRtl(pdf, `${f.label}:`, labelWidth, labelStyle);
      const valueLines = wrapRtl(pdf, f.value || '—', valueWidth, small);
      const rows = Math.max(labelLines.length, valueLines.length);
      // Une valeur longue qui franchit le bas de page continue sur la page suivante, ligne à ligne.
      ensure(lh * Math.min(rows, 2));
      for (let i = 0; i < rows; i++) {
        ensure(lh);
        const labelLine = labelLines[i];
        if (labelLine !== undefined) {
          drawRtlLine(pdf, labelLine, left + width - labelWidth, y, labelWidth, labelStyle);
        }
        const valueLine = valueLines[i];
        if (valueLine !== undefined) drawRtlLine(pdf, valueLine, left, y, valueWidth, small);
        y += lh;
      }
      y += lh * 0.25;
    }

    if (section.block !== undefined) {
      const blockStyle = regular(8);
      const lhB = rtlLineHeight(pdf, blockStyle);
      // Historique tabulé : les tabulations deviennent des séparateurs visibles (colonnes mixtes).
      const text = (section.block || '—').replace(/\t+/g, `  ${RLM}|${RLM}  `);
      for (const line of wrapRtl(pdf, text, width, blockStyle)) {
        ensure(lhB);
        drawRtlLine(pdf, line, left, y, width, blockStyle);
        y += lhB;
      }
    }
    y += lhS * 0.8;
  }
}

/** Rend la fiche en PDF. `locale` (sinon `doc.locale`, sinon français) : `ar` = droite-à-gauche. */
export function renderFichePdf(doc: FichePdfDoc, locale?: ExportLocale): Promise<Buffer> {
  const lang = normalizeExportLocale(locale ?? doc.locale);
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    pdf.on('data', (c: Buffer) => chunks.push(c));
    pdf.on('end', () => resolve(Buffer.concat(chunks)));
    pdf.on('error', reject);

    registerDejaVu(pdf);

    if (lang === 'ar') {
      try {
        renderRtl(pdf, doc);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
      pdf.end();
      return;
    }

    // Français : « libellé : valeur » (espace avant les deux-points) ; autres langues : « libellé: ».
    const colon = lang === 'fr' ? ' : ' : ': ';

    pdf
      .font('DejaVu-Bold')
      .fontSize(14)
      .fillColor(BRAND.primary)
      .text(doc.title, { align: 'center' });
    pdf.moveDown(1);

    // Le reste du document reste en noir de corps : la couleur de marque se limite au titre
    // (document imprimé et archivé — pas d'aplat ni de série de couleurs).
    pdf.fillColor(BRAND.text);

    for (const section of doc.sections) {
      pdf.font('DejaVu-Bold').fontSize(11).text(section.title);
      pdf
        .moveTo(pdf.x, pdf.y + 2)
        .lineTo(pdf.page.width - pdf.page.margins.right, pdf.y + 2)
        .lineWidth(0.5)
        .strokeColor(BRAND.rule)
        .stroke();
      pdf.moveDown(0.6);

      for (const f of section.fields ?? []) {
        pdf.font('DejaVu-Bold').fontSize(9).text(`${f.label}${colon}`, { continued: true });
        // Une valeur multi-ligne (imputations, copies…) doit rester lisible : PDFKit gère le \n.
        pdf.font('DejaVu').text(f.value || '—');
        pdf.moveDown(0.25);
      }

      if (section.block !== undefined) {
        pdf
          .font('DejaVu')
          .fontSize(8)
          .text(section.block || '—');
      }
      pdf.moveDown(0.8);
    }

    pdf.end();
  });
}
