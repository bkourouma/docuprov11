import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  MAILER_MESSAGES,
  renderNotificationEmail,
  renderNotificationText,
  type BrandConfig,
  type EmailContent,
  type MailLocale,
} from './index';

interface Snapshot {
  content: EmailContent;
  brand: BrandConfig;
  html: string;
}

/** Rendu français pris AVANT l'ajout des langues (voir `__fixtures__`). */
const SNAPSHOTS = JSON.parse(
  readFileSync(join(__dirname, '__fixtures__', 'fr-snapshots.json'), 'utf8'),
) as Record<string, Snapshot>;

const details = [
  { label: 'Objet', value: 'Demande de subvention' },
  { label: 'Référence', value: 'REF-2026/001', strong: true },
];
const content: EmailContent = {
  title: 'Enregistrement',
  body: 'Corps du message',
  recipientName: 'Awa Diallo',
  details,
  actionUrl: 'https://app.example.org/courriers/suivi/12',
  footerNote: 'Enregistré par Moussa',
};
const brand: BrandConfig = { orgName: 'Org Test', productName: 'DocuPro', contactEmail: 'a@b.org' };

describe('rendu français', () => {
  it.each(Object.keys(SNAPSHOTS))('%s : identique à l’instantané, hors attribut dir', (name) => {
    const snap = SNAPSHOTS[name]!;
    const html = renderNotificationEmail(snap.content, snap.brand);
    expect(html).toContain('<html lang="fr" dir="ltr" xmlns:v=');
    expect(html.replace(' dir="ltr"', '')).toBe(snap.html);
  });

  it('locale explicite fr = locale absente', () => {
    expect(renderNotificationEmail({ ...content, locale: 'fr' }, brand)).toBe(
      renderNotificationEmail(content, brand),
    );
  });

  it('langue inconnue : repli fr', () => {
    const html = renderNotificationEmail({ ...content, locale: 'de' as MailLocale }, brand);
    expect(html).toContain('lang="fr" dir="ltr"');
  });
});

describe('rendu par langue', () => {
  const expected: Record<MailLocale, { lang: string; dir: string; texts: string[] }> = {
    fr: {
      lang: 'fr',
      dir: 'ltr',
      texts: [
        "À l'attention de <strong>Awa Diallo</strong>,",
        'Détails du courrier',
        'Consulter le courrier',
        'Notification automatique DocuPro — merci de ne pas répondre à ce message.',
      ],
    },
    en: {
      lang: 'en',
      dir: 'ltr',
      texts: [
        'For the attention of <strong>Awa Diallo</strong>,',
        'Mail details',
        'View the mail',
        'DocuPro automatic notification — please do not reply to this message.',
      ],
    },
    es: {
      lang: 'es',
      dir: 'ltr',
      texts: [
        'A la atención de <strong>Awa Diallo</strong>,',
        'Detalles de la correspondencia',
        'Consultar la correspondencia',
        'Notificación automática de DocuPro: por favor, no responda a este mensaje.',
      ],
    },
    ar: {
      lang: 'ar',
      dir: 'rtl',
      texts: [
        'إلى عناية <strong>Awa Diallo</strong>,',
        'تفاصيل المراسلة',
        'عرض المراسلة',
        'إشعار تلقائي من DocuPro — يُرجى عدم الرد على هذه الرسالة.',
      ],
    },
  };

  it.each(['fr', 'en', 'es', 'ar'] as const)('%s : textes fixes, lang et dir', (loc) => {
    const html = renderNotificationEmail({ ...content, locale: loc }, brand);
    const e = expected[loc];
    expect(html).toContain(`<html lang="${e.lang}" dir="${e.dir}" xmlns:v=`);
    for (const text of e.texts) expect(html).toContain(text);
    // Le contenu fourni par l'appelant n'est jamais traduit.
    for (const v of ['Enregistrement', 'Corps du message', 'Org Test', 'REF-2026/001', 'Enregistré par Moussa']) {
      expect(html).toContain(v);
    }
    expect(html).toContain('href="https://app.example.org/courriers/suivi/12"');
  });

  it('libellé du tableau de détails traduit via le dictionnaire (libellés fournis déjà traduits)', () => {
    const html = renderNotificationEmail(
      { ...content, locale: 'en', details: [{ label: MAILER_MESSAGES['Objet']!.en, value: 'X' }] },
      brand,
    );
    expect(html).toContain('>Subject</td>');
  });

  it('libellé de bouton fourni par l’appelant : inchangé', () => {
    const html = renderNotificationEmail({ ...content, locale: 'ar', actionLabel: 'Ouvrir' }, brand);
    expect(html).toContain('>Ouvrir</a>');
    expect(html).not.toContain('عرض المراسلة');
  });

  it('sans produit : pied de page générique traduit', () => {
    const en = renderNotificationEmail({ ...content, locale: 'en' }, {});
    expect(en).toContain('Automatic notification — please do not reply to this message.');
  });

  it('le nom du destinataire et le produit restent échappés', () => {
    const html = renderNotificationEmail(
      { ...content, locale: 'en', recipientName: '<b>x</b>' },
      { productName: '<i>P</i>' },
    );
    expect(html).toContain('<strong>&lt;b&gt;x&lt;/b&gt;</strong>');
    expect(html).toContain('&lt;i&gt;P&lt;/i&gt; automatic notification');
  });
});

describe('arabe : mise en page RTL', () => {
  const ar = renderNotificationEmail({ ...content, locale: 'ar' }, brand);

  it('bordure d’accent à droite, texte aligné à droite', () => {
    expect(ar).toContain('border-right:3px solid');
    expect(ar).not.toContain('border-left:3px solid');
    expect(ar).toContain('text-align:right;');
  });

  it('pas de crénage ni de capitales sur le texte arabe (casse la liaison des lettres)', () => {
    const labelCell = ar.match(/<td style="padding:11px 16px;[^"]*white-space:nowrap[^"]*"/)![0];
    expect(labelCell).not.toContain('letter-spacing');
    expect(labelCell).not.toContain('text-transform');
  });

  it('pile de polices avec repli compatible arabe', () => {
    expect(ar).toContain('Tahoma');
    expect(renderNotificationEmail(content, brand)).not.toContain('Tahoma');
  });

  it('ltr : bordure à gauche, pas d’alignement forcé', () => {
    const en = renderNotificationEmail({ ...content, locale: 'en' }, brand);
    expect(en).toContain('border-left:3px solid');
    expect(en).not.toContain('text-align:right');
  });
});

describe('version texte brut', () => {
  const input: EmailContent = { ...content, details };

  it('fr : identique à l’ancien rendu', () => {
    expect(renderNotificationText(input, 'https://x.org/a')).toBe(
      [
        'Enregistrement',
        '',
        'Corps du message',
        '',
        'Détails du courrier :',
        '  Objet : Demande de subvention',
        '  Référence : REF-2026/001',
        '',
        'Consulter le courrier : https://x.org/a',
        '',
        'Enregistré par Moussa',
      ].join('\n'),
    );
  });

  it('en / es / ar : titre des détails et bouton traduits, valeurs inchangées', () => {
    const en = renderNotificationText({ ...input, locale: 'en' }, 'https://x.org/a');
    expect(en).toContain('Mail details :');
    expect(en).toContain('View the mail : https://x.org/a');
    expect(renderNotificationText({ ...input, locale: 'es' }, 'u')).toContain('Detalles de la correspondencia :');
    const ar = renderNotificationText({ ...input, locale: 'ar' }, 'u');
    expect(ar).toContain('تفاصيل المراسلة :');
    expect(ar).toContain('REF-2026/001');
  });

  it('sans lien ni détails : seulement titre et corps', () => {
    expect(renderNotificationText({ title: 'T', body: 'B', locale: 'ar' }, null)).toBe('T\n\nB');
  });
});
