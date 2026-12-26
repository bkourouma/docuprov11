/**
 * Écran d'arrivée : la racine mène au premier écran accordé par le rôle (ordre de la navigation). La
 * boîte de tâches, ouverte à tous, ne sert que si le rôle n'en accorde aucun ou s'il n'y a pas de
 * rôle. Un administrateur ouvre tout écran à sa place. Logique pure, sans React ni Next.
 */
import { MODULES, isNavItemAllowed, type NavIdentity, type NavModule } from './components/nav';
import { parseLoginParams } from './lib/session';

/** La racine choisit l'écran d'arrivée. */
export const HOME_PATH = '/';
/** Boîte de tâches : ouverte à tout compte, même sans rôle, et jamais refusée par la coquille. */
export const TASKS_PATH = '/workflows/boite';

export function firstAllowedPath(me: NavIdentity | null, modules: NavModule[] = MODULES): string {
  if (!me?.menuKeys) return '/dashboards';
  const first = modules
    .flatMap((m) => m.groups.flatMap((g) => g.items))
    // Hors administrateur, « ouvert à tous les profils » ne compte pas comme un écran accordé.
    .find(
      (item) =>
        item.key !== HOME_PATH && isNavItemAllowed(me.isAdmin ? item : { ...item, allProfiles: false }, me),
    );
  return first?.key ?? TASKS_PATH;
}

/** Après connexion : la page demandée (`?next=` validé), sinon la racine. */
export function loginDestination(search: string): string {
  return parseLoginParams(search).next ?? HOME_PATH;
}
