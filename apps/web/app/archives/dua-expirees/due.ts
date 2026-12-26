import { ApiError, errorMessage } from '../../lib/api';

/**
 * Échéances de l'écran « DUA expirés » (logique pure, testable sous Node). Même règle que le
 * serveur : une DUA est échue si sa date ne dépasse pas la date du jour en UTC.
 */
export function isDuaDue(iso: string | null | undefined, now: Date = new Date()): boolean {
  return !!iso && iso.slice(0, 10) <= now.toISOString().slice(0, 10);
}

/** La sélection réellement épurable : les lignes cochées, à l'écran et échues. */
export function dueSelection(
  selected: readonly number[],
  rows: ReadonlyArray<{ documentId: number; usefulnessLifespan: string | null }>,
  now: Date = new Date(),
): number[] {
  const due = new Set(
    rows.filter((r) => isDuaDue(r.usefulnessLifespan, now)).map((r) => r.documentId),
  );
  return selected.filter((id) => due.has(id));
}

export const PURGE_REFUSED_MESSAGE =
  'Au moins un document sélectionné est gelé ou sa DUA n’est pas échue. Aucun document n’a été épuré.';

/**
 * Erreur à montrer après un refus d'épuration. Le message du serveur est gardé quand l'écran
 * sait l'afficher ; sinon (autre langue, liste de documents trop longue) la raison est redite ici,
 * au lieu de la phrase générique du 409.
 */
export function purgeFailure(e: unknown): unknown {
  if (!(e instanceof ApiError) || e.status !== 409) return e;
  const generic = errorMessage(new ApiError(409, {}));
  return errorMessage(e) === generic ? new Error(PURGE_REFUSED_MESSAGE) : e;
}
