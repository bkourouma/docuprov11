'use client';

import { useEffect } from 'react';
import { useT } from '../i18n/LocaleProvider';
import { REQUIRED_WRAPPER_SELECTOR, relocateRequired } from './select-required-logic';
import { TABLE_SCROLL_SELECTOR, overflows, syncScrollRegion } from './table-scroll-logic';

const SCROLLS = /auto|scroll/;

/**
 * Monté une fois pour l'application, corrige dans le DOM ce qu'AntD ne permet pas de régler : les
 * zones défilantes de tableau qui débordent deviennent atteignables au clavier, et `aria-required`
 * des listes déroulantes est porté par la saisie. Les passes sont regroupées par image. Parmi les
 * attributs, seul `aria-required` est observé : une passe qui n'a rien à corriger n'écrit rien.
 */
export function DomAccessibility() {
  const { t } = useT();
  const fallback = t('Tableau défilant');

  useEffect(() => {
    let frame = 0;
    const observed = new Set<Element>();
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(scan);
    };
    const resizes = new ResizeObserver(schedule);

    function scan() {
      frame = 0;
      for (const select of document.querySelectorAll<HTMLElement>(REQUIRED_WRAPPER_SELECTOR)) {
        relocateRequired(select);
      }
      const seen = new Set<Element>();
      for (const zone of document.querySelectorAll<HTMLElement>(TABLE_SCROLL_SELECTOR)) {
        const style = getComputedStyle(zone);
        const scrollable = { x: SCROLLS.test(style.overflowX), y: SCROLLS.test(style.overflowY) };
        const caption = zone.querySelector(':scope > table > caption')?.textContent?.trim();
        syncScrollRegion(zone, overflows(zone, scrollable), caption || fallback);
        // La zone (largeur offerte) et son contenu (largeur occupée).
        for (const el of [zone, zone.firstElementChild]) {
          if (!el) continue;
          seen.add(el);
          if (!observed.has(el)) {
            observed.add(el);
            resizes.observe(el);
          }
        }
      }
      for (const el of observed) {
        if (!seen.has(el)) {
          observed.delete(el);
          resizes.unobserve(el);
        }
      }
    }

    const mutations = new MutationObserver(schedule);
    mutations.observe(document.body, {
      childList: true,
      subtree: true,
      attributeFilter: ['aria-required'],
    });
    schedule();

    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      resizes.disconnect();
    };
  }, [fallback]);

  return null;
}
