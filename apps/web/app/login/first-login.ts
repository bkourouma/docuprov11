/**
 * Première connexion d'un compte dont le mot de passe a été fixé par un gestionnaire
 * (`mustChangePwd`). Le jeton reste en mémoire jusqu'au changement ; recharger ramène à la
 * connexion. La session d'exploitant suit le parcours de la console.
 */
import { apiJsonAs } from '../lib/api';
import type { LoginDecision } from '../lib/login-flow';

export function entryStep(decision: LoginDecision): 'change-password' | 'open' {
  return decision.kind === 'enter' && decision.mustChangePwd === true ? 'change-password' : 'open';
}

/** Change le mot de passe avec le jeton tenu en mémoire (et non celui du navigateur). */
export async function changeProvisionalPassword(
  accessToken: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await apiJsonAs<{ changed: boolean }>(accessToken, '/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
