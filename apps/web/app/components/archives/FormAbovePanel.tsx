'use client';

import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { App, Button, Card } from 'antd';
import { icons } from '../../theme/icons';
import { ABANDON_PROMPT } from './form-dirty';

/**
 * Motif « formulaire au-dessus » — SECOND motif officiel des écrans de paramétrage
 * (specs/002-relook/plan.md, arbitrage n°7), à côté de `RefLayout` (table à gauche,
 * formulaire étroit à droite).
 *
 * Il existe parce que certains paramétrages ont un formulaire LARGE — plusieurs
 * champs par ligne — qui ne tient pas dans la colonne latérale de `RefLayout` :
 * paramétrage des types, cycles de vie.
 *
 * Trois pièces, à assembler par l'écran :
 *  - `FormAboveTrigger` : le bouton « Nouveau… » / « Fermer », à passer à `PageHeader.actions`
 *    (action primaire en haut à droite de l'en-tête) ;
 *  - `useFormAboveToggle` : le geste d'ouverture et de fermeture, avec une confirmation quand on
 *    ferme en laissant une saisie non enregistrée ;
 *  - `FormAbovePanel` : la carte du formulaire, qui porte l'ancre de défilement. Quand une
 *    ligne du tableau est chargée dans le formulaire, celui-ci s'ouvre plus haut dans la page ;
 *    `focusSignal` réclame un défilement même quand le panneau est DÉJÀ ouvert (clic sur une
 *    deuxième ligne), cas où l'ouverture seule ne change pas d'état.
 */

/** Bouton d'ouverture du formulaire ; ouvert, il dit « Fermer ». */
export function FormAboveTrigger({
  open,
  label,
  onClick,
}: {
  open: boolean;
  /** Libellé à l'état fermé (« Nouvelle règle »…). */
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      type="primary"
      aria-expanded={open}
      icon={open ? <icons.close size={16} /> : <icons.add size={16} />}
      onClick={onClick}
    >
      {open ? 'Fermer' : label}
    </Button>
  );
}

/**
 * Bascule ouvert/fermé du formulaire. Fermer avec une saisie non enregistrée (`dirty`) demande
 * d'abord confirmation ; sans saisie, la fermeture est directe. `onToggle` fait le travail réel
 * (vider le formulaire, changer l'état d'ouverture).
 */
export function useFormAboveToggle({
  open,
  dirty,
  onToggle,
}: {
  open: boolean;
  dirty: boolean;
  onToggle: () => void;
}): () => void {
  const { modal } = App.useApp();
  return useCallback(() => {
    if (!(open && dirty)) {
      onToggle();
      return;
    }
    // `modal.confirm` plutôt que `useConfirm().ask` : « Annuler » y serait ambigu face à
    // « Abandonner » ; le choix de continuer doit se dire « Continuer la saisie ».
    modal.confirm({
      title: ABANDON_PROMPT.title,
      content: ABANDON_PROMPT.content,
      okText: ABANDON_PROMPT.okText,
      cancelText: ABANDON_PROMPT.cancelText,
      okButtonProps: { danger: true },
      onOk: () => onToggle(),
    });
  }, [modal, open, dirty, onToggle]);
}

export function FormAbovePanel({
  open,
  title,
  focusSignal = 0,
  children,
}: {
  open: boolean;
  title: string;
  /** Incrémenté par l'écran à chaque chargement de ligne, pour re-déclencher le défilement. */
  focusSignal?: number;
  children: ReactNode;
}) {
  const anchor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Différé d'un tour de boucle : l'ancre n'est remontée qu'après le rendu.
    const id = window.setTimeout(() => {
      // Le défilement animé est un mouvement comme un autre : sous
      // `prefers-reduced-motion`, on saute directement à destination.
      const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      anchor.current?.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
    }, 0);
    return () => window.clearTimeout(id);
  }, [open, focusSignal]);

  if (!open) return null;
  return (
    <div ref={anchor} style={{ scrollMarginTop: 16 }}>
      <Card title={title} style={{ marginBottom: 16 }}>
        {children}
      </Card>
    </div>
  );
}
