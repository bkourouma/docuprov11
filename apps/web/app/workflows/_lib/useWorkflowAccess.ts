'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getMe, type Me } from '../../lib/auth';
import { computeWorkflowAccess, type WfAccess } from './access';

export interface WorkflowAccessState {
  me: Me | null;
  /** Droits d'affichage (`null` tant que le profil n'est pas lu). */
  access: WfAccess | null;
  loading: boolean;
  /**
   * Échec de lecture du profil (panne, réseau) : à afficher comme un échec avec « Réessayer », JAMAIS comme un
   * refus d'accès (sans profil, `access` ne porte aucun droit : le serveur reste le seul juge).
   */
  error: unknown | null;
  /** Relit le profil. */
  retry: () => void;
}

/** Charge `/auth/me` une fois et en déduit les droits d'affichage (`access` nul tant que non chargé). */
export function useWorkflowAccess(): WorkflowAccessState {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    getMe()
      .then((m) => {
        if (alive) setMe(m);
      })
      .catch((e: unknown) => {
        if (alive) setError(e ?? new Error('profile'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Référence stable : des effets en dépendent (un objet neuf à chaque rendu les relançait sans fin).
  const access = useMemo(() => (loading ? null : computeWorkflowAccess(me)), [loading, me]);
  return { me, access, loading, error, retry };
}
