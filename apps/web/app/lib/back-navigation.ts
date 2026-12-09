// Retour par l'historique, commun à tout le lot GED (fiche de document, éditeur, espaces).
// Logique pure et sans dépendance : testable seule. Règle : on ne rappelle `router.back()` que si
// la page précédente est sûrement dans l'application ; sinon on va à la route de repli.

import { getTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

export interface BackContext {
  /** `window.history.length`. */
  historyLength: number;
  /** `window.location.origin`. */
  origin: string;
  /** `document.referrer` (repli quand l'API Navigation n'existe pas). */
  referrer?: string;
  /**
   * Adresse de l'entrée précédente de l'historique (API Navigation) : `null` s'il n'y en a pas,
   * `undefined` si le navigateur ne la fournit pas.
   */
  previousUrl?: string | null;
}

function sameOrigin(url: string | null | undefined, origin: string): boolean {
  if (!url) return false;
  try {
    return new URL(url).origin === origin;
  } catch {
    return false;
  }
}

/** Vrai si « page précédente » reste dans l'application : API Navigation si elle existe, sinon historique de plus d'une entrée ET référent non vide de même origine. */
export function canGoBackInApp(ctx: BackContext): boolean {
  if (ctx.previousUrl !== undefined) return sameOrigin(ctx.previousUrl, ctx.origin);
  if (ctx.historyLength <= 1) return false;
  return sameOrigin(ctx.referrer, ctx.origin);
}

/** Contexte de retour lu dans le navigateur ; `null` hors navigateur. */
export function readBackContext(): BackContext | null {
  if (typeof window === 'undefined') return null;
  const nav = (
    window as unknown as {
      navigation?: { currentEntry?: { index: number } | null; entries(): Array<{ url: string | null }> };
    }
  ).navigation;
  let previousUrl: string | null | undefined;
  try {
    const cur = nav?.currentEntry;
    if (nav && cur) previousUrl = cur.index > 0 ? (nav.entries()[cur.index - 1]?.url ?? null) : null;
  } catch {
    previousUrl = undefined;
  }
  return {
    historyLength: window.history.length,
    origin: window.location.origin,
    referrer: document.referrer,
    previousUrl,
  };
}

/** Retour par l'historique quand il existe dans l'application, sinon route de repli. */
export function goBackOr(router: { back(): void; push(href: string): void }, fallback: string): void {
  const ctx = readBackContext();
  if (ctx && canGoBackInApp(ctx)) router.back();
  else router.push(fallback);
}

/**
 * Libellé du bouton de retour de la fiche de document. « Retour à la recherche » tant que le
 * retour mène à la recherche ou à la route de repli ; « Retour » quand l'API Navigation montre
 * que la page précédente est un autre écran de l'application (espace, gouvernance…).
 * `t` : traducteur facultatif (défaut : français), à passer depuis `useT()`.
 */
export function backButtonLabel(
  ctx: BackContext | null,
  searchPath = '/search',
  t: TFunction = getTranslator('fr').t,
): string {
  const DEFAULT = t('Retour à la recherche');
  if (!ctx || ctx.previousUrl == null) return DEFAULT;
  if (!sameOrigin(ctx.previousUrl, ctx.origin)) return DEFAULT;
  try {
    const p = new URL(ctx.previousUrl).pathname;
    return p === searchPath || p.startsWith(`${searchPath}/`) ? DEFAULT : t('Retour');
  } catch {
    return DEFAULT;
  }
}
