/**
 * Logique pure de l'état d'une requête (sans React ni antd, testable sous Node).
 */

/** Les six états qu'un écran adossé à une requête peut afficher. */
export type QueryStateKind =
  | 'loading'
  | 'forbidden'
  | 'error'
  | 'refresh-error'
  | 'empty'
  | 'content';

/**
 * Indique si l'erreur est un refus d'accès (objet portant `status === 403`, sans dépendre d'api.ts).
 *
 * @example isForbiddenError({ status: 403 }) // true
 */
export function isForbiddenError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { status?: unknown }).status === 403
  );
}

/**
 * Indique si une valeur d'erreur est renseignée (ni null, ni undefined, ni false, ni chaîne vide).
 *
 * @example hasQueryError(new Error('x')) // true
 */
export function hasQueryError(error: unknown): boolean {
  return error !== null && error !== undefined && error !== false && error !== '';
}

/**
 * Détermine l'état à afficher ; « stale » = des données d'un chargement précédent restent à montrer.
 * Ordre : chargement initial, erreur, rechargement avec données, vide, contenu.
 *
 * @example resolveQueryState({ error: { status: 403 } }) // 'forbidden'
 */
export function resolveQueryState(input: {
  loading?: boolean;
  error?: unknown;
  empty?: boolean;
  stale?: boolean;
}): QueryStateKind {
  const { loading = false, error, empty = false, stale = false } = input;
  if (loading && !stale) return 'loading';
  if (hasQueryError(error)) {
    if (stale) return 'refresh-error';
    return isForbiddenError(error) ? 'forbidden' : 'error';
  }
  if (loading && stale) return 'content';
  return empty ? 'empty' : 'content';
}
