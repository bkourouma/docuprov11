'use client';

import { StateMark } from '../StateMark';
import {
  GED_SPACE_KIND_LABELS,
  GED_SPACE_PERMISSION_LABELS,
  type GedSpaceAccess,
  type GedSpaceKind,
} from '../../lib/espaces';

/**
 * Marques d'un espace. Le type et le droit d'accès sont des natures, sans valeur d'état :
 * texte simple. Seule la publication est un état : `StateMark` (pastille + libellé, jamais la
 * couleur seule).
 */
export function SpaceKindTag({ kind }: { kind: GedSpaceKind }) {
  return <span>{GED_SPACE_KIND_LABELS[kind]}</span>;
}

export function PublicationTag({ slug }: { slug: string | null }) {
  return slug ? (
    <StateMark tone="success">Publié</StateMark>
  ) : (
    <StateMark tone="neutral">Non publié</StateMark>
  );
}

/** Droit de l'acteur : « Propriétaire », « Lecture »… ou « Lecture publique » (accès par slug). */
export function AccessTag({ access }: { access: GedSpaceAccess | null }) {
  if (access === null) return <span>Lecture publique</span>;
  if (access === 'owner') return <span>Propriétaire</span>;
  return <span>{GED_SPACE_PERMISSION_LABELS[access]}</span>;
}
