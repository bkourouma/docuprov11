/**
 * Logique pure de l'écran « Accepter une invitation » : états déduits des réponses de l'API,
 * décision de stockage de la session après acceptation, validation du formulaire. Sans React.
 */
import { ApiError } from '../lib/api';
import {
  isPlausibleEmail,
  passwordIssue,
  passwordIssueMessage,
  type InvitationInspection,
} from '../lib/account-api';
import { decideAfterLogin } from '../lib/login-flow';
import { classifyLogin } from '../lib/tenancy-auth';
import { entryStep } from '../login/first-login';
import type { TFunction } from '../i18n/types';

/** Durée d'affichage de l'avis d'arrivée d'un nouveau compte, avant la redirection. */
export const NEW_ACCOUNT_REDIRECT_DELAY_MS = 8000;

/** Où va la personne une fois la session ouverte : la racine choisit la première page autorisée. */
export const AFTER_ACCEPT_PATH = '/';

export type InvitationState =
  | { kind: 'loading' }
  /** Jeton absent, inconnu, expiré, révoqué, déjà utilisé, ou refus 4xx : un seul état, sans cause. */
  | { kind: 'invalid' }
  /** Le service ne répond pas (réseau, 5xx, 429) : on peut réessayer le même lien. */
  | { kind: 'unavailable' }
  | { kind: 'new'; info: InvitationInspection }
  | { kind: 'existing'; info: InvitationInspection };

function isInspection(raw: unknown): raw is InvitationInspection {
  if (typeof raw !== 'object' || raw === null) return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.tenantName === 'string' &&
    typeof r.email === 'string' &&
    typeof r.accountExists === 'boolean' &&
    r.tenantName !== ''
  );
}

/** État déduit d'une réponse 2xx de `inspect` ; une forme inattendue est « invalide ». */
export function stateFromInspection(raw: unknown): InvitationState {
  if (!isInspection(raw)) return { kind: 'invalid' };
  return raw.accountExists ? { kind: 'existing', info: raw } : { kind: 'new', info: raw };
}

/** État déduit d'une erreur de `inspect` : seule une panne laisse réessayer, tout refus est « invalide ». */
export function stateFromInspectionError(e: unknown): InvitationState {
  if (e instanceof ApiError && (e.status === 0 || e.status === 429 || e.status >= 500)) {
    return { kind: 'unavailable' };
  }
  return { kind: 'invalid' };
}

/** Suite d'une erreur à la création du compte (nouveau compte). */
export type NewAccountFailure =
  /** Un compte existe maintenant pour cette adresse : bascule sur « se connecter ». */
  | { kind: 'switch-existing' }
  /** Le lien n'est plus utilisable. */
  | { kind: 'invalid' }
  /** Message à afficher sur le formulaire. */
  | { kind: 'error' };

export function newAccountFailure(e: unknown): NewAccountFailure {
  if (e instanceof ApiError) {
    if (e.status === 409 && e.code === 'ACCOUNT_EXISTS') return { kind: 'switch-existing' };
    if (e.status === 410) return { kind: 'invalid' };
  }
  return { kind: 'error' };
}

/** Suite d'une erreur de l'acceptation par un compte existant. */
export function existingAccountFailure(e: unknown): { kind: 'invalid' } | { kind: 'error' } {
  return e instanceof ApiError && e.status === 410 ? { kind: 'invalid' } : { kind: 'error' };
}

/** Décision de stockage de la session après la création du compte ou le changement de tenant. */
export type SessionDecision =
  | { action: 'open'; token: string; canOpenPlatform: boolean }
  /** Réponse inattendue : aucun jeton posé à l'aveugle, la personne se connecte normalement. */
  | { action: 'login' };

/**
 * Seul un jeton de TENANT ouvre la session de l'invité. Une sélection de tenant ou un jeton
 * d'exploitant n'est jamais posé ici : il n'a pas de sens pour l'arrivée par une invitation.
 */
export function sessionDecision(raw: unknown): SessionDecision {
  const c = classifyLogin(raw);
  if (c.kind !== 'tenant') return { action: 'login' };
  return { action: 'open', token: c.data.accessToken, canOpenPlatform: c.data.canOpenPlatform === true };
}

export type JoinedDecision =
  | SessionDecision
  /** Mot de passe provisoire : à changer avant de poser la session ; jeton gardé en mémoire. */
  | { action: 'change-password'; token: string; canOpenPlatform: boolean };

/**
 * Suite d'un rattachement, d'après la connexion inline puis la bascule vers l'organisation rejointe :
 * l'une ou l'autre réponse signale un mot de passe provisoire, et la règle d'entrée est celle de la
 * connexion (`entryStep`).
 */
export function joinedDecision(rawLogin: unknown, rawSwitch: unknown): JoinedDecision {
  const login = decideAfterLogin(rawLogin);
  const entry = decideAfterLogin(rawSwitch);
  const session = sessionDecision(rawSwitch);
  if (session.action !== 'open' || entry.kind !== 'enter') return session;
  const canOpenPlatform = session.canOpenPlatform || ('canOpenPlatform' in login && login.canOpenPlatform);
  const provisional = (login.kind === 'enter' || login.kind === 'select') && login.mustChangePwd === true;
  const step = entryStep(provisional ? { ...entry, mustChangePwd: true } : entry);
  return { action: step, token: session.token, canOpenPlatform };
}

/** Jeton à présenter à `accept-authenticated` après la connexion inline (tenant OU sélection). */
export type ExistingLoginStep =
  | { kind: 'bearer'; token: string; selection: boolean; canOpenPlatform: boolean }
  | { kind: 'refused' };

export function existingLoginStep(raw: unknown): ExistingLoginStep {
  const c = classifyLogin(raw);
  if (c.kind === 'tenant') {
    return { kind: 'bearer', token: c.data.accessToken, selection: false, canOpenPlatform: c.data.canOpenPlatform === true };
  }
  if (c.kind === 'selection') {
    return { kind: 'bearer', token: c.data.selectionToken, selection: true, canOpenPlatform: c.data.canOpenPlatform === true };
  }
  // Jeton d'exploitant ou réponse inattendue : ce parcours n'a pas de sens, aucun jeton conservé.
  return { kind: 'refused' };
}

export interface NewAccountValues {
  firstName: string;
  lastName: string;
  password: string;
  confirmation: string;
}

export type NewAccountErrors = Partial<Record<'firstName' | 'lastName' | 'password' | 'confirmation', string>>;

const NAME_MAX = 50;

/** Validation du formulaire de nouveau compte : mêmes bornes que `acceptInvitationSchema`. */
export function validateNewAccount(v: NewAccountValues, t: TFunction): NewAccountErrors {
  const errors: NewAccountErrors = {};
  const first = v.firstName.trim();
  const last = v.lastName.trim();
  if (first === '') errors.firstName = t('Le prénom est obligatoire.');
  else if (first.length > NAME_MAX) errors.firstName = t('Le prénom ne peut pas dépasser {max} caractères.', { max: NAME_MAX });
  if (last === '') errors.lastName = t('Le nom est obligatoire.');
  else if (last.length > NAME_MAX) errors.lastName = t('Le nom ne peut pas dépasser {max} caractères.', { max: NAME_MAX });
  const issue = passwordIssue(v.password, v.confirmation);
  if (issue === 'mismatch') errors.confirmation = passwordIssueMessage(issue, t);
  else if (issue) errors.password = passwordIssueMessage(issue, t);
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.keys(errors).length > 0;
}

/** Identifiants de la connexion inline : les deux champs sont requis. */
export function validateInlineLogin(
  v: { username: string; password: string },
  t: TFunction,
): Partial<Record<'username' | 'password', string>> {
  const errors: Partial<Record<'username' | 'password', string>> = {};
  if (v.username.trim() === '') errors.username = t('Saisissez votre nom d’utilisateur.');
  if (v.password.trim() === '') errors.password = t('Saisissez votre mot de passe.');
  return errors;
}

/** Pré-remplissage du champ identifiant : l'adresse invitée si elle a la forme d'une adresse. */
export function suggestedUsername(info: Pick<InvitationInspection, 'email'>): string {
  return isPlausibleEmail(info.email) ? info.email : '';
}
