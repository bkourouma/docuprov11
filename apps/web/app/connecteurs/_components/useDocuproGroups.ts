'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { lookups } from '../../lib/archives';
import { useT } from '../../i18n/LocaleProvider';

export interface GroupOptions {
  /** Liste chargée (false : échec ou chargement en cours -> saisie numérique de repli). */
  loaded: boolean;
  /** Le chargement a échoué (distinct du chargement en cours) : proposer « Réessayer ». */
  failed: boolean;
  /** Relance le chargement après un échec. */
  reload: () => void;
  options: { value: number; label: string }[];
  /** Libellé d'un groupe, ou « Groupe n° N » si inconnu. */
  labelOf: (id: number) => string;
}

/**
 * Groupes DocuPro (`app_user_group`, identifiant `user_group_id`) : lookup « acteurs » déjà exposé à
 * tout utilisateur authentifié et employé par les écrans de prêt et de courriers. Aucun endpoint à créer.
 */
export function useDocuproGroups(enabled = true): GroupOptions {
  const { t } = useT();
  const [rows, setRows] = useState<{ userGroupId: number; label: string }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void lookups
      .actors()
      .then((r) => {
        if (!alive) return;
        setRows(r);
        setFailed(false);
      })
      .catch(() => {
        if (!alive) return;
        setRows(null);
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return useMemo(() => {
    const options = (rows ?? []).map((r) => ({ value: r.userGroupId, label: r.label }));
    const names = new Map(options.map((o) => [o.value, o.label]));
    return {
      loaded: rows !== null,
      failed,
      reload,
      options,
      labelOf: (id: number) => names.get(id) ?? t('Groupe n° {id}', { id }),
    };
  }, [rows, failed, reload, t]);
}

export interface DossierOptions {
  loaded: boolean;
  failed: boolean;
  reload: () => void;
  /** Libellé précédé de la cote (« 2.1 · Marchés publics »). */
  options: { value: number; label: string }[];
}

/**
 * Dossiers de rangement (référentiel `/referentials/dossiers`, lecture ouverte à tout utilisateur
 * authentifié) : permet de choisir le dossier de destination par son nom plutôt que par son numéro.
 */
export function useDocuproDossiers(enabled = true): DossierOptions {
  const [rows, setRows] = useState<
    { dossierId: number; label: string; code: string | null }[] | null
  >(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void lookups
      .dossiers()
      .then((r) => {
        if (!alive) return;
        setRows(r);
        setFailed(false);
      })
      .catch(() => {
        if (!alive) return;
        setRows(null);
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [enabled, attempt]);

  const reload = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  return useMemo(
    () => ({
      loaded: rows !== null,
      failed,
      reload,
      options: (rows ?? []).map((r) => ({
        value: r.dossierId,
        label: r.code ? `${r.code} · ${r.label}` : r.label,
      })),
    }),
    [rows, failed, reload],
  );
}
