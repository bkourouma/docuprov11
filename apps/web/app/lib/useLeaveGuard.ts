'use client';

import { useEffect, useRef } from 'react';

/**
 * Garde de sortie : protège les modifications non enregistrées d'un écran.
 *
 * - Fermeture / rechargement de l'onglet : `beforeunload` (confirmation native du navigateur).
 * - Clic sur un lien interne (menu latéral, fil d'Ariane) : le clic est intercepté en phase de
 *   capture, `confirmLeave` demande confirmation, puis on navigue nous-mêmes via `navigate`.
 *
 * Limite connue : le retour arrière du navigateur n'est PAS intercepté. Le routeur d'app de Next
 * n'offre pas de garde de navigation fiable, et détourner `popstate` / `history.pushState` est
 * fragile avec lui ; seul `beforeunload` protège ce cas.
 *
 * @param dirty Vrai tant qu'il reste des modifications non enregistrées (la garde n'est active que dans ce cas).
 * @param confirmLeave Demande confirmation à l'utilisateur ; résout `true` pour autoriser la sortie.
 * @param navigate Effectue la navigation (ex. `router.push`) une fois la sortie confirmée.
 * @example useLeaveGuard(isDirty, () => confirmDialog('Quitter sans enregistrer ?'), (href) => router.push(href));
 */
export function useLeaveGuard(
  dirty: boolean,
  confirmLeave: () => Promise<boolean>,
  navigate: (href: string) => void,
): void {
  const confirmRef = useRef(confirmLeave);
  const navigateRef = useRef(navigate);
  useEffect(() => {
    confirmRef.current = confirmLeave;
    navigateRef.current = navigate;
  });

  useEffect(() => {
    if (!dirty) return;

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!(target instanceof HTMLAnchorElement)) return;
      if (target.target && target.target !== '_self') return;
      if (target.hasAttribute('download')) return;
      const url = new URL(target.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Même page (ancre, même chemin et même requête) : rien à protéger.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      void confirmRef.current().then((ok) => {
        if (ok) navigateRef.current(`${url.pathname}${url.search}${url.hash}`);
      });
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
}
