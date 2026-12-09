import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { buildWhatsappPayload, normalizeWhatsappPhone } from './whatsapp-config';

const en = createTranslator('en').t;
const ar = createTranslator('ar').t;

test('numéro : messages traduits en anglais puis en arabe', () => {
  const empty = normalizeWhatsappPhone('', en);
  assert.deepEqual(empty, { ok: false, error: 'Enter a phone number.' });
  const short = normalizeWhatsappPhone('1234567', en);
  assert.deepEqual(short, {
    ok: false,
    error: 'The number must have 8 to 15 digits, including the country code.',
  });
  const zero = normalizeWhatsappPhone('0771234567', ar);
  assert.equal(zero.ok, false);
  assert.match((zero as { error: string }).error, /[؀-ۿ]/);
});

test('charge utile : erreurs traduites, expéditeur en erreur avec son libellé', () => {
  const r = buildWhatsappPayload(
    {
      phoneNumberId: 'abc',
      graphApiVersion: '21',
      maxFileMio: -1,
      senders: [{ phone: '0771', label: 'Compta' }],
      fallbackGroupIds: [],
    },
    { editing: false },
    en,
  );
  assert.equal(r.ok, false);
  const errors = (r as { errors: string[] }).errors;
  assert.ok(errors.includes('The Graph API version must look like “v21.0”.'));
  assert.ok(errors.includes('The maximum size must be a positive number of MiB.'));
  assert.ok(errors.includes('Choose at least one fallback group.'));
  assert.ok(errors.some((e) => e.startsWith('Sender “Compta”: ')));
  assert.ok(errors.includes('Enter all three secrets (access token, app secret, verification token).'));
});

test('charge utile : numéro en double traduit en arabe', () => {
  const r = buildWhatsappPayload(
    {
      phoneNumberId: '123',
      senders: [{ phone: '221771234567' }, { phone: '+221 77 123 45 67' }],
      fallbackGroupIds: [1],
      secrets: { accessToken: 'a', appSecret: 'b', verifyToken: 'c' },
    },
    { editing: false },
    ar,
  );
  assert.equal(r.ok, false);
  assert.match((r as { errors: string[] }).errors[0]!, /[؀-ۿ]/);
});

test('sans traducteur : français inchangé', () => {
  assert.equal(normalizeWhatsappPhone('').ok, false);
  assert.equal(
    (normalizeWhatsappPhone('') as { error: string }).error,
    'Saisissez un numéro de téléphone.',
  );
  const r = buildWhatsappPayload({ phoneNumberId: '1', fallbackGroupIds: [] }, { editing: true });
  assert.deepEqual((r as { errors: string[] }).errors, ['Choisissez au moins un groupe de repli.']);
});
