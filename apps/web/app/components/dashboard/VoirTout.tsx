'use client';

import { useId, useState, type ReactNode } from 'react';
import { Button } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { libelleVoirTout, plafonner } from './plafond';

/**
 * Liste de tableau de bord plafonnée : rend les lignes à afficher, l'identifiant à poser sur la
 * région repliable et le lien « Voir tout (n) » / « Réduire » (nul quand la liste tient sous le
 * plafond — voir `plafond.ts`).
 *
 * Le dépliage se fait sur place, sur les lignes déjà chargées. En lecture le widget grandit avec
 * la liste ; en édition, où la cellule est fixe, c'est le widget qui défile.
 *
 * Même forme que « Voir les chiffres » des graphiques : un bouton-lien, jamais une action primaire
 * (une seule par écran), avec `aria-expanded` et `aria-controls` sur la région qu'il déplie.
 */
export function useListePlafonnee<T>(
  lignes: readonly T[],
  options: { plafond?: number; tolerance?: number } = {},
): { visibles: T[]; idRegion: string; lien: ReactNode } {
  const { t } = useT();
  const [deplie, setDeplie] = useState(false);
  const idRegion = useId();
  const liste = plafonner(lignes, deplie, options.plafond, options.tolerance);

  const lien = liste.plafonnee ? (
    <Button
      type="link"
      aria-expanded={deplie}
      aria-controls={idRegion}
      onClick={() => setDeplie((d) => !d)}
      style={{ paddingInline: 0 }}
    >
      {libelleVoirTout(liste.total, deplie, t)}
    </Button>
  ) : null;

  return { visibles: liste.visibles, idRegion, lien };
}
