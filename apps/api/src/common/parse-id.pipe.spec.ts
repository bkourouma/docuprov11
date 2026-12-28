import { BadRequestException } from '@nestjs/common';
import { translateKey } from '../i18n/translate';
import { ParseIdPipe } from './parse-id.pipe';

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe();

  it('accepte un entier de 1 à 2147483647', () => {
    expect(pipe.transform('1')).toBe(1);
    expect(pipe.transform('2147483647')).toBe(2147483647);
    expect(pipe.transform(12)).toBe(12);
  });

  it.each(['0', '-1', '2147483648', '99999999999999999999', '1.5', '1e3', '0x10', ' 1', '', 'abc', undefined, null])(
    'refuse %p en 400',
    (value) => {
      expect(() => pipe.transform(value)).toThrow(BadRequestException);
    },
  );

  it('message traduit dans les trois autres langues', () => {
    for (const locale of ['en', 'es', 'ar'] as const) {
      expect(translateKey(locale, 'Identifiant invalide')).toBeTruthy();
    }
  });
});
