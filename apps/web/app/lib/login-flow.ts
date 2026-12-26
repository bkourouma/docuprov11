/**
 * Flux de connexion multi-tenant : décision à prendre après `POST /auth/login` (ou une
 * invitation acceptée), expiration du jeton de sélection, avis de suspension. Logique pure : sans
 * React ni Next.
 *
 * Choix d'affichage (FR-064) : un compte qui a un tenant actif et un tenant suspendu ENTRE dans
 * l'actif, et le message de suspension est affiché UNE fois dans la coque (en-tête de la page) :
 * l'avis est déposé dans `sessionStorage` APRÈS `openSession` (qui purge), puis lu et retiré au
 * premier affichage de la coque. Tous les tenants suspendus : le serveur refuse (403
 * TENANT_SUSPENDED), l'écran de connexion affiche le message, sans entrée.
 */

import {
  classifyLogin,
  suspendedOf,
  type PlatformSessionResponse,
  type SuspendedTenant,
  type TenantChoice,
} from './tenancy-auth';
import { postLoginPath } from './session';
import { openSession } from './tenant-session';

export type LoginDecision =
  /** Session de tenant : poser le jeton puis entrer. */
  | {
      kind: 'enter';
      token: string;
      canOpenPlatform: boolean;
      suspended: SuspendedTenant[];
      /** Mot de passe provisoire : à changer avant d'ouvrir la session (absent sinon). */
      mustChangePwd?: true;
    }
  /** Plusieurs tenants actifs : étape de sélection (jeton de sélection gardé en mémoire). */
  | {
      kind: 'select';
      selectionToken: string;
      tenants: TenantChoice[];
      suspended: SuspendedTenant[];
      canOpenPlatform: boolean;
      recommendedTenantId: number;
      mustChangePwd?: true;
    }
  /** Session d'exploitant : poser le jeton puis entrer dans /platform. */
  | { kind: 'platform'; token: string; mustChangePwd: boolean }
  | { kind: 'invalid' };

/** Tenant à mettre en avant : le plus récemment utilisé, sinon le premier de la liste. */
export function recommendedTenant(tenants: readonly TenantChoice[]): TenantChoice | null {
  let best: TenantChoice | null = null;
  let bestTime = -Infinity;
  for (const t of tenants) {
    const time = t.lastUsedAt ? Date.parse(t.lastUsedAt) : NaN;
    if (Number.isFinite(time) && time > bestTime) {
      best = t;
      bestTime = time;
    }
  }
  return best ?? tenants[0] ?? null;
}

/** Décide de la suite d'une réponse de connexion (jamais de jeton posé sur une forme inattendue). */
export function decideAfterLogin(raw: unknown): LoginDecision {
  const c = classifyLogin(raw);
  switch (c.kind) {
    case 'tenant':
      return {
        kind: 'enter',
        token: c.data.accessToken,
        canOpenPlatform: c.data.canOpenPlatform === true,
        suspended: suspendedOf(c.data),
        ...(c.data.mustChangePwd === true ? { mustChangePwd: true as const } : {}),
      };
    case 'selection':
      return {
        kind: 'select',
        selectionToken: c.data.selectionToken,
        tenants: c.data.tenants,
        suspended: suspendedOf(c.data),
        canOpenPlatform: c.data.canOpenPlatform === true,
        recommendedTenantId: recommendedTenant(c.data.tenants)?.tenantId ?? c.data.tenants[0]!.tenantId,
        ...(c.data.mustChangePwd === true ? { mustChangePwd: true as const } : {}),
      };
    case 'platform':
      return {
        kind: 'platform',
        token: (c.data as PlatformSessionResponse).accessToken,
        mustChangePwd: (c.data as PlatformSessionResponse).mustChangePwd === true,
      };
    default:
      return { kind: 'invalid' };
  }
}

/** Chemin où entrer pour une décision d'entrée (`null` : pas d'entrée, étape de sélection ou refus). */
export function destinationAfterLogin(decision: LoginDecision, search: string): string | null {
  if (decision.kind === 'enter') return postLoginPath(search);
  if (decision.kind === 'platform') return '/platform';
  return null;
}

/** Destination après un changement de tenant en cours de session : toujours l'accueil. */
export const AFTER_SWITCH_PATH = '/';

/**
 * Pose la session d'une décision d'entrée : `openSession` PURGE d'abord tout l'état de la session
 * précédente (autre tenant, autre compte) puis pose le jeton ; l'avis de suspension est déposé
 * ensuite. Rend le chemin où naviguer PAR DOCUMENT (`reloadInto`), ou `null` si la décision n'ouvre
 * pas de session (sélection, refus).
 *
 * @param path destination imposée (changement de tenant : tableau de bord) ; sinon `?next=` / défaut.
 */
export function startSession(decision: LoginDecision, search: string, path?: string): string | null {
  if (decision.kind === 'enter') {
    openSession(decision.token, { canOpenPlatform: decision.canOpenPlatform });
    storeSuspensionNotice(decision.suspended);
    return path ?? destinationAfterLogin(decision, search);
  }
  if (decision.kind === 'platform') {
    openSession(decision.token, { operatorMustChangePwd: decision.mustChangePwd });
    return '/platform';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Jeton de sélection : 5 minutes, gardé en mémoire React, jamais dans `token`.
// ---------------------------------------------------------------------------

/** Durée de vie du jeton de sélection côté serveur. */
export const SELECTION_TTL_MS = 5 * 60_000;
/** Marge : on considère le jeton périmé un peu avant le serveur (horloges, trajet). */
export const SELECTION_MARGIN_MS = 10_000;

/** Temps restant avant de renvoyer au formulaire (0 = déjà périmé). */
export function selectionRemainingMs(issuedAt: number, now: number): number {
  return Math.max(0, issuedAt + SELECTION_TTL_MS - SELECTION_MARGIN_MS - now);
}

export function selectionExpired(issuedAt: number, now: number): boolean {
  return selectionRemainingMs(issuedAt, now) === 0;
}

// ---------------------------------------------------------------------------
// Avis de suspension affiché une fois dans la coque
// ---------------------------------------------------------------------------

export const SUSPENSION_NOTICE_KEY = 'da-suspension-notice';

/** Forme minimale d'un stockage de session (testable sans navigateur). */
export interface NoticeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function browserSessionStorage(): NoticeStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Dépose l'avis de suspension (noms des tenants suspendus) pour le prochain affichage de la
 * coque. À appeler APRÈS `openSession` (qui purge `sessionStorage`). Sans suspendu : rien.
 */
export function storeSuspensionNotice(
  suspended: readonly SuspendedTenant[],
  storage: NoticeStorage | null = browserSessionStorage(),
): void {
  if (!storage || suspended.length === 0) return;
  try {
    storage.setItem(SUSPENSION_NOTICE_KEY, JSON.stringify(suspended.map((s) => s.name)));
  } catch {
    /* stockage indisponible : l'avis est perdu, l'entrée n'est pas bloquée */
  }
}

/** Lit ET retire l'avis de suspension : il ne s'affiche qu'une fois. */
export function takeSuspensionNotice(storage: NoticeStorage | null = browserSessionStorage()): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SUSPENSION_NOTICE_KEY);
    storage.removeItem(SUSPENSION_NOTICE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n): n is string => typeof n === 'string') : [];
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Présentation d'un tenant (initiales, logo)
// ---------------------------------------------------------------------------

/** Initiales (1 à 2 lettres) du nom d'une organisation. */
export function tenantInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const second = parts.length > 1 ? (parts[1]?.[0] ?? '') : '';
  return (first + second).toUpperCase();
}
