// Périmètre des gestes sur un prêt identifié (lecture, commentaire, retour) — règle pure, sans
// dépendance NestJS/Prisma. ANO-ARC-T3-05, décision H45.
import { ARCHIVES_MENUS } from '../archives.menus';

/** Geste sur un prêt identifié. */
export type LendingAction = 'read' | 'comment' | 'return';

/** `all` : tout prêt ; `own` : les prêts dont l'appelant est le bénéficiaire ; `none` : aucun. */
export type LendingAccess = 'all' | 'own' | 'none';

/**
 * Menus qui ouvrent un geste sur tout prêt : ceux de la route autres que « Mes documents
 * communiqués ». « Historique » (consultation) n'ouvre que la lecture.
 */
export const LENDING_FULL_SCOPE_MENUS: Record<LendingAction, readonly string[]> = {
  read: [ARCHIVES_MENUS.lentDocuments, ARCHIVES_MENUS.lendingHistory],
  comment: [ARCHIVES_MENUS.lentDocuments],
  return: [ARCHIVES_MENUS.lentDocuments],
};

/** Périmètre d'un geste selon les menus effectifs de l'appelant (`effectiveMenuKeys`). */
export function lendingAccess(menuKeys: readonly string[], action: LendingAction): LendingAccess {
  if (LENDING_FULL_SCOPE_MENUS[action].some((key) => menuKeys.includes(key))) return 'all';
  if (menuKeys.includes(ARCHIVES_MENUS.myLentDocuments)) return 'own';
  return 'none';
}
