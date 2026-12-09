import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { ApiError, errorMessage, httpErrorMessage, loginErrorMessage, waitText } from './api';
import { assistantErrorMessage, AssistantApiError } from './assistant-api';
import { backButtonLabel } from './back-navigation';
import { oauthButtonLabel, oauthScopesHelp, displayConfig } from './connecteurs';
import { savedLabel } from './editeur-ui';
import { validateSlug } from './espaces-logic';
import { spaceKindLabel } from './espaces';
import { mailStatusLabel, MailStatus } from './courriers';
import { describeDraftError } from './redaction';
import { actorTotalLabel } from './security';
import { workflowErrorMessage, WorkflowApiError } from './workflows-api';

const en = createTranslator('en');
const ar = createTranslator('ar');
const es = createTranslator('es');

test('httpErrorMessage / errorMessage : phrases de statut traduites, message serveur brut inchangé', () => {
  assert.equal(httpErrorMessage(401, undefined, undefined, en.t), 'Your session has expired. Sign in again.');
  assert.equal(httpErrorMessage(0, undefined, undefined, es.t), 'No se puede acceder al servidor. Compruebe su conexión.');
  // Message français du serveur, absent du dictionnaire : repris tel quel.
  assert.equal(httpErrorMessage(409, 'Ce nom est déjà utilisé.', undefined, en.t), 'Ce nom est déjà utilisé.');
  assert.equal(errorMessage(new ApiError(404), undefined, en.t), 'Item not found or outside your scope.');
  // Le fallback de l'écran est déjà traduit par l'appelant : jamais retraduit.
  assert.equal(errorMessage(new Error('???'), 'Saving failed.', en.t), 'Saving failed.');
});

test('errorMessage : un Error français porté par le client reste reconnu, puis traduit', () => {
  const e = new Error('Le fichier est trop volumineux.');
  assert.equal(errorMessage(e), 'Le fichier est trop volumineux.');
  assert.equal(errorMessage(e, undefined, en.t), 'The file is too large.');
  assert.equal(errorMessage(new Error('Failed to fetch'), undefined, en.t), 'The server is unreachable. Check your connection.');
});

test('loginErrorMessage et waitText suivent la langue', () => {
  assert.equal(loginErrorMessage(401, undefined, Date.now(), en.t), 'Invalid credentials — check your username and password.');
  assert.equal(loginErrorMessage(429, '120', Date.now(), en.t, en.tn), 'Too many attempts. Try again in 2 minutes.');
  assert.equal(waitText(1, en.t, en.tn), '1 second');
  assert.equal(waitText(45, es.t, es.tn), '45 segundos');
  assert.equal(waitText(120, ar.t, ar.tn), 'دقيقتان');
  assert.equal(waitText(3 * 3600, ar.t, ar.tn), '3 ساعات');
});

test('workflowErrorMessage : message client traduit, message serveur inchangé', () => {
  assert.equal(workflowErrorMessage(new WorkflowApiError(404, 'Étape introuvable.'), en.t), 'Step not found.');
  assert.equal(workflowErrorMessage(new WorkflowApiError(409, 'Instance déjà terminée.'), en.t), 'Instance déjà terminée.');
  assert.equal(workflowErrorMessage(new WorkflowApiError(404, 'Étape introuvable.')), 'Étape introuvable.');
});

test('assistantErrorMessage, describeDraftError', () => {
  const net = new AssistantApiError({ status: 0, kind: 'network' });
  assert.equal(assistantErrorMessage(net, en.t), 'Unable to reach the server. Check your connection.');
  assert.equal(assistantErrorMessage(net), 'Impossible de joindre le serveur. Vérifiez votre connexion.');
  assert.equal(describeDraftError(429, '', en.t), 'Too many requests, wait a few seconds.');
  assert.equal(describeDraftError(400, 'Consigne trop courte.', en.t), 'Consigne trop courte.');
});

test('libellés de logique : retour, enregistrement, adresse, type d’espace, statut, OAuth', () => {
  assert.equal(backButtonLabel(null, '/search', en.t), 'Back to search');
  assert.equal(backButtonLabel(null), 'Retour à la recherche');
  assert.equal(savedLabel(new Date(2026, 0, 1, 14, 32), en.t), 'Saved at 14:32');
  assert.equal(savedLabel(null), 'Enregistré');
  assert.equal(validateSlug('ab', en.t), 'The address must be at least 3 characters long.');
  assert.equal(validateSlug('ab'), 'L’adresse doit compter au moins 3 caractères.');
  assert.equal(spaceKindLabel(0, en.t), 'Private');
  assert.equal(mailStatusLabel(MailStatus.Traite, es.t), 'Tratado');
  assert.equal(
    oauthButtonLabel({ provider: 'google', scopes: [] }, 'missing', en.t),
    'Authorize with Google',
  );
  assert.match(oauthScopesHelp({ provider: 'google', scopes: ['gmail.readonly'] }, en.t), /^DocuPro requests read-only access/);
  assert.deepEqual(displayConfig({ a: true }, en.t), [{ key: 'a', value: 'Yes' }]);
});

test('actorTotalLabel : pluriels de la langue (en, ar)', () => {
  assert.equal(actorTotalLabel(3, 'user', 1, en.t, en.tn), '3 users — 1 right');
  assert.equal(actorTotalLabel(1, 'role', 12, en.t, en.tn), '1 role — 12 rights');
  assert.equal(actorTotalLabel(2, 'role', 2, ar.t, ar.tn), 'دوران — حقان');
});
