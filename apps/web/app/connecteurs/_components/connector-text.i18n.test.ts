import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { GedSourceMode, oauthScopesHelp, oauthButtonLabel } from '../../lib/connecteurs';
import {
  displayConfigText,
  modeHelp,
  modeLabel,
  oauthButtonText,
  oauthScopesText,
  oauthStatusLabel,
} from './connector-text';

const en = createTranslator('en').t;
const ar = createTranslator('ar').t;

test('libellés d’énumérations traduits', () => {
  assert.equal(modeLabel(GedSourceMode.IndexationEnPlace, en), 'In-place indexing');
  assert.equal(modeLabel(GedSourceMode.Synchro, ar), 'المزامنة');
  assert.equal(oauthStatusLabel('expiring', en), 'Expires soon');
  assert.equal(modeHelp(GedSourceMode.IndexationEnPlace, en), 'Only the text is kept for search; the file stays at the source.');
});

test('texte OAuth : même résultat que la lib en français, traduit sinon', () => {
  const infos = [
    { provider: 'google' as const, scopes: ['https://www.googleapis.com/auth/drive.readonly'] },
    { provider: 'google' as const, scopes: ['https://www.googleapis.com/auth/gmail.readonly', 'openid'] },
    { provider: 'microsoft' as const, scopes: ['Files.Read.All', 'Mail.Read'] },
    { provider: 'microsoft' as const, scopes: ['Files.ReadWrite'] },
  ];
  for (const o of infos) {
    assert.equal(oauthScopesText(o), oauthScopesHelp(o));
    for (const s of ['missing', 'authorized', 'not_applicable'] as const) {
      assert.equal(oauthButtonText(o, s), oauthButtonLabel(o, s));
    }
  }
  assert.equal(
    oauthScopesText(infos[0]!, en),
    'DocuPro requests read-only access: it can read the files of the linked account, never modify or delete them. Permissions requested: https://www.googleapis.com/auth/drive.readonly.',
  );
  assert.equal(oauthButtonText(infos[2]!, 'missing', en), 'Authorize with Microsoft');
  assert.equal(oauthButtonText(infos[2]!, 'expired', ar), 'إعادة التفويض عبر Microsoft');
});

test('configuration : booléens traduits', () => {
  const rows = displayConfigText({ a: true, b: false, rights: { x: 1 }, c: ['1', '2'] }, en);
  assert.deepEqual(rows, [
    { key: 'a', value: 'Yes' },
    { key: 'b', value: 'No' },
    { key: 'c', value: '1, 2' },
  ]);
  assert.equal(displayConfigText({ a: true })[0]!.value, 'Oui');
});
