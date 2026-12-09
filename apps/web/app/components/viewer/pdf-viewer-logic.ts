/**
 * Logique pure de la visionneuse PDF : texte du compteur de recherche, bornage de page,
 * décision de traitement d’un raccourci clavier. Sans React ni DOM, donc testable seule.
 */
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/** Traducteur par défaut (français) : sans `t`, les textes d’origine sont conservés. */
const frT: TFunction = createTranslator('fr').t;

/** État de l’extraction du texte du document (base de la recherche). */
export type TextIndexState = 'extracting' | 'ready';

export type SearchStatusInput = {
  /** Requête saisie (déjà rognée ou non : seul le vide compte). */
  query: string;
  /** Extraction du texte en cours ou terminée. */
  indexState: TextIndexState;
  /** Le document contient-il au moins un caractère de texte ? (valable si `ready`) */
  hasText: boolean;
  /** Nombre total d’occurrences. */
  total: number;
  /** Position courante, à partir de 0. */
  position: number;
};

/**
 * Texte du compteur de résultats. `null` : rien à afficher (requête vide).
 * L’ordre compte : tant que l’extraction n’est pas finie, « aucun » serait faux.
 */
export function searchStatusLabel(
  input: SearchStatusInput,
  t: TFunction = frT,
  /** Formatage des nombres de la langue courante (défaut : chiffres bruts). */
  formatNumber: (n: number) => string = String,
): string | null {
  if (input.query.trim() === '') return null;
  if (input.indexState === 'extracting') return t('Recherche en cours…');
  if (!input.hasText) return t('Ce PDF n’a pas de texte à rechercher (document numérisé)');
  if (input.total === 0) return t('aucun résultat');
  return t('{position} / {total}', {
    position: formatNumber(input.position + 1),
    total: formatNumber(input.total),
  });
}

/** Vrai si au moins un fragment non vide existe dans l’index (PDF avec couche texte). */
export function indexHasText(pageItems: string[][]): boolean {
  return pageItems.some((items) => items.some((s) => s.trim() !== ''));
}

/** Borne un numéro de page dans [1, total] ; un nombre invalide donne `null`. */
export function clampPage(value: unknown, total: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const max = Math.max(total, 1);
  return Math.min(Math.max(Math.trunc(value), 1), max);
}

/** Le focus est-il dans un champ de saisie ? Alors la visionneuse ne traite aucun raccourci. */
export function isEditableTarget(t: {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}): boolean {
  const tag = (t.tagName ?? '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (t.isContentEditable) return true;
  const ce = t.getAttribute?.('contenteditable');
  return ce === '' || ce === 'true';
}

export type ViewerKey =
  | { kind: 'page'; page: number }
  | { kind: 'zoom'; dir: 1 | -1 }
  | { kind: 'search' };

/**
 * Traduit une touche en commande de visionneuse, ou `null` si elle ne la concerne pas
 * (alors l’événement n’est pas détourné). `defaultPrevented`, Alt et un champ éditable
 * laissent la touche à qui la gère déjà.
 */
export function resolveViewerKey(
  e: {
    key: string;
    ctrlKey: boolean;
    metaKey: boolean;
    altKey: boolean;
    defaultPrevented: boolean;
  },
  ctx: { page: number; total: number },
): ViewerKey | null {
  if (e.defaultPrevented || e.altKey) return null;
  const mod = e.ctrlKey || e.metaKey;
  if (mod) {
    if (e.key === '+' || e.key === '=') return { kind: 'zoom', dir: 1 };
    if (e.key === '-') return { kind: 'zoom', dir: -1 };
    if (e.key.toLowerCase() === 'f') return { kind: 'search' };
    return null;
  }
  const total = Math.max(ctx.total, 1);
  switch (e.key) {
    case 'PageDown':
    case 'ArrowRight':
      return { kind: 'page', page: Math.min(ctx.page + 1, total) };
    case 'PageUp':
    case 'ArrowLeft':
      return { kind: 'page', page: Math.max(ctx.page - 1, 1) };
    case 'Home':
      return { kind: 'page', page: 1 };
    case 'End':
      return { kind: 'page', page: total };
    default:
      return null;
  }
}
