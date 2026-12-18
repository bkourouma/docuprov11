/**
 * Changement de session depuis la coque ou l'étape de sélection : autre organisation, console
 * exploitant. Chaque changement PURGE l'état de l'ancienne session (`openSession`) puis navigue par
 * document : rien d'un tenant ne survit dans l'autre. Les dépendances sont injectables pour les tests.
 */

import { ApiError } from './api';
import { postOpenPlatform, postSwitchTenant } from './login-api';
import { AFTER_SWITCH_PATH, startSession, type LoginDecision } from './login-flow';
import { readSessionToken } from './session';
import { reloadInto } from './tenant-session';

export interface SwitchDeps {
  /** Jeton qui autorise l'appel : jeton de tenant en place (défaut) ou jeton de sélection. */
  token?: string | null;
  postSwitch?: (token: string, tenantId: number) => Promise<LoginDecision>;
  postPlatform?: (token: string) => Promise<LoginDecision>;
  reload?: (path: string) => void;
}

function requireToken(token: string | null): string {
  // Pas de jeton : la session n'existe plus, l'appel serait refusé de toute façon.
  if (!token) throw new ApiError(401);
  return token;
}

/** Entre dans l'organisation `tenantId` (tableau de bord par défaut), après purge de l'état en place. */
export async function switchToTenant(
  tenantId: number,
  deps: SwitchDeps = {},
  search = '',
  path: string = AFTER_SWITCH_PATH,
): Promise<void> {
  const token = requireToken(deps.token === undefined ? readSessionToken() : deps.token);
  const decision = await (deps.postSwitch ?? postSwitchTenant)(token, tenantId);
  // Réponse inattendue (autre chose qu'une session de tenant) : rien n'est posé ni purgé.
  if (decision.kind !== 'enter') throw new ApiError(500);
  const target = startSession(decision, search, path);
  if (!target) throw new ApiError(500);
  (deps.reload ?? reloadInto)(target);
}

/** Ouvre la console exploitant (`/platform`), après purge de l'état en place. */
export async function openPlatformConsole(deps: SwitchDeps = {}): Promise<void> {
  const token = requireToken(deps.token === undefined ? readSessionToken() : deps.token);
  const decision = await (deps.postPlatform ?? postOpenPlatform)(token);
  if (decision.kind !== 'platform') throw new ApiError(500);
  const target = startSession(decision, '');
  if (!target) throw new ApiError(500);
  (deps.reload ?? reloadInto)(target);
}
