import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getTranslator } from '../../i18n/translate';
import { httpErrorMessage } from '../../lib/api';

/** Refus « libellé déjà porté » du paramétrage Archives : rendu dans la langue de l’écran. */
const REFUS = [
  'Un mode de destruction actif porte déjà ce libellé',
  'Un sort final actif porte déjà ce libellé',
  'Un motif de prêt actif porte déjà ce libellé',
  'Une métadonnée active porte déjà ce libellé',
  'Cette métadonnée a déjà une valeur portant ce libellé',
];

describe('messages du paramétrage Archives', () => {
  it('traduit chaque refus en en, es et ar', () => {
    for (const message of REFUS) {
      for (const langue of ['en', 'es', 'ar'] as const) {
        const rendu = httpErrorMessage(409, message, undefined, getTranslator(langue).t);
        assert.notEqual(rendu, `${message}.`, `${langue} : ${message}`);
      }
    }
  });
});
