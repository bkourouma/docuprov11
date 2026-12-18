import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { runWithLocale } from '../i18n';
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

function messages(locale: 'fr' | 'en' | 'es' | 'ar', value: unknown): string[] {
  return runWithLocale(locale, () => {
    try {
      new ZodValidationPipe(schema).transform(value);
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

  it('français : messages inchangés (défauts zod en anglais, personnalisés en français)', () => {
    expect(messages('fr', BAD)).toEqual([
      'email: L’adresse e-mail est invalide',
      'name: String must contain at least 3 character(s)',
      'short: String must contain at most 2 character(s)',
      'age: Number must be greater than or equal to 1',
      'big: Number must be less than or equal to 5',
      'gt: Number must be greater than 10',
      "kind: Invalid enum value. Expected 'a' | 'b', received 'z'",
      'tags: Array must contain at least 1 element(s)',
      'url: Invalid url',
      'label: Invalid',
      'custom: Le nom est obligatoire',
    ]);
  });

  it('défauts zod traduits par code, avec leurs paramètres (en, es, ar)', () => {
    const en = messages('en', BAD);
    expect(en).toContain('name: Must contain at least 3 character(s)');
    expect(en).toContain('age: Number must be greater than or equal to 1');
    expect(en).toContain("kind: Invalid enum value. Expected 'a' | 'b', received 'z'");
    expect(en).toContain('url: Invalid URL');
    expect(en).toContain('label: Invalid');
    const es = messages('es', BAD);
    expect(es).toContain('name: Debe contener al menos 3 carácter(es)');
    expect(es).toContain('big: El número debe ser menor o igual que 5');
    expect(es).toContain('gt: El número debe ser mayor que 10');
    expect(es).toContain('tags: La lista debe contener al menos 1 elemento(s)');
    const ar = messages('ar', BAD);
    expect(ar).toContain('short: يجب ألا يتجاوز 2 حرفًا');
    expect(ar).toContain('label: غير صالح');
  });

  it('Required et type attendu', () => {
    expect(messages('fr', {})).toContain('name: Required');
    expect(messages('es', {})).toContain('name: Obligatorio');
    expect(messages('en', { ...BAD, name: 5 })).toContain('name: Expected string, received number');
    expect(messages('es', { ...BAD, name: 5 })).toContain('name: Se esperaba string, se recibió number');
    expect(messages('ar', { ...BAD, email: undefined })).toContain('email: L’adresse e-mail est obligatoire');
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
