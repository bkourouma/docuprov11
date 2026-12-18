'use client';

import type { ReactNode } from 'react';
import { Divider, Typography } from 'antd';
import type { IconName } from '../theme/icons';
import { fontSize } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';
import { StateMark } from './StateMark';

/**
 * Section de formulaire réutilisable : titre court + aide optionnelle, séparée du groupe
 * précédent par un `Divider`. Sert à découper les longs formulaires (enregistrement de courrier,
 * courrier de départ…) en groupes logiques plutôt qu'une grille de champs indifférenciée.
 *
 * `description` s'écrit comme une aide, en 14 px à l'encre secondaire, sous le titre de la
 * section (pas un sous-titre d'écran : la règle du titre seul vise le titre de la page).
 */
export function FormSection({
  title,
  description,
  children,
  first = false,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Première section d'un formulaire : pas de séparateur au-dessus. */
  first?: boolean;
  /**
   * @deprecated Sans effet : le registre n'accole plus d'icône dans une pastille colorée au
   * titre. Reste acceptée pour ne pas casser les appelants.
   */
  icon?: IconName;
}) {
  return (
    <div>
      {!first && <Divider style={{ marginTop: 8 }} />}
      <div style={{ marginBottom: description ? 2 : 12 }}>
        <Typography.Text strong>{title}</Typography.Text>
      </div>
      {description && (
        <Typography.Text
          type="secondary"
          style={{ display: 'block', fontSize: fontSize.base, marginBottom: 12 }}
        >
          {description}
        </Typography.Text>
      )}
      {children}
    </div>
  );
}

/**
 * Marque « IA » accolée au libellé d'un champ que la saisie automatique vient de pré-remplir :
 * une marque d'état de ton info (pastille puis libellé), plus d'étiquette pleine à texte blanc.
 */
export function AiFilledTag() {
  const { t } = useT();
  return <StateMark tone="info">{t('IA')}</StateMark>;
}
