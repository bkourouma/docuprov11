/**
 * Marque d'une erreur dont les messages sont DÉJÀ rédigés dans la langue de la requête (le filtre
 * d'exceptions pose alors `Content-Language` sans avoir à les retrouver dans le dictionnaire).
 * La marque n'est jamais sérialisée.
 */
const LOCALIZED = Symbol('localizedError');

export function markLocalized<T extends object>(error: T): T {
  Object.defineProperty(error, LOCALIZED, { value: true, enumerable: false });
  return error;
}

export function isLocalized(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { [LOCALIZED]?: boolean })[LOCALIZED] === true;
}
