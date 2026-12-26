/**
 * Retour du focus au bouton d'origine à la fermeture d'une fenêtre montée à la demande
 * (`{ouverte && <Modal open />}`) : démontée, elle ne le rend pas elle-même.
 */
import { useCallback, useEffect, useRef } from 'react';

export interface FocusTarget {
  isConnected: boolean;
  focus: () => void;
}

/** Rend le focus à `target` s'il est toujours dans la page ; sinon ne fait rien. */
export function restoreFocus(target: FocusTarget | null): boolean {
  if (target === null || !target.isConnected) return false;
  target.focus();
  return true;
}

/**
 * `open` : une fenêtre (ou un enchaînement de fenêtres) est affichée. La fonction renvoyée se
 * rappelle dans le clic qui ouvre, avant que la fenêtre ne prenne le focus.
 */
export function useReturnFocus(open: boolean): () => void {
  const trigger = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open || trigger.current === null) return undefined;
    // Différé : la fenêtre est d'abord retirée de la page.
    const timer = window.setTimeout(() => {
      restoreFocus(trigger.current);
      trigger.current = null;
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  return useCallback(() => {
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);
}
