import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { createTranslator } from '../../i18n/translate';
import type { CreateTenantResult, TenantDetail } from '../../lib/platform-api';
import {
  distinctIssueLines,
  lastActivityText,
  adminsCardView,
  copyText,
  CLOSED_REVEAL,
  EMPTY_IDEMPOTENCY,
  acknowledgeReveal,
  afterCreateFailure,
  afterCreateSuccess,
  attentionKeys,
  buildCreateBody,
  buildInviteBody,
  buildUpdateBody,
  canCloseReveal,
  canCreateDirectAdmin,
  clampPage,
  closeReveal,
  consoleAccess,
  emptyCreateForm,
  identityFormOf,
  inviteAvailability,
  isNavActive,
  issueLines,
  keyForAttempt,
  newIdempotencyKey,
  noteCounters,
  openReveal,
  platformErrorText,
  slugify,
  splitCreateResult,
  splitDirectAdminResult,
  validateCreateForm,
  validateInviteForm,
  validateLogin,
  validateReason,
  validateSupportConsent,
} from './platform-logic';

const fr = createTranslator('fr').t;
const en = createTranslator('en').t;

function jwt(payload: Record<string, unknown>): string {
  const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${enc({ alg: 'HS256' })}.${enc(payload)}.sig`;
}

// --- garde d'accès ---

test('garde : jeton plateforme = exploitant', () => {
  assert.deepEqual(consoleAccess(jwt({ typ: 'platform', accountId: 1, isOperator: true }), false), { kind: 'operator' });
});

test('garde : jeton de tenant = refus, avec ou sans droit d’ouverture', () => {
  const token = jwt({ typ: 'tenant', tenantId: 3, accountId: 1 });
  assert.deepEqual(consoleAccess(token, false), { kind: 'denied', canOpen: false });
  assert.deepEqual(consoleAccess(token, true), { kind: 'denied', canOpen: true });
});

test('garde : jeton de sélection ou illisible = refus ; sans jeton = anonyme', () => {
  assert.equal(consoleAccess(jwt({ typ: 'select' }), true).kind, 'denied');
  assert.equal(consoleAccess('pas-un-jeton', false).kind, 'denied');
  assert.deepEqual(consoleAccess(null, true), { kind: 'anonymous' });
});

test('navigation : entrée active par préfixe de chemin', () => {
  assert.equal(isNavActive('/platform/tenants', '/platform/tenants/12'), true);
  assert.equal(isNavActive('/platform/tenants', '/platform/tenantsX'), false);
  assert.equal(isNavActive('/platform/audit', null), false);
});

// --- erreurs par code ---

test('erreur : un code connu est traduit, le texte du serveur n’est pas repris', () => {
  const e = new ApiError(409, { message: 'Un tenant porte déjà ce nom', code: 'TENANT_NAME_TAKEN' });
  assert.equal(platformErrorText(e, fr), 'Un tenant porte déjà ce nom.');
  assert.equal(platformErrorText(e, en), 'An organization already has this name.');
});

test('erreur : un code inconnu retombe sur le message d’écran du client', () => {
  const e = new ApiError(503, { message: 'x', code: 'INCONNU' });
  assert.equal(platformErrorText(e, fr), 'Le service est momentanément indisponible. Réessayez dans un instant.');
});

test('refus : une ligne par issue, champ et cause traduits', () => {
  const e = new ApiError(409, {
    message: 'Un tenant porte déjà ce nom',
    code: 'TENANT_NAME_TAKEN',
    issues: [
      { field: 'name', code: 'TENANT_NAME_TAKEN' },
      { field: 'firstAdmin.login', code: 'ADMIN_LOGIN_TAKEN' },
    ],
  });
  assert.deepEqual(issueLines(e, en), [
    'Name: An organization already has this name.',
    'First administrator’s identifier: This administrator identifier is already in use.',
  ]);
});

test('refus : champ ou code inconnus restent lisibles ; 400 sans issues = messages du serveur', () => {
  const unknown = new ApiError(409, { message: 'x', code: 'A', issues: [{ field: 'autre', code: 'CODE_X' }, 12, null] });
  assert.deepEqual(issueLines(unknown, fr), ['autre : CODE_X']);
  const validation = new ApiError(400, { message: ['slug: Identifiant court invalide'] });
  assert.deepEqual(issueLines(validation, fr), ['Identifiant court invalide']);
  assert.deepEqual(issueLines(new Error('x'), fr), []);
});

// --- motif et accord écrit ---

test('motif : 3 à 1000 caractères une fois rogné', () => {
  assert.equal(validateReason('  ab  ').error, 'Le motif doit contenir au moins 3 caractères.');
  assert.equal(validateReason('').error, 'Le motif doit contenir au moins 3 caractères.');
  assert.equal(validateReason('abc').error, null);
  assert.equal(validateReason(' abc ').value, 'abc');
  assert.equal(validateReason('a'.repeat(1000)).error, null);
  assert.equal(validateReason('a'.repeat(1001)).error, 'Le motif ne peut pas dépasser 1 000 caractères.');
  assert.equal(validateReason(`${' '.repeat(50)}abc`).length, 3);
});

test('accord écrit : 10 à 300 caractères, saisie libre', () => {
  assert.notEqual(validateSupportConsent('court').error, null);
  assert.notEqual(validateSupportConsent('         x         ').error, null);
  assert.equal(validateSupportConsent('TICKET-2026-0142').error, null);
  assert.equal(validateSupportConsent('x'.repeat(300)).error, null);
  assert.notEqual(validateSupportConsent('x'.repeat(301)).error, null);
});

// --- clé d'idempotence ---

test('idempotence : même clé pour la même demande, nouvelle clé si la demande change', () => {
  let n = 0;
  const gen = () => `cle-${++n}`;
  const body = buildCreateBody({ ...emptyCreateForm(), name: 'Alpha', slug: 'alpha' });
  const first = keyForAttempt(EMPTY_IDEMPOTENCY, body, gen);
  const retry = keyForAttempt(first.state, buildCreateBody({ ...emptyCreateForm(), name: 'Alpha', slug: 'alpha' }), gen);
  assert.equal(retry.key, first.key);
  assert.equal(n, 1);
  const changed = keyForAttempt(retry.state, { ...body, name: 'Beta' }, gen);
  assert.notEqual(changed.key, first.key);
  assert.equal(n, 2);
});

test('idempotence : abandonnée après un succès ; après un échec seule CREATION_KEY_REUSED la change', () => {
  let n = 0;
  const gen = () => `cle-${++n}`;
  const used = keyForAttempt(EMPTY_IDEMPOTENCY, { a: 1 }, gen);
  assert.deepEqual(afterCreateSuccess(), EMPTY_IDEMPOTENCY);
  const next = keyForAttempt(afterCreateSuccess(), { a: 1 }, gen);
  assert.notEqual(next.key, used.key);
  const conflict = new ApiError(409, { message: 'x', code: 'TENANT_NAME_TAKEN' });
  assert.equal(afterCreateFailure(used.state, conflict), used.state);
  assert.equal(afterCreateFailure(used.state, new ApiError(0)), used.state);
  const reused = new ApiError(409, { message: 'x', code: 'CREATION_KEY_REUSED' });
  assert.deepEqual(afterCreateFailure(used.state, reused), EMPTY_IDEMPOTENCY);
});

test('idempotence : la clé générée est un UUID', () => {
  assert.match(newIdempotencyKey(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(newIdempotencyKey(), newIdempotencyKey());
});

// --- mot de passe montré une seule fois ---

test('mot de passe : séparé du résumé de l’ouverture', () => {
  const result: CreateTenantResult = {
    tenantId: 7,
    slug: 'alpha',
    name: 'Alpha',
    status: 'active',
    replayed: false,
    firstAdmin: { mode: 'direct', userId: 4, login: 'admin.alpha', provisionalPassword: 'Secr3t-Provisoire' },
  };
  const { summary, password } = splitCreateResult(result);
  assert.equal(password, 'Secr3t-Provisoire');
  assert.deepEqual(summary.admin, { mode: 'direct', login: 'admin.alpha' });
  assert.equal(JSON.stringify(summary).includes('Secr3t'), false);
});

test('mot de passe : aucune valeur pour une invitation ou une réponse rejouée', () => {
  const invited = splitCreateResult({
    tenantId: 1,
    slug: 'a',
    name: 'A',
    status: 'active',
    replayed: false,
    firstAdmin: { mode: 'invitation', invitationId: 3, expiresAt: '2026-12-30T00:00:00Z', deliveryStatus: 'sent' },
  });
  assert.equal(invited.password, null);
  assert.deepEqual(invited.summary.admin, { mode: 'invitation', deliveryStatus: 'sent' });
  const replay = splitCreateResult({ tenantId: 1, slug: 'a', name: 'A', status: 'active', replayed: true });
  assert.equal(replay.password, null);
  assert.equal(replay.summary.replayed, true);
  assert.equal(replay.summary.admin, null);
  const direct = splitDirectAdminResult({ accountId: 1, userId: 2, login: 'x.y', provisionalPassword: 'abc' });
  assert.deepEqual(direct, { login: 'x.y', password: 'abc' });
});

test('mot de passe : la fenêtre ne se ferme qu’après confirmation, puis plus rien n’est conservé', () => {
  const open = openReveal('Secr3t-Provisoire', 'admin.alpha');
  assert.equal(canCloseReveal(open), false);
  assert.equal(closeReveal(open), open, 'fermeture refusée sans confirmation');
  const confirmed = acknowledgeReveal(open, true);
  assert.equal(canCloseReveal(confirmed), true);
  const closed = closeReveal(confirmed);
  assert.deepEqual(closed, CLOSED_REVEAL);
  assert.equal(closed.password, null);
  assert.equal(JSON.stringify(closed).includes('Secr3t'), false);
  assert.equal(acknowledgeReveal(CLOSED_REVEAL, true), CLOSED_REVEAL, 'rien à confirmer sans mot de passe');
});

// --- formulaires ---

test('ouverture : formulaire vide = erreurs sur nom, identifiant court et première administratrice', () => {
  const errors = validateCreateForm(emptyCreateForm());
  assert.ok(errors.name && errors.slug && errors.adminName && errors.adminEmail);
  assert.equal(errors.adminLogin, undefined);
  const direct = validateCreateForm({ ...emptyCreateForm(), adminMode: 'direct' });
  assert.ok(direct.adminLogin && direct.adminFirstName && direct.adminLastName);
  assert.equal(direct.adminName, undefined);
});

test('ouverture : formulaire valide et corps exact (champs vides omis, minuscules)', () => {
  const form = {
    ...emptyCreateForm(),
    name: '  Alpha SA ',
    slug: 'Alpha-SA',
    contactEmail: 'Contact@Alpha.test',
    country: 'gn',
    locale: 'en' as const,
    timeZone: 'Africa/Conakry',
    adminName: 'Awa Diallo',
    adminEmail: 'Awa@Alpha.test',
  };
  assert.deepEqual(validateCreateForm(form), {});
  assert.deepEqual(buildCreateBody(form), {
    name: 'Alpha SA',
    slug: 'alpha-sa',
    locale: 'en',
    timeZone: 'Africa/Conakry',
    firstAdmin: { mode: 'invitation', name: 'Awa Diallo', email: 'awa@alpha.test' },
    contactEmail: 'contact@alpha.test',
    country: 'GN',
  });
});

test('ouverture : compte direct, corps strict', () => {
  const form = {
    ...emptyCreateForm(),
    name: 'Beta',
    slug: 'beta',
    adminMode: 'direct' as const,
    adminLogin: 'admin.beta',
    adminFirstName: 'Moussa',
    adminLastName: 'Camara',
  };
  assert.deepEqual(validateCreateForm(form), {});
  assert.deepEqual(buildCreateBody(form).firstAdmin, {
    mode: 'direct',
    login: 'admin.beta',
    firstName: 'Moussa',
    lastName: 'Camara',
  });
});

test('identifiant libre : ni espace ni forme d’adresse e-mail', () => {
  assert.equal(validateLogin('admin.beta'), null);
  assert.notEqual(validateLogin('ab'), null);
  assert.notEqual(validateLogin('a b c'), null);
  assert.notEqual(validateLogin('moussa@beta'), null);
});

test('identifiant court : proposé depuis le nom', () => {
  assert.equal(slugify('Société Générale — Guinée !'), 'societe-generale-guinee');
  assert.equal(slugify('  '), '');
  assert.ok(slugify('a'.repeat(100)).length <= 63);
});

const baseDetail = {
  tenantId: 5,
  name: 'Alpha',
  slug: 'alpha',
  legalName: null,
  logoFileName: null,
  contactEmail: 'c@alpha.test',
  contactPhone: null,
  address: null,
  country: 'GN',
  locale: 'fr',
  timeZone: 'UTC',
  status: 'active',
  createdAt: '2026-01-01T00:00:00Z',
  lastActivityAt: null,
};

test('identité : seuls les champs modifiés partent, jamais le slug ni l’état', () => {
  const form = identityFormOf(baseDetail);
  assert.equal(buildUpdateBody(baseDetail, form), null);
  const body = buildUpdateBody(baseDetail, { ...form, name: 'Alpha 2', contactEmail: '', legalName: 'Alpha SA' });
  assert.deepEqual(body, { name: 'Alpha 2', legalName: 'Alpha SA', contactEmail: null });
  assert.equal('slug' in (body ?? {}), false);
  assert.equal('status' in (body ?? {}), false);
});

const detailOf = (over: Partial<Pick<TenantDetail, 'counters' | 'attention' | 'contactEmail'>>) => ({
  counters: { activeMembers: 0, totalMembers: 0, documents: 0, files: 0, fileBytes: 0 },
  attention: { noLoginableAdmin: false, neverUsed: false },
  contactEmail: 'c@alpha.test',
  ...over,
});

test('invitation : mode selon l’état du tenant', () => {
  assert.deepEqual(inviteAvailability(detailOf({})), { mode: 'first', contactMissing: false });
  const used = { activeMembers: 2, totalMembers: 2, documents: 1, files: 1, fileBytes: 1 };
  assert.equal(inviteAvailability(detailOf({ counters: used })).mode, 'blocked');
  const noAdmin = detailOf({ counters: used, attention: { noLoginableAdmin: true, neverUsed: false } });
  assert.deepEqual(inviteAvailability(noAdmin), { mode: 'support', contactMissing: false });
  assert.equal(inviteAvailability({ ...noAdmin, contactEmail: null }).contactMissing, true);
});

test('compte direct : réservé à un tenant sans membre', () => {
  assert.equal(canCreateDirectAdmin(detailOf({})), true);
  assert.equal(
    canCreateDirectAdmin(detailOf({ counters: { activeMembers: 0, totalMembers: 1, documents: 0, files: 0, fileBytes: 0 } })),
    false,
  );
});

test('invitation de dépannage : accord écrit exigé et envoyé ; invitation ordinaire : jamais envoyé', () => {
  const form = { email: ' Awa@Alpha.test ', name: ' Awa ', supportConsentRef: ' TICKET-12345 ' };
  assert.ok(validateInviteForm({ ...form, supportConsentRef: 'court' }, 'support').supportConsentRef);
  assert.equal(validateInviteForm({ ...form, supportConsentRef: 'court' }, 'first').supportConsentRef, undefined);
  assert.deepEqual(validateInviteForm(form, 'support'), {});
  assert.deepEqual(buildInviteBody(form, 'support'), {
    email: 'awa@alpha.test',
    name: 'Awa',
    supportConsentRef: 'TICKET-12345',
  });
  assert.deepEqual(buildInviteBody(form, 'first'), { email: 'awa@alpha.test', name: 'Awa' });
  assert.ok(validateInviteForm({ email: 'pas-un-mail', name: '', supportConsentRef: '' }, 'first').email);
});

// --- affichage ---

test('attention : motifs dans l’ordre', () => {
  assert.deepEqual(attentionKeys({ noLoginableAdmin: false, neverUsed: false }), []);
  assert.deepEqual(attentionKeys({ noLoginableAdmin: true, neverUsed: true }), [
    'Aucun administrateur ne peut se connecter.',
    'Jamais utilisé : aucun collaborateur n’a été rattaché.',
  ]);
});

test('notes : seuls des compteurs numériques sont montrés', () => {
  assert.deepEqual(noteCounters({ lost: 4, label: 'Contrat Dupont', nested: { a: 1 }, ratio: 0.5, 'a b': 3 }), [
    { key: 'lost', value: 4 },
    { key: 'ratio', value: 0.5 },
  ]);
  assert.deepEqual(noteCounters(null), []);
  assert.deepEqual(noteCounters([1, 2]), []);
});

test('pagination : page bornée', () => {
  assert.equal(clampPage(9, 30, 25), 2);
  assert.equal(clampPage(0, 30, 25), 1);
  assert.equal(clampPage(3, 0, 25), 1);
});

test('liste des tenants : dernière activité = date formatée, « Aucune » si nulle', () => {
  assert.equal(lastActivityText('2026-12-01T10:00:00Z', (v) => `d:${v.slice(0, 10)}`, 'Aucune'), 'd:2026-12-01');
  assert.equal(lastActivityText(null, () => 'x', 'Aucune'), 'Aucune');
  assert.equal(lastActivityText(undefined, () => 'x', 'Aucune'), 'Aucune');
});

test('carte des administrateurs : un échec de lecture n’est jamais une liste vide', () => {
  assert.equal(adminsCardView(false, false), 'loading');
  assert.equal(adminsCardView(true, false), 'failed');
  assert.equal(adminsCardView(true, true), 'stale');
  assert.equal(adminsCardView(false, true), 'ready');
});

test('copie : absence ou refus du presse-papiers signalés', async () => {
  const written: string[] = [];
  assert.equal(await copyText('a', { writeText: async (v) => void written.push(v) }), true);
  assert.deepEqual(written, ['a']);
  assert.equal(await copyText('a', undefined), false);
  assert.equal(await copyText('a', { writeText: () => Promise.reject(new Error('refus')) }), false);
});

test('platformErrorText : invitation déjà en attente (double envoi)', () => {
  const e = new ApiError(409, { message: 'x', code: 'INVITATION_PENDING' });
  assert.equal(platformErrorText(e, fr), 'Une invitation est déjà en attente pour cette adresse.');
  assert.equal(platformErrorText(e, en), 'An invitation is already pending for this address.');
});

test('détail d’un refus : la ligne qui répète le titre disparaît, les autres restent', () => {
  const headline = 'Adresse e-mail invalide.';
  assert.deepEqual(distinctIssueLines(['Adresse e-mail invalide'], headline), []);
  assert.deepEqual(distinctIssueLines(['Nom : Un tenant porte déjà ce nom.'], 'Un tenant porte déjà ce nom.'), [
    'Nom : Un tenant porte déjà ce nom.',
  ]);
});

test('refus 400 : liste sans le chemin du champ, phrase seule à deux-points entière', () => {
  const listed = new ApiError(400, { message: ['slug: Identifiant court invalide', '(root): Valeur invalide'] });
  assert.deepEqual(issueLines(listed, fr), ['Identifiant court invalide', 'Valeur invalide']);
  const sentence = new ApiError(400, { message: 'attention: le nom est déjà pris' });
  assert.deepEqual(issueLines(sentence, fr), ['attention: le nom est déjà pris']);
  const root = new ApiError(400, { message: '(root): Valeur invalide' });
  assert.deepEqual(issueLines(root, fr), ['Valeur invalide']);
});
