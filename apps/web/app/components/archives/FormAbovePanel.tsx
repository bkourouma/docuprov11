'use client';

import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Button, Card } from 'antd';
import { icons } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import { useConfirm } from '../feedback';
import { ABANDON_PROMPT, abandonPrompt } from './form-dirty';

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
  const { t } = useT();
  return (
    <Button
      type="primary"
      aria-expanded={open}
      icon={open ? <icons.close size={16} /> : <icons.add size={16} />}
      onClick={onClick}
    >
      {open ? t('Fermer') : label}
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
  const { confirm } = useConfirm();
  const { t } = useT();
  return useCallback(() => {
    if (!(open && dirty)) {
      onToggle();
      return;
    }
    // « Annuler » serait ambigu face à « Abandonner » : le choix de continuer se dit
    // « Continuer la saisie » (`cancelText`).
    // `useConfirm` traduit lui-même `okText` et `cancelText` (clés françaises) ; titre et contenu
    // le sont ici.
    const prompt = abandonPrompt(t);
    confirm({
      title: prompt.title,
      content: prompt.content,
      okText: ABANDON_PROMPT.okText,
      cancelText: ABANDON_PROMPT.cancelText,
      danger: true,
      onOk: () => onToggle(),
    });
  }, [confirm, t, open, dirty, onToggle]);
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
