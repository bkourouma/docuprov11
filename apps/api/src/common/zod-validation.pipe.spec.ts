import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { runWithLocale } from '../i18n';
import { isLocalized } from './localized-error';
import { ZodValidationPipe } from './zod-validation.pipe';

const schema = z.object({
  email: z.string({ required_error: 'L’adresse e-mail est obligatoire' }).email('L’adresse e-mail est invalide'),
  name: z.string().min(3),
  short: z.string().max(2),
  age: z.number().min(1),
  big: z.number().max(5),
  gt: z.number().gt(10),
  kind: z.enum(['a', 'b']),
  tags: z.array(z.string()).min(1),
  url: z.string().url(),
  label: z.string().regex(/^x$/),
  custom: z.string().min(1, 'Le nom est obligatoire'),
});

const BAD = {
  email: 'pas-un-email',
  name: 'ab',
  short: 'abcd',
  age: 0,
  big: 9,
  gt: 3,
  kind: 'z',
  tags: [],
  url: 'x',
  label: 'y',
  custom: '',
};

function messages(locale: 'fr' | 'en' | 'es' | 'ar', value: unknown, shape: z.ZodTypeAny = schema): string[] {
  return runWithLocale(locale, () => {
    try {
      new ZodValidationPipe(shape).transform(value);
    } catch (e) {
      return ((e as BadRequestException).getResponse() as { message: string[] }).message;
    }
    return [];
  });
}

describe('ZodValidationPipe', () => {
  it('valeur valide : renvoyée telle quelle', () => {
    const ok = { ...BAD, email: 'a@b.co', name: 'abc', short: 'a', age: 1, big: 5, gt: 11, kind: 'a', tags: ['t'], url: 'https://x.io', label: 'x', custom: 'n' };
    expect(runWithLocale('en', () => new ZodValidationPipe(schema).transform(ok))).toEqual(ok);
  });

  it('français : message par défaut de zod remplacé, message propre au champ gardé', () => {
    expect(messages('fr', BAD)).toEqual([
      'email: L’adresse e-mail est invalide',
      'name: Une valeur est trop courte (3 caractère(s) au minimum)',
      'short: Une valeur est trop longue (2 caractère(s) au maximum)',
      'age: Un nombre doit être supérieur ou égal à 1',
      'big: Un nombre doit être inférieur ou égal à 5',
      'gt: Un nombre doit être supérieur à 10',
      'kind: Une valeur ne fait pas partie des choix possibles',
      'tags: Une liste doit contenir au moins 1 élément(s)',
      'url: L’adresse web n’est pas valide',
      'label: Une valeur n’a pas le format attendu',
      'custom: Le nom est obligatoire',
    ]);
  });

  it('les mêmes phrases en anglais, espagnol et arabe', () => {
    const en = messages('en', BAD);
    expect(en).toContain('name: A value is too short (at least 3 character(s))');
    expect(en).toContain('age: A number must be greater than or equal to 1');
    expect(en).toContain('kind: A value is not one of the possible choices');
    expect(en).toContain('url: The web address is not valid');
    const es = messages('es', BAD);
    expect(es).toContain('name: Un valor es demasiado corto (3 carácter(es) como mínimo)');
    expect(es).toContain('big: Un número debe ser menor o igual que 5');
    expect(es).toContain('tags: Una lista debe contener al menos 1 elemento(s)');
    const ar = messages('ar', BAD);
    expect(ar).toContain('short: إحدى القيم طويلة جدًا (2 حرف على الأكثر)');
    expect(ar).toContain('label: إحدى القيم ليست بالصيغة المتوقعة');
  });

  it('valeur manquante, type, et codes rares : toujours une phrase du dictionnaire', () => {
    expect(messages('fr', {})).toContain('name: Une valeur obligatoire est manquante');
    expect(messages('es', {})).toContain('name: Falta un valor obligatorio');
    expect(messages('en', { ...BAD, name: 5 })).toContain('name: A value does not have the expected format');
    expect(messages('ar', { ...BAD, email: undefined })).toContain('email: L’adresse e-mail est obligatoire');
    const rare = z
      .object({
        when: z.coerce.date(),
        whole: z.number().int(),
        code: z.string().length(3),
        step: z.number().multipleOf(5),
        one: z.union([z.string(), z.number()]),
        lit: z.literal('x'),
      })
      .strict();
    const bad = { when: 'zz', whole: 1.5, code: 'a', step: 3, one: true, lit: 'y', extra: 1 };
    for (const locale of ['fr', 'en', 'es', 'ar'] as const) {
      const out = messages(locale, bad, rare);
      expect(out).toHaveLength(7);
      expect(out.join(' ')).not.toMatch(/Invalid (literal|date)|String must|Number must|Unrecognized|Expected [a-z]/);
      expect(out.join(' ')).not.toContain('extra');
    }
    expect(messages('fr', bad, rare)).toContain('whole: Un nombre entier est attendu');
  });

  it('la réponse n’est marquée traduite que si tous ses messages le sont', () => {
    const marked = (locale: 'fr' | 'en', value: unknown) =>
      runWithLocale(locale, () => {
        try {
          new ZodValidationPipe(schema).transform(value);
        } catch (e) {
          return isLocalized(e);
        }
        return false;
      });
    const OK = { email: 'a@b.co', name: 'abc', short: 'a', age: 1, big: 5, gt: 11, kind: 'a', tags: ['t'], url: 'https://x.io', label: 'x', custom: 'n' };
    expect(marked('en', { ...OK, name: 'a' })).toBe(true);
    // Message propre au champ sans traduction : la réponse reste partiellement en français.
    expect(marked('en', { ...OK, name: 'a', custom: '' })).toBe(false);
    expect(marked('fr', { ...OK, name: 'a' })).toBe(false);
  });

  it('message personnalisé : t(message), repli sur le texte d’origine si pas de traduction', () => {
    expect(messages('en', BAD)).toContain('custom: Le nom est obligatoire');
    expect(messages('en', BAD)).toContain('email: L’adresse e-mail est invalide');
  });

  it('message personnalisé qui est une clé connue : traduit', () => {
    const s = z.object({ a: z.string().min(1, 'Internal server error') });
    const run = (l: 'es') =>
      runWithLocale(l, () => {
        try {
          new ZodValidationPipe(s).transform({ a: '' });
        } catch (e) {
          return ((e as BadRequestException).getResponse() as { message: string[] }).message;
        }
        return [];
      });
    expect(run('es')).toEqual(['a: Error interno del servidor']);
  });
});
