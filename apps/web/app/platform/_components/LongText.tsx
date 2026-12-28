import type { ReactNode } from 'react';

/**
 * Cellule de texte libre (motif, nom, chemin) : au-delà de `maxWidth`, le texte se replie, même sans
 * espace. Dans un tableau `scroll={{ x: 'max-content' }}`, sans cela une seule ligne longue étire la
 * colonne sans limite.
 */
export function LongText({ children, maxWidth = 320 }: { children: ReactNode; maxWidth?: number }) {
  return <div style={{ maxWidth, overflowWrap: 'anywhere', unicodeBidi: 'plaintext' }}>{children}</div>;
}
