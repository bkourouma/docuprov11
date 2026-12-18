'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { CLIENT_BRAND } from '../theme/client-brand';

/** Marque seule, sans écran : titre posé par le layout (`app/layout.tsx`). */
export const DEFAULT_PAGE_TITLE = CLIENT_BRAND ? `DocuPro — ${CLIENT_BRAND.shortName}` : 'DocuPro';

/** Suffixe de marque : le titre du layout, donc le nom du client d'une instance co-marquée. */
const SUFFIX = ` — ${DEFAULT_PAGE_TITLE}`;
const BARE_SUFFIX = ' — DocuPro';

/**
 * Titre d'onglet d'un écran : « Écran — » suivi du titre du layout (« DocuPro » ou « DocuPro — Client »). Un titre vide (ou « DocuPro » seul)
 * donne le titre du layout ; un titre qui porte déjà la marque n'est pas suffixé deux fois.
 */
export function formatPageTitle(title: string | null | undefined): string {
  const t = (title ?? '').replace(/\s+/g, ' ').trim();
  if (!t || t === 'DocuPro') return DEFAULT_PAGE_TITLE;
  if (t.startsWith('DocuPro —') || t.endsWith(SUFFIX) || t.endsWith(BARE_SUFFIX)) return t;
  return `${t}${SUFFIX}`;
}

/**
 * Inverse de `formatPageTitle` : l'écran que dit un titre d'onglet, ou `undefined` quand
 * il ne dit que la marque (titre du layout, titre vide).
 */
export function screenFromDocumentTitle(
  documentTitle: string | null | undefined,
): string | undefined {
  const t = (documentTitle ?? '').trim();
  if (!t || t === DEFAULT_PAGE_TITLE || t === 'DocuPro' || t.startsWith('DocuPro —')) {
    return undefined;
  }
  const suffix = [SUFFIX, BARE_SUFFIX].find((x) => t.endsWith(x));
  const screen = suffix ? t.slice(0, -suffix.length).trim() : t;
  return screen || undefined;
}

/**
 * Pose le titre de l'onglet pendant que l'écran est monté, et rétablit l'ancien au démontage.
 * `undefined` ou vide : ne touche à rien (le titre du layout reste).
 */
export function usePageTitle(title: string | undefined): void {
  useEffect(() => {
    if (!title || !title.trim()) return;
    const previous = document.title;
    document.title = formatPageTitle(title);
    return () => {
      document.title = previous;
    };
  }, [title]);
}

function subscribeToTitle(onChange: () => void): () => void {
  const el = document.querySelector('title');
  if (!el) return () => undefined;
  const observer = new MutationObserver(onChange);
  observer.observe(el, { childList: true, characterData: true, subtree: true });
  return () => observer.disconnect();
}

/**
 * Nom de l'écran courant d'après le titre de l'onglet (posé par `usePageTitle`), ou `undefined`.
 * Sert à la barre supérieure pour les routes que le menu ne connaît pas.
 */
export function useDocumentScreenTitle(): string | undefined {
  const raw = useSyncExternalStore(
    subscribeToTitle,
    () => document.title,
    () => '',
  );
  return screenFromDocumentTitle(raw);
}
