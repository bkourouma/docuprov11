'use client';

import { StateMark } from '../StateMark';
import {
  GED_SPACE_KIND_LABELS,
  GED_SPACE_PERMISSION_LABELS,
  type GedSpaceAccess,
  type GedSpaceKind,
} from '../../lib/espaces';
import { useT } from '../../i18n/LocaleProvider';

/**
 * Marques d'un espace. Le type et le droit d'accès sont des natures, sans valeur d'état :
 * texte simple. Seule la publication est un état : `StateMark` (pastille + libellé, jamais la
 * couleur seule).
 */
export function SpaceKindTag({ kind }: { kind: GedSpaceKind }) {
  const { t } = useT();
  return <span>{t(GED_SPACE_KIND_LABELS[kind])}</span>;
}

export function PublicationTag({ slug }: { slug: string | null }) {
  const { t } = useT();
  return slug ? (
    <StateMark tone="success">{t('Publié')}</StateMark>
  ) : (
    <StateMark tone="neutral">{t('Non publié')}</StateMark>
  );
}

/** Droit de l'acteur : « Propriétaire », « Lecture »… ou « Lecture publique » (accès par slug). */
export function AccessTag({ access }: { access: GedSpaceAccess | null }) {
  const { t } = useT();
  if (access === null) return <span>{t('Lecture publique')}</span>;
  if (access === 'owner') return <span>{t('Propriétaire')}</span>;
  return <span>{t(GED_SPACE_PERMISSION_LABELS[access])}</span>;
}
