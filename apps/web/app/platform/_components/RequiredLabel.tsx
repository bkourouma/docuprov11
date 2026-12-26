'use client';

import type { ReactNode } from 'react';

/**
 * Libellé obligatoire d'une liste déroulante : l'astérisque sans `aria-required`, qu'antd poserait
 * sur l'enveloppe du `Select` (attribut interdit). La liste porte toujours une valeur.
 */
export function RequiredLabel({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <span aria-hidden style={{ marginInlineStart: 4, color: 'var(--ant-color-text-secondary)' }}>
        *
      </span>
    </>
  );
}
