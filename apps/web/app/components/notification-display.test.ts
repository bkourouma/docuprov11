import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { notificationIcon, notificationText } from './notification-display';

const fr = createTranslator('fr').t;
const en = createTranslator('en').t;
const catchup = { message: 'texte serveur', targetType: 'workflow_suspension_catchup' };

test('rattrapage de workflow : libellé sobre traduit, icône dédiée', () => {
  assert.equal(
    notificationText(catchup, fr),
    'Des traitements de workflow en retard ont été repris après la réactivation de votre organisation.',
  );
  assert.equal(
    notificationText(catchup, en),
    'Overdue workflow processing was resumed after your organization was reactivated.',
  );
  assert.equal(notificationIcon('workflow_suspension_catchup'), 'refresh');
});

test('type inconnu, nul ou de prototype : message du serveur, sans icône, sans erreur', () => {
  for (const targetType of ['mail', null, 'type_futur', 'constructor', '__proto__']) {
    assert.equal(notificationText({ message: 'Courrier reçu', targetType }, fr), 'Courrier reçu');
    assert.equal(notificationIcon(targetType), null);
  }
  assert.equal(notificationIcon(undefined), null);
});
