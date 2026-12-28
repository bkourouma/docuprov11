/**
 * Logique pure de la console exploitant (coque, liste, fiche, ouverture d'un tenant) : garde d'accès,
 * erreurs par code, validations, clé d'idempotence, mot de passe montré une seule fois.
 * Sans React : testable sous Node. Les textes sont des clés françaises traduites par `t()`.
 */
import { ApiError, errorMessage, stripFieldPath } from '../../lib/api';
import { isPlatformToken } from '../../lib/token-claims';
import type { TFunction } from '../../i18n/types';
import type {
  CreateTenantBody,
  CreateTenantResult,
  DirectAdminResult,
  InviteAdminBody,
  TenantDetail,
  TenantIdentity,
  TenantLocale,
  TenantUpdateBody,
} from '../../lib/platform-api';
import { TENANT_LOCALES } from '../../lib/platform-api';

// ---------------------------------------------------------------------------
// Garde d'accès
// ---------------------------------------------------------------------------

export type ConsoleAccess =
  | { kind: 'anonymous' }
  | { kind: 'operator' }
  | { kind: 'denied'; canOpen: boolean };

/**
 * Qui regarde la zone /platform ? Un jeton `platform` : l'exploitant. Un autre jeton (tenant,
 * sélection, illisible) : accès refusé, AUCUNE donnée affichée ; `canOpen` propose d'ouvrir la
 * console quand le compte en a le droit. Sans jeton : la connexion est gérée par la coque de l'app.
 */
export function consoleAccess(token: string | null, canOpen: boolean): ConsoleAccess {
  if (!token) return { kind: 'anonymous' };
  if (isPlatformToken(token)) return { kind: 'operator' };
  return { kind: 'denied', canOpen };
}

// ---------------------------------------------------------------------------
// Navigation de la console
// ---------------------------------------------------------------------------

export interface ConsoleNavItem {
  href: string;
  /** Clé française (traduite à l'affichage). */
  label: string;
}

export const CONSOLE_NAV: readonly ConsoleNavItem[] = [
  { href: '/platform/tenants', label: 'Tenants' },
  { href: '/platform/operators', label: 'Exploitants' },
  { href: '/platform/connector-roots', label: 'Racines de connecteurs' },
  { href: '/platform/audit', label: 'Journal' },
];

/** L'entrée de navigation est-elle celle de la page courante ? */
export function isNavActive(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

// ---------------------------------------------------------------------------
// Erreurs : traduction par code (`ApiError.code`) et détail des refus (`issues`)
// ---------------------------------------------------------------------------

/** Code d'erreur applicatif -> clé française. Le texte du serveur n'est jamais traduit côté web. */
export const PLATFORM_ERROR_KEYS: Readonly<Record<string, string>> = {
  TENANT_NAME_TAKEN: 'Un tenant porte déjà ce nom.',
  TENANT_SLUG_TAKEN: 'Un tenant porte déjà cet identifiant court.',
  ADMIN_LOGIN_TAKEN: 'Cet identifiant d’administrateur est déjà utilisé.',
  CREATION_KEY_REUSED: 'Cette clé de création a déjà servi pour un autre tenant. Une nouvelle clé sera utilisée à la prochaine tentative.',
  TENANT_NOT_FOUND: 'Ce tenant est introuvable.',
  PLATFORM_TOKEN_REQUIRED: 'Cette action est réservée à une session d’exploitant.',
  TENANT_ADMIN_REACHABLE: 'Ce tenant a encore un administrateur qui peut se connecter : une invitation de dépannage n’est pas possible.',
  TENANT_CONTACT_MISSING: 'Ce tenant n’a pas d’adresse de contact : renseignez-la dans son identité avant une invitation de dépannage.',
  SUPPORT_CONSENT_REQUIRED: 'La référence de l’accord écrit du contact est obligatoire.',
  TENANT_HAS_MEMBERS: 'Ce tenant a déjà des membres : la création directe est réservée à un tenant neuf.',
  TENANT_STARTER_PACK_MISSING: 'Le jeu de départ de ce tenant est incomplet : rôle ou groupe d’administration introuvable.',
  INVITATION_NOT_PENDING: 'Cette invitation n’est plus en attente.',
  INVITATION_PENDING: 'Une invitation est déjà en attente pour cette adresse.',
  INVITATION_REISSUE_REQUIRED:
    'Renvoi impossible : la personne qui a émis cette invitation n’est plus habilitée à inviter. Émettez une nouvelle invitation depuis cette fiche si elle le permet ; sinon, un administrateur de ce tenant doit la renvoyer ou la remplacer.',
  NAME_UNAVAILABLE: 'Ce nom n’est pas disponible.',
};

/** Nom lisible des champs cités par `issues`. */
export const ISSUE_FIELD_KEYS: Readonly<Record<string, string>> = {
  name: 'Nom',
  slug: 'Identifiant court',
  'firstAdmin.login': 'Identifiant du premier administrateur',
  login: 'Identifiant',
  creationKey: 'Clé de création',
  supportConsentRef: 'Référence de l’accord écrit',
};

const MAX_ISSUE_LINES = 20;

/** Retire du détail les lignes qui répètent mot pour mot le titre (au point final près). */
export function distinctIssueLines(lines: string[], headline: string): string[] {
  const bare = (s: string) => s.trim().replace(/\.$/, '');
  return lines.filter((line) => bare(line) !== bare(headline));
}

/** Texte d'écran d'une erreur : traduit par code connu, sinon texte français du client (`errorMessage`). */
export function platformErrorText(e: unknown, t: TFunction, fallback?: string): string {
  if (e instanceof ApiError && e.code && Object.prototype.hasOwnProperty.call(PLATFORM_ERROR_KEYS, e.code)) {
    return t(PLATFORM_ERROR_KEYS[e.code]!);
  }
  return errorMessage(e, fallback, t);
}

function issueParts(issue: unknown): { field: string | null; code: string | null } | null {
  if (typeof issue !== 'object' || issue === null) return null;
  const { field, code } = issue as { field?: unknown; code?: unknown };
  return {
    field: typeof field === 'string' && field !== '' ? field : null,
    code: typeof code === 'string' && code !== '' ? code : null,
  };
}

/** Messages de validation du serveur, sans le nom technique du champ ; une phrase reçue seule reste entière. */
export function serverMessageLines(e: ApiError): string[] {
  const received = e.received;
  if (Array.isArray(received)) return received.map((m) => stripFieldPath(m));
  return received === '' ? [] : [stripFieldPath(received, false)];
}

/**
 * Cause exacte d'un refus, en lignes (l'exploitant a droit au détail) : une ligne par `issue`
 * (champ + cause traduite par code) ; à défaut, les messages de validation du serveur (400).
 */
export function issueLines(e: unknown, t: TFunction): string[] {
  if (!(e instanceof ApiError)) return [];
  const lines: string[] = [];
  for (const raw of e.issues ?? []) {
    const issue = issueParts(raw);
    if (!issue || (!issue.field && !issue.code)) continue;
    const cause =
      issue.code && Object.prototype.hasOwnProperty.call(PLATFORM_ERROR_KEYS, issue.code)
        ? t(PLATFORM_ERROR_KEYS[issue.code]!)
        : (issue.code ?? '');
    if (!issue.field) {
      lines.push(cause);
      continue;
    }
    const label = Object.prototype.hasOwnProperty.call(ISSUE_FIELD_KEYS, issue.field)
      ? t(ISSUE_FIELD_KEYS[issue.field]!)
      : issue.field;
    lines.push(cause === '' ? label : t('{champ} : {cause}', { champ: label, cause }));
  }
  if (lines.length === 0 && e.status === 400) lines.push(...serverMessageLines(e));
  return [...new Set(lines)].slice(0, MAX_ISSUE_LINES);
}

// ---------------------------------------------------------------------------
// Motif de suspension / réactivation et accord écrit
// ---------------------------------------------------------------------------

export const REASON_MIN = 3;
export const REASON_MAX = 1000;

export interface ReasonCheck {
  /** Motif rogné, tel qu'il sera envoyé. */
  value: string;
  length: number;
  /** Clé française de l'erreur, ou `null` si le motif est valide. */
  error: string | null;
}

/** Motif obligatoire : 3 à 1000 caractères une fois rogné (comme le serveur). */
export function validateReason(raw: string): ReasonCheck {
  const value = raw.trim();
  const length = value.length;
  if (length < REASON_MIN) return { value, length, error: 'Le motif doit contenir au moins 3 caractères.' };
  if (length > REASON_MAX) return { value, length, error: 'Le motif ne peut pas dépasser 1 000 caractères.' };
  return { value, length, error: null };
}

export const CONSENT_MIN = 10;
export const CONSENT_MAX = 300;

export interface ConsentCheck {
  value: string;
  length: number;
  error: string | null;
}

/** Référence de l'accord écrit du contact du tenant : 10 à 300 caractères, saisie libre. */
export function validateSupportConsent(raw: string): ConsentCheck {
  const value = raw.trim();
  const length = value.length;
  if (length < CONSENT_MIN) {
    return { value, length, error: 'La référence de l’accord écrit doit contenir au moins 10 caractères.' };
  }
  if (length > CONSENT_MAX) {
    return { value, length, error: 'La référence de l’accord écrit ne peut pas dépasser 300 caractères.' };
  }
  return { value, length, error: null };
}

// ---------------------------------------------------------------------------
// Formulaires : ouverture d'un tenant, identité, invitation, compte direct
// ---------------------------------------------------------------------------

const EMAIL_FORM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;
const SLUG_FORM = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
const COUNTRY_FORM = /^[A-Za-z]{2}$/;

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Fuseaux proposés (liste du moteur d'internationalisation ; `UTC` seul si indisponible). */
export function timeZoneOptions(): string[] {
  const fn = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
  let zones: string[] = [];
  try {
    zones = typeof fn === 'function' ? fn.call(Intl, 'timeZone') : [];
  } catch {
    zones = [];
  }
  return zones.includes('UTC') ? zones : ['UTC', ...zones];
}

/** Identifiant court proposé à partir du nom : minuscules, chiffres et tirets (63 caractères au plus). */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/g, '');
}

export type AdminMode = 'invitation' | 'direct';

export interface CreateTenantForm {
  name: string;
  slug: string;
  legalName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  country: string;
  locale: TenantLocale;
  timeZone: string;
  adminMode: AdminMode;
  adminName: string;
  adminEmail: string;
  adminLogin: string;
  adminFirstName: string;
  adminLastName: string;
}

export type CreateField = Exclude<keyof CreateTenantForm, 'adminMode' | 'locale'>;

export function emptyCreateForm(): CreateTenantForm {
  return {
    name: '',
    slug: '',
    legalName: '',
    contactEmail: '',
    contactPhone: '',
    address: '',
    country: '',
    locale: 'fr',
    timeZone: 'UTC',
    adminMode: 'invitation',
    adminName: '',
    adminEmail: '',
    adminLogin: '',
    adminFirstName: '',
    adminLastName: '',
  };
}

type Errors<K extends string> = Partial<Record<K, string>>;

function lengthError(value: string, min: number, max: number, minKey: string, maxKey: string): string | null {
  if (value.length < min) return minKey;
  if (value.length > max) return maxKey;
  return null;
}

/** Erreurs de saisie par champ (clés françaises) ; objet vide = formulaire valide. */
export function validateCreateForm(form: CreateTenantForm): Errors<CreateField> {
  const errors: Errors<CreateField> = {};
  const name = form.name.trim();
  const nameErr = lengthError(
    name,
    2,
    200,
    'Le nom doit contenir au moins 2 caractères.',
    'Le nom ne peut pas dépasser 200 caractères.',
  );
  if (nameErr) errors.name = nameErr;

  const slug = form.slug.trim().toLowerCase();
  if (slug === '') errors.slug = 'Saisissez l’identifiant court.';
  else if (!SLUG_FORM.test(slug)) {
    errors.slug = 'Identifiant court invalide : minuscules, chiffres et tirets, sans tiret au début ni à la fin.';
  }

  if (form.legalName.trim().length > 300) errors.legalName = 'La raison sociale ne peut pas dépasser 300 caractères.';
  const contactEmail = form.contactEmail.trim();
  if (contactEmail !== '' && (contactEmail.length > 200 || !EMAIL_FORM.test(contactEmail))) {
    errors.contactEmail = 'Cette adresse e-mail n’est pas valide.';
  }
  if (form.contactPhone.trim().length > 60) errors.contactPhone = 'Le téléphone ne peut pas dépasser 60 caractères.';
  if (form.address.trim().length > 500) errors.address = 'L’adresse ne peut pas dépasser 500 caractères.';
  const country = form.country.trim();
  if (country !== '' && !COUNTRY_FORM.test(country)) errors.country = 'Saisissez un code pays à deux lettres (ex. GN).';
  const zone = form.timeZone.trim();
  if (zone === '' || zone.length > 64 || !isValidTimeZone(zone)) errors.timeZone = 'Fuseau horaire inconnu.';

  if (form.adminMode === 'invitation') {
    const adminName = form.adminName.trim();
    if (adminName === '') errors.adminName = 'Saisissez le nom de la personne invitée.';
    else if (adminName.length > 101) errors.adminName = 'Le nom ne peut pas dépasser 101 caractères.';
    const email = form.adminEmail.trim();
    if (email === '') errors.adminEmail = 'Saisissez l’adresse e-mail de la personne invitée.';
    else if (email.length > 200 || !EMAIL_FORM.test(email)) errors.adminEmail = 'Cette adresse e-mail n’est pas valide.';
  } else {
    const loginErr = validateLogin(form.adminLogin);
    if (loginErr) errors.adminLogin = loginErr;
    const first = form.adminFirstName.trim();
    if (first === '') errors.adminFirstName = 'Saisissez le prénom.';
    else if (first.length > 50) errors.adminFirstName = 'Le prénom ne peut pas dépasser 50 caractères.';
    const last = form.adminLastName.trim();
    if (last === '') errors.adminLastName = 'Saisissez le nom de famille.';
    else if (last.length > 50) errors.adminLastName = 'Le nom de famille ne peut pas dépasser 50 caractères.';
  }
  return errors;
}

/** Identifiant libre d'un compte direct : 3 à 100 caractères, sans espace, jamais de la forme d'une adresse e-mail. */
export function validateLogin(raw: string): string | null {
  const login = raw.trim();
  if (login.length < 3) return 'L’identifiant doit contenir au moins 3 caractères.';
  if (login.length > 100) return 'L’identifiant ne peut pas dépasser 100 caractères.';
  if (/\s/.test(login) || ADDRESS_FORM.test(login)) {
    return 'L’identifiant ne doit ni contenir d’espace ni avoir la forme d’une adresse e-mail.';
  }
  return null;
}

/** Corps de `POST /platform/tenants` (champs facultatifs vides omis ; le serveur est strict sur les clés). */
export function buildCreateBody(form: CreateTenantForm): CreateTenantBody {
  const optional = (v: string): string | undefined => (v.trim() === '' ? undefined : v.trim());
  const firstAdmin: CreateTenantBody['firstAdmin'] =
    form.adminMode === 'invitation'
      ? { mode: 'invitation', name: form.adminName.trim(), email: form.adminEmail.trim().toLowerCase() }
      : {
          mode: 'direct',
          login: form.adminLogin.trim(),
          firstName: form.adminFirstName.trim(),
          lastName: form.adminLastName.trim(),
        };
  const body: CreateTenantBody = {
    name: form.name.trim(),
    slug: form.slug.trim().toLowerCase(),
    locale: form.locale,
    timeZone: form.timeZone.trim(),
    firstAdmin,
  };
  const legalName = optional(form.legalName);
  if (legalName) body.legalName = legalName;
  const contactEmail = optional(form.contactEmail);
  if (contactEmail) body.contactEmail = contactEmail.toLowerCase();
  const contactPhone = optional(form.contactPhone);
  if (contactPhone) body.contactPhone = contactPhone;
  const address = optional(form.address);
  if (address) body.address = address;
  const country = optional(form.country);
  if (country) body.country = country.toUpperCase();
  return body;
}

// --- identité d'un tenant (fiche) ---

export interface IdentityForm {
  name: string;
  legalName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  country: string;
  locale: TenantLocale;
  timeZone: string;
}

export type IdentityField = Exclude<keyof IdentityForm, 'locale'>;

export function identityFormOf(identity: TenantIdentity): IdentityForm {
  const locale = (TENANT_LOCALES as readonly string[]).includes(identity.locale)
    ? (identity.locale as TenantLocale)
    : 'fr';
  return {
    name: identity.name,
    legalName: identity.legalName ?? '',
    contactEmail: identity.contactEmail ?? '',
    contactPhone: identity.contactPhone ?? '',
    address: identity.address ?? '',
    country: identity.country ?? '',
    locale,
    timeZone: identity.timeZone,
  };
}

export function validateIdentityForm(form: IdentityForm): Errors<IdentityField> {
  const errors: Errors<IdentityField> = {};
  const nameErr = lengthError(
    form.name.trim(),
    2,
    200,
    'Le nom doit contenir au moins 2 caractères.',
    'Le nom ne peut pas dépasser 200 caractères.',
  );
  if (nameErr) errors.name = nameErr;
  if (form.legalName.trim().length > 300) errors.legalName = 'La raison sociale ne peut pas dépasser 300 caractères.';
  const email = form.contactEmail.trim();
  if (email !== '' && (email.length > 200 || !EMAIL_FORM.test(email))) {
    errors.contactEmail = 'Cette adresse e-mail n’est pas valide.';
  }
  if (form.contactPhone.trim().length > 60) errors.contactPhone = 'Le téléphone ne peut pas dépasser 60 caractères.';
  if (form.address.trim().length > 500) errors.address = 'L’adresse ne peut pas dépasser 500 caractères.';
  const country = form.country.trim();
  if (country !== '' && !COUNTRY_FORM.test(country)) errors.country = 'Saisissez un code pays à deux lettres (ex. GN).';
  const zone = form.timeZone.trim();
  if (zone === '' || zone.length > 64 || !isValidTimeZone(zone)) errors.timeZone = 'Fuseau horaire inconnu.';
  return errors;
}

/**
 * Corps de `PATCH /platform/tenants/:id` : uniquement les champs modifiés (le slug et l'état n'y
 * figurent jamais) ; un champ facultatif vidé part en `null`. `null` si rien n'a changé.
 */
export function buildUpdateBody(current: TenantIdentity, form: IdentityForm): TenantUpdateBody | null {
  const body: TenantUpdateBody = {};
  const name = form.name.trim();
  if (name !== current.name) body.name = name;
  const text = (key: 'legalName' | 'contactPhone' | 'address', next: string) => {
    const value = next.trim() === '' ? null : next.trim();
    if (value !== (current[key] ?? null)) body[key] = value;
  };
  text('legalName', form.legalName);
  text('contactPhone', form.contactPhone);
  text('address', form.address);
  const email = form.contactEmail.trim() === '' ? null : form.contactEmail.trim().toLowerCase();
  if (email !== (current.contactEmail ?? null)) body.contactEmail = email;
  const country = form.country.trim() === '' ? null : form.country.trim().toUpperCase();
  if (country !== (current.country ?? null)) body.country = country;
  if (form.locale !== current.locale) body.locale = form.locale;
  const zone = form.timeZone.trim();
  if (zone !== current.timeZone) body.timeZone = zone;
  return Object.keys(body).length === 0 ? null : body;
}

// --- invitations et compte direct ---

export type InviteMode = 'first' | 'support' | 'blocked';

export interface InviteAvailability {
  mode: InviteMode;
  /** Mode `support` sans adresse de contact : l'invitation est refusée tant qu'elle n'est pas renseignée. */
  contactMissing: boolean;
}

/**
 * Ce que le serveur accepte (règle du lot B) : tenant neuf (aucun membre) -> invitation du premier
 * administrateur ; tenant sans administrateur capable de se connecter -> invitation de dépannage
 * (accord écrit + adresse de contact) ; sinon l'invitation passe par l'administrateur du tenant.
 */
export function inviteAvailability(
  detail: Pick<TenantDetail, 'counters' | 'attention' | 'contactEmail'>,
): InviteAvailability {
  if (detail.counters.totalMembers === 0) return { mode: 'first', contactMissing: false };
  if (detail.attention.noLoginableAdmin) {
    return { mode: 'support', contactMissing: !detail.contactEmail };
  }
  return { mode: 'blocked', contactMissing: false };
}

/** Le compte direct (`first-admin`) n'est possible que pour un tenant sans aucun membre. */
export function canCreateDirectAdmin(detail: Pick<TenantDetail, 'counters'>): boolean {
  return detail.counters.totalMembers === 0;
}

export interface InviteForm {
  email: string;
  name: string;
  supportConsentRef: string;
}

export type InviteField = 'email' | 'name' | 'supportConsentRef';

export function validateInviteForm(form: InviteForm, mode: InviteMode): Errors<InviteField> {
  const errors: Errors<InviteField> = {};
  const email = form.email.trim();
  if (email === '') errors.email = 'Saisissez l’adresse e-mail de la personne invitée.';
  else if (email.length > 200 || !EMAIL_FORM.test(email)) errors.email = 'Cette adresse e-mail n’est pas valide.';
  if (form.name.trim().length > 101) errors.name = 'Le nom ne peut pas dépasser 101 caractères.';
  if (mode === 'support') {
    const consent = validateSupportConsent(form.supportConsentRef);
    if (consent.error) errors.supportConsentRef = consent.error;
  }
  return errors;
}

/** Corps de `POST :tenantId/invitations` ; l'accord écrit n'est envoyé que pour un dépannage. */
export function buildInviteBody(form: InviteForm, mode: InviteMode): InviteAdminBody {
  const body: InviteAdminBody = { email: form.email.trim().toLowerCase() };
  if (form.name.trim() !== '') body.name = form.name.trim();
  if (mode === 'support') body.supportConsentRef = form.supportConsentRef.trim();
  return body;
}

// ---------------------------------------------------------------------------
// Clé d'idempotence de l'ouverture d'un tenant
// ---------------------------------------------------------------------------

export interface IdempotencyState {
  key: string | null;
  /** Empreinte de la demande pour laquelle la clé a été générée. */
  fingerprint: string | null;
}

export const EMPTY_IDEMPOTENCY: IdempotencyState = { key: null, fingerprint: null };

/** Empreinte stable d'une demande (le corps est construit avec des clés dans un ordre fixe). */
export function fingerprintOf(body: unknown): string {
  return JSON.stringify(body);
}

/**
 * Clé à envoyer pour cette demande : la MÊME pour une nouvelle tentative de la même demande
 * (réseau coupé, réponse perdue) ; une NOUVELLE dès que la demande change.
 */
export function keyForAttempt(
  state: IdempotencyState,
  body: unknown,
  generate: () => string,
): { state: IdempotencyState; key: string } {
  const fingerprint = fingerprintOf(body);
  if (state.key !== null && state.fingerprint === fingerprint) return { state, key: state.key };
  const key = generate();
  return { state: { key, fingerprint }, key };
}

/** Nouvelle clé d'idempotence (UUID v4) ; repli sur `getRandomValues` hors contexte sécurisé. */
export function newIdempotencyKey(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === 'function') c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Après un succès, la clé est abandonnée : la demande suivante repart d'une clé neuve. */
export function afterCreateSuccess(): IdempotencyState {
  return EMPTY_IDEMPOTENCY;
}

/** Après un échec : seule une clé déclarée déjà utilisée par un autre tenant est abandonnée. */
export function afterCreateFailure(state: IdempotencyState, e: unknown): IdempotencyState {
  return e instanceof ApiError && e.code === 'CREATION_KEY_REUSED' ? EMPTY_IDEMPOTENCY : state;
}

// ---------------------------------------------------------------------------
// Mot de passe provisoire : montré UNE seule fois
// ---------------------------------------------------------------------------

export interface PasswordReveal {
  /** Mot de passe en clair, présent seulement tant que la fenêtre dédiée est ouverte. */
  password: string | null;
  login: string | null;
  /** « J'ai noté le mot de passe ». */
  acknowledged: boolean;
}

export const CLOSED_REVEAL: PasswordReveal = { password: null, login: null, acknowledged: false };

export function openReveal(password: string, login: string | null): PasswordReveal {
  return { password, login, acknowledged: false };
}

export function acknowledgeReveal(state: PasswordReveal, acknowledged: boolean): PasswordReveal {
  return state.password === null ? state : { ...state, acknowledged };
}

/** La fenêtre ne se ferme qu'après la confirmation « j'ai noté le mot de passe ». */
export function canCloseReveal(state: PasswordReveal): boolean {
  return state.password === null || state.acknowledged;
}

/** Fermeture : le mot de passe disparaît de l'état (jamais conservé au-delà de la fenêtre). */
export function closeReveal(state: PasswordReveal): PasswordReveal {
  return canCloseReveal(state) ? CLOSED_REVEAL : state;
}

export interface CreateTenantSummary {
  tenantId: number;
  slug: string;
  name: string;
  replayed: boolean;
  admin:
    | { mode: 'invitation'; deliveryStatus: 'sent' | 'not_sent' }
    | { mode: 'direct'; login: string }
    | null;
}

/** Sépare la réponse d'ouverture : le résumé (sans mot de passe) d'un côté, le mot de passe de l'autre. */
export function splitCreateResult(result: CreateTenantResult): {
  summary: CreateTenantSummary;
  password: string | null;
} {
  const outcome = result.firstAdmin;
  let admin: CreateTenantSummary['admin'] = null;
  let password: string | null = null;
  if (outcome?.mode === 'invitation') admin = { mode: 'invitation', deliveryStatus: outcome.deliveryStatus };
  else if (outcome?.mode === 'direct') {
    admin = { mode: 'direct', login: outcome.login };
    password = outcome.provisionalPassword || null;
  }
  return {
    summary: {
      tenantId: result.tenantId,
      slug: result.slug,
      name: result.name,
      replayed: result.replayed === true,
      admin,
    },
    password,
  };
}

/** Sépare la réponse de `first-admin` : l'identifiant d'un côté, le mot de passe de l'autre. */
export function splitDirectAdminResult(result: DirectAdminResult): { login: string; password: string | null } {
  return { login: result.login, password: result.provisionalPassword || null };
}

// ---------------------------------------------------------------------------
// Affichage : états, attention, notes, historique
// ---------------------------------------------------------------------------

export type StatusTone = 'success' | 'warning' | 'neutral';

/** État d'un tenant : teinte et clé française du libellé. */
export function tenantStatusMark(status: string): { tone: StatusTone; label: string } {
  if (status === 'active') return { tone: 'success', label: 'Actif' };
  if (status === 'suspended') return { tone: 'warning', label: 'Suspendu' };
  return { tone: 'neutral', label: status };
}

/** Motifs du drapeau « attention » (clés françaises), dans l'ordre d'affichage. */
export function attentionKeys(attention: { noLoginableAdmin: boolean; neverUsed: boolean }): string[] {
  const keys: string[] = [];
  if (attention.noLoginableAdmin) keys.push('Aucun administrateur ne peut se connecter.');
  if (attention.neverUsed) keys.push('Jamais utilisé : aucun collaborateur n’a été rattaché.');
  return keys;
}

/** Libellé (clé française) d'une entrée de l'historique des suspensions. */
export function suspensionActionKey(action: string): string {
  if (action === 'suspend') return 'Suspension';
  if (action === 'reactivate') return 'Réactivation';
  return action;
}

const NOTE_KEY = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

/**
 * Valeurs numériques des détails d'une note `tenant.inbound_*` : seuls des compteurs sont montrés,
 * jamais un texte libre (aucune donnée métier du tenant n'est affichée).
 */
export function noteCounters(details: unknown): { key: string; value: number }[] {
  if (typeof details !== 'object' || details === null || Array.isArray(details)) return [];
  const out: { key: string; value: number }[] = [];
  for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
    if (NOTE_KEY.test(key) && typeof value === 'number' && Number.isFinite(value)) out.push({ key, value });
    if (out.length >= 10) break;
  }
  return out;
}

/**
 * Carte « Administrateurs et invitations » : une lecture en échec sans donnée déjà affichée n'est
 * jamais montrée comme une liste vide (`failed`) ; avec des données, elles restent (`stale`).
 */
export function adminsCardView(failed: boolean, loaded: boolean): 'loading' | 'failed' | 'stale' | 'ready' {
  if (!loaded) return failed ? 'failed' : 'loading';
  return failed ? 'stale' : 'ready';
}

/** Copie dans le presse-papiers ; `false` s'il est absent (page non sécurisée) ou refuse. */
export async function copyText(
  text: string,
  clipboard: { writeText: (value: string) => Promise<void> } | undefined,
): Promise<boolean> {
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Page d'une liste vide après suppression ou changement de filtre : borne dans [1, dernière page]. */
export function clampPage(page: number, total: number, pageSize: number): number {
  const last = Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
  return Math.min(Math.max(1, Math.trunc(page) || 1), last);
}

/** Texte de la colonne « Dernière activité » : la date (formatée par l'appelant) ou « Aucune ». */
export function lastActivityText(
  value: string | null | undefined,
  formatDate: (v: string) => string,
  none: string,
): string {
  return value ? formatDate(value) : none;
}
