/**
 * Comptes et liens d'e-mail côté web : invitation, réinitialisation du mot de passe, preuve
 * d'adresse, identité du profil. Un seul module pour les appels (routes PUBLIQUES par
 * `publicJson`, routes de la personne connectée par `apiJson`, appels « à jeton explicite » du
 * parcours d'invitation) et pour les règles pures partagées par les écrans (mot de passe,
 * messages par `errorCode`, forme de l'identifiant).
 *
 * Aucun texte du serveur n'est affiché : chaque erreur passe par un `errorCode` ou un statut,
 * traduit par `t()`. Un lien invalide, inconnu, expiré, révoqué ou déjà utilisé donne le MÊME
 * message : rien ne distingue ces causes à l'écran.
 */
import {
  ApiError,
  API_BASE,
  apiErrorFromResponse,
  apiJson,
  authHeaders,
  loginErrorMessage,
  retryAfterSeconds,
  waitText,
} from './api';
import type { MyProfile } from './auth';
import { publicJson } from './public-api';
import type { TFunction, TnFunction } from '../i18n/types';

// ---------------------------------------------------------------------------
// Mot de passe : mêmes règles que les DTO de l'API
// ---------------------------------------------------------------------------

/** Longueur minimale (`MIN_PASSWORD_LENGTH`, `login.dto.ts`). */
export const MIN_PASSWORD_LENGTH = 6;
/** Longueur maximale à l'acceptation d'une invitation (`acceptInvitationSchema`). */
export const MAX_PASSWORD_LENGTH = 128;

export type PasswordIssue = 'empty' | 'short' | 'long' | 'edgeSpace' | 'mismatch';

/**
 * Premier défaut d'un nouveau mot de passe et de sa confirmation, ou `null`. Les espaces de
 * début ou de fin sont refusés : l'écran de connexion les retire à la saisie, un tel mot de
 * passe ne pourrait plus servir ensuite.
 */
export function passwordIssue(password: string, confirmation: string): PasswordIssue | null {
  if (password === '') return 'empty';
  if (password !== password.trim()) return 'edgeSpace';
  if (password.length < MIN_PASSWORD_LENGTH) return 'short';
  if (password.length > MAX_PASSWORD_LENGTH) return 'long';
  if (confirmation !== password) return 'mismatch';
  return null;
}

export function passwordIssueMessage(issue: PasswordIssue, t: TFunction): string {
  switch (issue) {
    case 'empty':
      return t('Le mot de passe est obligatoire.');
    case 'short':
      return t('Le mot de passe doit faire au moins {min} caractères', { min: MIN_PASSWORD_LENGTH });
    case 'long':
      return t('Le mot de passe ne peut pas dépasser {max} caractères.', { max: MAX_PASSWORD_LENGTH });
    case 'edgeSpace':
      return t('Le mot de passe ne doit ni commencer ni finir par un espace.');
    case 'mismatch':
      return t('Les deux saisies diffèrent');
  }
}

/**
 * Message d'un nouveau mot de passe saisi seul (première connexion, « Mon profil »), ou `null` : les
 * règles sont celles de `passwordIssue`. Un champ vide relève de la règle `required` ; le maximum ne
 * vaut qu'à l'acceptation d'une invitation. `provisional` : le mot de passe provisoire ne peut pas
 * être reconduit (H29).
 */
export function newPasswordError(
  password: string | null | undefined,
  t: TFunction,
  opts: { provisional?: string } = {},
): string | null {
  if (!password) return null;
  const issue = passwordIssue(password, password);
  if (issue && issue !== 'long') return passwordIssueMessage(issue, t);
  if (opts.provisional !== undefined && password === opts.provisional) {
    return t('Choisissez un mot de passe différent du mot de passe provisoire.');
  }
  return null;
}

// ---------------------------------------------------------------------------
// Forme de l'identifiant
// ---------------------------------------------------------------------------

/** Même forme que `ADDRESS_FORM` de l'API : un identifiant qui ressemble à `x@y` est une adresse. */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

export function isAddressIdentifier(username: string | null | undefined): boolean {
  return typeof username === 'string' && ADDRESS_FORM.test(username.trim());
}

/** Adresse saisie : forme minimale `x@y.z`, sans espace (le serveur reste seul juge). */
export function isPlausibleEmail(value: string): boolean {
  const v = value.trim();
  return v.length > 0 && v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

// ---------------------------------------------------------------------------
// Appels
// ---------------------------------------------------------------------------

export interface InvitationInspection {
  tenantName: string;
  email: string;
  accountExists: boolean;
  expiresAt: string;
}

export const inspectInvitation = (token: string) =>
  publicJson<InvitationInspection>('/auth/invitations/inspect', { method: 'POST', body: { token } });

/** Création du compte par l'invitation : même réponse que `POST /auth/login`. */
export const acceptInvitationNewAccount = (input: {
  token: string;
  firstName: string;
  lastName: string;
  password: string;
}) => publicJson<unknown>('/auth/invitations/accept', { method: 'POST', body: input });

/** Connexion du parcours « compte existant » : réponse brute à classer par `classifyLogin`. */
export const loginForInvitation = (username: string, password: string) =>
  publicJson<unknown>('/auth/login', { method: 'POST', body: { username, password } });

/**
 * Appel authentifié par un jeton PASSÉ EN ARGUMENT (jeton de tenant ou de sélection obtenu à
 * l'instant) : ce jeton n'est pas encore la session du navigateur, il n'est donc pas lu du
 * stockage. Un 401 ne ferme que la session qui l'a émis (aucune ici).
 */
async function bearerJson<T>(path: string, bearer: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(bearer) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) throw await apiErrorFromResponse(res, bearer);
  return (await res.json()) as T;
}

export interface JoinedTenant {
  tenantId: number;
  name: string;
  slug: string;
}

export const acceptInvitationAuthenticated = (bearer: string, token: string) =>
  bearerJson<{ joined: boolean; tenant: JoinedTenant }>('/invitations/accept-authenticated', bearer, { token });

/** Réponse identique à une connexion à un seul tenant. */
export const switchTenantWith = (bearer: string, tenantId: number) =>
  bearerJson<unknown>('/auth/switch-tenant', bearer, { tenantId });

export const inspectPasswordReset = (token: string) =>
  publicJson<{ valid: boolean }>('/auth/password-reset/inspect', { method: 'POST', body: { token } });

export const confirmPasswordReset = (token: string, newPassword: string) =>
  publicJson<{ reset: boolean }>('/auth/password-reset/confirm', { method: 'POST', body: { token, newPassword } });

export const confirmEmailProof = (token: string) =>
  publicJson<{ confirmed: boolean }>('/auth/email-proof/confirm', { method: 'POST', body: { token } });

export const requestEmailProof = (email: string, currentPassword: string) =>
  apiJson<{ requested: boolean }>('/account/email-proof/request', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), currentPassword }),
  });

export const updateMyIdentity = (firstName: string, lastName: string) =>
  apiJson<{ firstName: string; lastName: string; fullName: string }>('/account/identity', {
    method: 'PATCH',
    body: JSON.stringify({ firstName: firstName.trim(), lastName: lastName.trim() }),
  });

/** Ce que `GET /auth/profile` ajoute à `MyProfile` côté multi-tenant (organisation courante). */
export interface ProfileTenant {
  tenant?: { tenantId: number; name: string; slug: string } | null;
}

/** Fiche du profil avec l'organisation courante (même route que `getMyProfile`). */
export const getMyProfileWithTenant = () => apiJson<MyProfile & ProfileTenant>('/auth/profile');

// ---------------------------------------------------------------------------
// Organisations du compte : sélecteur et avis de suspension
// ---------------------------------------------------------------------------

/**
 * Ce que montre le sélecteur d'organisation. Une lecture en échec n'est pas « un seul
 * rattachement » : le nom courant reste affiché, avec de quoi réessayer.
 */
export function switcherView(
  data: { multiTenant?: boolean } | null,
  failed: boolean,
): 'failed' | 'hidden' | 'loading' | 'ready' {
  if (data) return data.multiTenant ? 'ready' : 'hidden';
  return failed ? 'failed' : 'loading';
}

/**
 * Avis de suspension après une lecture (lecture unique) : une seconde lecture vide (double effet
 * du mode strict) ne retire pas les noms déjà lus.
 */
export function noticeAfterTake(previous: string[], taken: string[]): string[] {
  return taken.length > 0 ? taken : previous;
}

// ---------------------------------------------------------------------------
// Messages d'erreur par errorCode
// ---------------------------------------------------------------------------

/** Lien d'e-mail inutilisable : une seule phrase pour toutes les causes. */
export const LINK_UNUSABLE_MESSAGE = 'Ce lien n’est plus valable. Demandez-en un nouveau à votre administrateur.';
export const RESET_LINK_UNUSABLE_MESSAGE = 'Ce lien n’est plus valable. Demandez une nouvelle réinitialisation.';
export const EMAIL_LINK_UNUSABLE_MESSAGE =
  'Cette adresse n’a pas pu être confirmée. Demandez un nouveau lien depuis votre profil.';

/** Erreurs de l'invitation : `errorCode` -> clé française. */
export const INVITATION_ERROR_KEYS: Readonly<Record<string, string>> = {
  INVITATION_INVALID: LINK_UNUSABLE_MESSAGE,
  ACCOUNT_EXISTS: 'Un compte existe déjà pour cette adresse. Connectez-vous pour accepter l’invitation.',
  IDENTIFIER_UNAVAILABLE:
    'Cet identifiant est indisponible. Contactez votre administrateur de l’organisation.',
  ALREADY_MEMBER: 'Ce compte est déjà membre de cette organisation.',
  INVITATION_NOT_FOR_ACCOUNT:
    'Cette invitation n’est pas destinée à ce compte. Connectez-vous avec le compte de l’adresse invitée.',
  TENANT_SUSPENDED: 'Cette organisation est suspendue pour le moment.',
  NO_TENANT_ACCESS: 'Ce compte n’a accès à aucune organisation pour le moment.',
};

/** Message d'écran d'une erreur du parcours d'invitation (connexion incluse, 429 avec délai). */
export function invitationErrorMessage(e: unknown, t: TFunction, tn: TnFunction, now: number = Date.now()): string {
  if (e instanceof ApiError) {
    if (e.code && Object.prototype.hasOwnProperty.call(INVITATION_ERROR_KEYS, e.code)) {
      return t(INVITATION_ERROR_KEYS[e.code]!);
    }
    if (e.status === 410) return t(LINK_UNUSABLE_MESSAGE);
    if (e.status === 429) return waitMessage(e, t, tn, now);
    if (e.status === 0) return t('Le serveur est injoignable. Vérifiez votre connexion.');
    if (e.status >= 500) return t('Le service ne répond pas. Réessayez dans un instant.');
  }
  return t('L’opération a échoué. Réessayez.');
}

/** Message de la connexion inline (identifiants refusés, trop d'essais, panne). */
export function inlineLoginErrorMessage(e: unknown, t: TFunction, tn: TnFunction, now: number = Date.now()): string {
  if (e instanceof ApiError) {
    if (e.code && Object.prototype.hasOwnProperty.call(INVITATION_ERROR_KEYS, e.code)) {
      return t(INVITATION_ERROR_KEYS[e.code]!);
    }
    return loginErrorMessage(e.status, e.retryAfter, now, t, tn);
  }
  return loginErrorMessage(0, null, now, t, tn);
}

/** Délai d'attente d'un 429 (`Retry-After`), en phrase ; phrase sans délai si l'en-tête manque. */
export function waitMessage(e: ApiError, t: TFunction, tn: TnFunction, now: number = Date.now()): string {
  const seconds = retryAfterSeconds(e.retryAfter, now);
  return seconds === null
    ? t('Trop d’essais. Patientez quelques minutes puis réessayez.')
    : t('Trop d’essais. Réessayez dans {delai}.', { delai: waitText(seconds, t, tn) });
}

/** Erreurs de l'écran de réinitialisation : le lien inutilisable est un 410, quelle qu'en soit la cause. */
export function resetErrorMessage(e: unknown, t: TFunction, tn: TnFunction, now: number = Date.now()): string {
  if (e instanceof ApiError) {
    if (e.status === 410) return t(RESET_LINK_UNUSABLE_MESSAGE);
    if (e.status === 429) return waitMessage(e, t, tn, now);
    if (e.status === 0) return t('Le serveur est injoignable. Vérifiez votre connexion.');
    if (e.status >= 500) return t('Le service ne répond pas. Réessayez dans un instant.');
    if (e.status === 400) return t('Le mot de passe est refusé. Choisissez-en un autre.');
  }
  return t('L’opération a échoué. Réessayez.');
}

/** Erreurs de la preuve d'adresse demandée depuis le profil. */
export function emailProofErrorMessage(e: unknown, t: TFunction, tn: TnFunction, now: number = Date.now()): string {
  if (e instanceof ApiError) {
    if (e.status === 429) return waitMessage(e, t, tn, now);
    if (e.status === 400) {
      // Le serveur ne détaille pas la cause : mot de passe actuel faux ou adresse déjà confirmée.
      return t('Vérifiez le mot de passe actuel et l’adresse saisie, puis réessayez.');
    }
    if (e.status === 0) return t('Le serveur est injoignable. Vérifiez votre connexion.');
    if (e.status >= 500) return t('Le service ne répond pas. Réessayez dans un instant.');
  }
  return t('L’opération a échoué. Réessayez.');
}

/** Le serveur refuse la modification du nom pour ce compte. */
export function isIdentityNotEditable(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403 && e.code === 'IDENTITY_NOT_EDITABLE';
}

export function identityErrorMessage(e: unknown, t: TFunction): string {
  if (e instanceof ApiError) {
    if (e.status === 0) return t('Le serveur est injoignable. Vérifiez votre connexion.');
    if (e.status >= 500) return t('Le service ne répond pas. Réessayez dans un instant.');
    if (e.status === 400) return t('Le prénom et le nom doivent faire entre 1 et 50 caractères.');
  }
  return t('Modification impossible.');
}

// ---------------------------------------------------------------------------
// Lecture du jeton du lien, anti-double appel
// ---------------------------------------------------------------------------

/** Longueur maximale acceptée pour un jeton de lien (au-delà : traité comme absent). */
const MAX_LINK_TOKEN_LENGTH = 512;

/**
 * Jeton du lien (`?token=…`) ; `null` s'il est absent, vide ou démesuré. Aucune autre
 * information n'est tirée de la chaîne de requête.
 */
export function tokenFromSearch(search: string | null | undefined): string | null {
  if (!search) return null;
  const value = new URLSearchParams(search).get('token')?.trim() ?? '';
  return value !== '' && value.length <= MAX_LINK_TOKEN_LENGTH ? value : null;
}

/** Partie de `window` utilisée pour lire puis effacer le jeton du lien (injectable en test). */
export interface LinkWindow {
  location: { pathname: string; search: string };
  history: { replaceState: (data: unknown, unused: string, url?: string | null) => void };
}

/**
 * Lit le jeton de `?token=` puis REMPLACE l'adresse affichée par le chemin nu : le jeton ne reste ni
 * dans la barre d'adresse, ni dans l'historique, ni dans un en-tête Referer. Le jeton lu est gardé
 * en mémoire par l'appelant.
 */
export function takeLinkToken(win: LinkWindow): string | null {
  const value = tokenFromSearch(win.location.search);
  try {
    win.history.replaceState(null, '', win.location.pathname);
  } catch {
    /* historique indisponible */
  }
  return value;
}

/**
 * Garde « une seule fois » : le mode strict de React exécute deux fois un effet au montage, et
 * un lien de confirmation ne doit pas être consommé deux fois. `run` appelle `fn` au premier
 * passage seulement et rend `true` ; les suivants ne font rien et rendent `false`.
 */
export function createOnceGuard(): <T>(fn: () => T) => boolean {
  let done = false;
  return (fn) => {
    if (done) return false;
    done = true;
    fn();
    return true;
  };
}
