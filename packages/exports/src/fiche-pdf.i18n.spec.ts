import { fichePdfDoc, renderFichePdf } from './fiche-pdf';
import { createExportTranslator, type ExportLocale } from './messages';

const replacements: Record<string, string> = {
  '%date_arrivee%': '16/07/2026',
  '%date_courrier%': '10/07/2026',
  '%numero_enregistrement%': '00042',
  '%numero_origine%': 'REF-88',
  '%correspondant%': 'Ministère des Finances',
  '%destinataire%': 'Admin Système',
  '%objet%': 'Demande de subvention 2026',
  '%description%': 'courrier-scanne',
  '%imputations%': 'Jean Agent',
  '%instructions%': 'Pour Suivi',
  '%datebutoire%': '18/07/2026',
  '%copies%': '- Paul Copie',
  '%name_stamp%': 'Agent BO',
  '%date_now%': '16/07/2026',
  '%grid_historique%': 'Date/Heure\t\tUtilisateur\t\tAction\t\tDétails',
};

const LOCALES: ExportLocale[] = ['fr', 'en', 'es', 'ar'];

describe('fichePdfDoc — libellés dans la langue demandée', () => {
  it('français par défaut : structure et textes inchangés', () => {
    const doc = fichePdfDoc('FICHE_IMPUTATION.docx', replacements);
    expect(doc.title).toBe('FICHE DE TRAITEMENT DU COURRIER');
    expect(doc.sections.map((s) => s.title)).toEqual([
      'I. INFORMATIONS GÉNÉRALES',
      'II. IMPUTATION DU COURRIER',
      'III. TRAITEMENT DU COURRIER',
      'IV. HISTORIQUE DE TRAITEMENT DU COURRIER',
    ]);
    expect(doc.sections[0]?.fields?.map((f) => f.label)).toEqual([
      'Date d’arrivée du courrier',
      'Date du courrier',
      'Numéro d’enregistrement',
      'N° d’origine',
      'Provenance',
      'Destinataire',
      'Objet du courrier',
      'Pièces jointes',
    ]);
    expect(doc.sections[1]?.fields?.map((f) => f.label)).toEqual([
      'Imputations principales',
      'Instruction',
      'Date butoire',
      'Copie à',
    ]);
    expect(fichePdfDoc('FICHE_IMPUTATION - Copie.docx', {}).sections[1]?.block).toBe(
      'DESTINATAIRES\n\nINSTRUCTIONS',
    );
  });

  it.each(['en', 'es', 'ar'] as const)('%s : titres, libellés et blocs traduits', (loc) => {
    const t = createExportTranslator(loc);
    const doc = fichePdfDoc('FICHE_IMPUTATION.docx', replacements, loc);
    expect(doc.locale).toBe(loc);
    expect(doc.title).toBe(t('FICHE DE TRAITEMENT DU COURRIER'));
    expect(doc.sections.map((s) => s.title)).toEqual([
      t('I. INFORMATIONS GÉNÉRALES'),
      t('II. IMPUTATION DU COURRIER'),
      t('III. TRAITEMENT DU COURRIER'),
      t('IV. HISTORIQUE DE TRAITEMENT DU COURRIER'),
    ]);
    const labels = doc.sections.flatMap((s) => (s.fields ?? []).map((f) => f.label));
    expect(labels).toContain(t('Objet du courrier'));
    expect(labels).toContain(t('Agent du Service courrier'));
    expect(labels).not.toContain('Objet du courrier');
    // Les valeurs ne sont jamais traduites.
    const infos = doc.sections[0]?.fields ?? [];
    expect(infos.find((f) => f.label === t('Objet du courrier'))?.value).toBe(
      'Demande de subvention 2026',
    );

    const alt = fichePdfDoc('FICHE_IMPUTATION - Copie.docx', replacements, loc);
    expect(alt.sections[1]?.block).toBe(`${t('DESTINATAIRES')}\n\n${t('INSTRUCTIONS')}`);
    expect(alt.sections).toHaveLength(3);
  });

  it('le gabarit alternatif est reconnu à son NOM DE FICHIER, quelle que soit la langue', () => {
    for (const loc of LOCALES) {
      expect(fichePdfDoc('FICHE_IMPUTATION - Copie.docx', replacements, loc).sections).toHaveLength(3);
      expect(fichePdfDoc('FICHE_IMPUTATION.docx', replacements, loc).sections).toHaveLength(4);
    }
  });
});

describe('renderFichePdf — quatre langues', () => {
  it.each(LOCALES)('%s : produit un PDF valide avec la police DejaVu embarquée', async (loc) => {
    const buf = await renderFichePdf(fichePdfDoc('FICHE_IMPUTATION.docx', replacements, loc), loc);
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.toString('latin1')).toMatch(/DejaVuSans/);
  });

  it('la langue peut venir du document (`doc.locale`)', async () => {
    const buf = await renderFichePdf(fichePdfDoc('FICHE_IMPUTATION.docx', replacements, 'ar'));
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('ar : formulaire vierge, valeurs vides et valeurs mixtes arabe/latin sans échec', async () => {
    for (const [template, r] of [
      ['FICHE_IMPUTATION - Copie.docx', replacements],
      ['FICHE_IMPUTATION.docx', {}],
      [
        'FICHE_IMPUTATION.docx',
        { ...replacements, '%objet%': 'طلب منحة 2026 (نسخة) Ministère des Finances', '%imputations%': '☐ مدير\n☐ Directeur' },
      ],
    ] as const) {
      const buf = await renderFichePdf(fichePdfDoc(template, { ...r }, 'ar'), 'ar');
      expect(buf.subarray(0, 5).toString()).toBe('%PDF-');
    }
  });

  it('ar : un historique long passe à la page suivante (pagination faite à la main)', async () => {
    const history = Array.from(
      { length: 120 },
      (_, i) => `16/07/2026 08:${String(i % 60).padStart(2, '0')}\t\tAgent BO\t\tالإجراء\t\tتفاصيل ${i}`,
    ).join('\n');
    const doc = fichePdfDoc('FICHE_IMPUTATION.docx', { ...replacements, '%grid_historique%': history }, 'ar');
    const buf = await renderFichePdf(doc, 'ar');
    const pages = (buf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length;
    expect(pages).toBeGreaterThan(1);
  });
});
