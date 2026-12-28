import assert from 'node:assert/strict';
import { test } from 'node:test';
import dayjs from 'dayjs';
import { imputationDeadline } from './imputationDeadline';

test('jour seul : fin du jour choisi, sans millisecondes (pas de report au lendemain)', () => {
  const d = imputationDeadline(dayjs('2026-07-25T09:30:12.345'));
  assert.equal(d.format('YYYY-MM-DD HH:mm:ss.SSS'), '2026-07-25 23:59:59.000');
});

test('avec heure : l’heure saisie est conservée, sans millisecondes', () => {
  const d = imputationDeadline(dayjs('2026-07-25T23:59:59.999'), true);
  assert.equal(d.format('YYYY-MM-DD HH:mm:ss.SSS'), '2026-07-25 23:59:59.000');
});
