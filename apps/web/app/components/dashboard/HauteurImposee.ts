'use client';

import { createContext, useContext } from 'react';

/**
 * Le widget a-t-il une hauteur imposée (cellule de la grille : hauteur fixe en édition, hauteur
 * plancher en lecture) ? `true` par défaut ; la grille le passe à `false` en mode compact (widgets
 * empilés, hauteur naturelle). Les cartes `fit` ne se calent alors plus sur une place mesurée et
 * les graphiques reprennent leur hauteur par défaut.
 */
export const HauteurImposee = createContext(true);
export const useHauteurImposee = (): boolean => useContext(HauteurImposee);
