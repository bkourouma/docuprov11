import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { validateUserForm, type UserFormValues } from './user-form';

const bad: UserFormValues = {
  username: '',
  firstName: 'A',
  lastName: 'B',
  email: 'pas-un-mail',
  password: 'abc',
  editing: false,
};

test('anglais', () => {
  const e = validateUserForm(bad, createTranslator('en').t);
  assert.equal(e.username, 'Enter a username.');
  assert.equal(e.email, 'This email address is not valid.');
  assert.equal(e.password, 'The password must contain at least 6 characters.');
});

test('arabe', () => {
  const e = validateUserForm(bad, createTranslator('ar').t);
  assert.equal(e.username, 'أدخل اسم المستخدم.');
  assert.equal(e.email, 'عنوان البريد الإلكتروني هذا غير صالح.');
  assert.equal(e.password, 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
});

test('français par défaut', () => {
  assert.equal(validateUserForm(bad).username, 'Saisissez un nom d’utilisateur.');
});
