import { MAILER_MESSAGES } from '@archivage/mailer';
import { WORKER_MESSAGES } from './messages';
import { workerTranslator, formatShortDate } from './index';

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionnaire du worker', () => {
  const entries = Object.entries(WORKER_MESSAGES);

  it.each(entries)('%s : en/es/ar non vides, mêmes variables', (key, entry) => {
    for (const l of ['en', 'es', 'ar'] as const) {
      expect(entry[l].trim()).not.toBe('');
      expect(vars(entry[l])).toEqual(vars(key));
    }
  });

  it('une clé commune avec le paquet mailer a la même traduction', () => {
    for (const [key, entry] of entries) {
      if (key in MAILER_MESSAGES) expect(entry).toEqual(MAILER_MESSAGES[key]);
    }
  });

  it('traducteur : repli français, interpolation, libellé du paquet mailer', () => {
    expect(workerTranslator('fr')('Échéance de courrier')).toBe('Échéance de courrier');
    expect(workerTranslator('en')('Échéance de courrier')).toBe('Mail due date');
    expect(workerTranslator('es')('Échéance')).toBe('Vencimiento');
    expect(workerTranslator(null)('Inconnu {x}', { x: 1 })).toBe('Inconnu 1');
  });

  it('dates : fr strictement fr-FR', () => {
    const d = new Date('2026-07-23T08:00:00.000Z');
    expect(formatShortDate(d, 'fr')).toBe(d.toLocaleDateString('fr-FR'));
    expect(formatShortDate(d, undefined)).toBe(d.toLocaleDateString('fr-FR'));
  });
});
