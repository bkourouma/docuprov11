'use client';

import type { ReactNode } from 'react';
import { Typography } from 'antd';
import { motion } from 'motion/react';
import { fadeUp } from '../theme/motion';
import { icons, type IconName } from '../theme/icons';
import { fontSize } from '../theme/tokens';

/**
 * État vide (ou d'échec), toujours porteur d'une action quand il y en a une. Ton dans la voix
 * de l'interface — jamais d'excuse, on dit quoi faire ensuite.
 *
 * Un glyphe seul, un titre, l'action : le glyphe n'est plus posé sur une pastille grise, il
 * suffit à dire de quoi l'on parle. Pas de description non plus : les sous-titres gris ont été
 * retirés de toute l'application (2026-09-08).
 */
export function EmptyState({
  icon = 'archive',
  title,
  action,
  compact = false,
  dense = false,
}: {
  icon?: IconName;
  title: string;
  action?: ReactNode;
  compact?: boolean;
  /**
   * Encore plus serré que `compact` (glyphe 22 px, marges de 8 px, environ 90 px de haut avec
   * une action) : pour une carte dont la hauteur est imposée (cellule de grille, graphique).
   */
  dense?: boolean;
}) {
  const Glyph = icons[icon];
  return (
    <motion.div
      variants={fadeUp}
      initial="hidden"
      animate="show"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: dense ? 8 : 12,
        padding: dense ? '8px 16px' : compact ? '28px 16px' : '48px 24px',
      }}
    >
      <Glyph
        size={dense ? 22 : 30}
        strokeWidth={1.5}
        aria-hidden
        style={{ color: 'var(--ant-color-text-tertiary)' }}
      />
      <Typography.Text strong style={{ fontSize: fontSize.md, textWrap: 'balance' }}>
        {title}
      </Typography.Text>
      {action && <div style={{ marginTop: dense ? 0 : 4 }}>{action}</div>}
    </motion.div>
  );
}
