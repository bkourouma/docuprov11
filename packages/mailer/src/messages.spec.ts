import {
  MAILER_MESSAGES,
  MAIL_INTL_TAGS,
  createMailTranslator,
  normalizeMailLocale,
  type MailLocale,
} from './index';

const vars = (s: string) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();

describe('dictionnaire du mailer', () => {
  it.each(Object.entries(MAILER_MESSAGES))('« %s » : en/es/ar non vides, mêmes variables', (key, entry) => {
    for (const loc of ['en', 'es', 'ar'] as const) {
      expect(entry[loc].trim()).not.toBe('');
      expect(vars(entry[loc])).toEqual(vars(key));
    }
  });

  it('contient les libellés du tableau de détails du courrier', () => {
    for (const k of [
      'Objet',
      'Référence',
      'Date du courrier',
      'Correspondant',
      'Destinataire',
      'N° d’origine',
      'Échéance',
      'Résumé',
    ]) {
      expect(MAILER_MESSAGES[k]).toBeDefined();
    }
  });
});

describe('normalizeMailLocale / MAIL_INTL_TAGS', () => {
  it('repli fr', () => {
    expect(normalizeMailLocale('ar')).toBe('ar');
    expect(normalizeMailLocale('de')).toBe('fr');
    expect(normalizeMailLocale(null)).toBe('fr');
    expect(normalizeMailLocale(undefined)).toBe('fr');
  });
  it('étiquettes alignées sur le web', () => {
    expect(MAIL_INTL_TAGS).toEqual({
      fr: 'fr-FR',
      en: 'en-GB',
      es: 'es-ES',
      ar: 'ar-EG-u-nu-latn',
    });
  });
});

describe('createMailTranslator', () => {
  const extra = { 'Texte local {x}': { en: 'Local {x}', es: 'Local {x}', ar: 'محلي {x}' } };

  it('fr : clé interpolée', () => {
    const t = createMailTranslator('fr');
    expect(t('Objet')).toBe('Objet');
    expect(t("À l'attention de {name}", { name: 'Awa' })).toBe("À l'attention de Awa");
  });

  it.each<[MailLocale, string]>([
    ['en', 'Subject'],
    ['es', 'Asunto'],
    ['ar', 'الموضوع'],
  ])('%s : traduit', (loc, expected) => {
    expect(createMailTranslator(loc)('Objet')).toBe(expected);
  });

  it('extra, interpolation et repli sur la clé', () => {
    const t = createMailTranslator('en', extra);
    expect(t('Texte local {x}', { x: 3 })).toBe('Local 3');
    expect(t('Inconnu {x}', { x: 1 })).toBe('Inconnu 1');
    expect(t('Inconnu {x}')).toBe('Inconnu {x}');
    expect(t('toString')).toBe('toString');
  });
});
