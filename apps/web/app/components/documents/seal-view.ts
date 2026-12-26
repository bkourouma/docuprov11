// État d'affichage du cachet serveur (onglet « Sécurité et conformité ») : fonction PURE, sans React.
//
// Un cachet dont la lecture a échoué n'est pas « Non scellé » : aucun verdict n'est donné et aucun
// geste (apposer, renouveler) n'est proposé tant que son état n'a pas pu être relu.
import type { DocumentSealView } from '../../lib/archives';
import type { StateTone } from './shared';

/** `label` est une clé de dictionnaire (texte français), traduite à l'affichage. */
export interface SealBadge {
  label: string;
  tone: StateTone;
}

export interface SealViewModel {
  /** `null` : état du cachet inconnu. */
  verdict: SealBadge | null;
  action: 'apply' | 'renew' | null;
}

/**
 * Verdict d'un coup d'œil. L'absence de verdict (non scellé, clé inconnue) reste neutre.
 *
 * `integrityOk` entre dans le verdict : la vérification du cachet ne relit jamais le coffre, elle
 * compare les empreintes enregistrées à celles qui ont été scellées.
 */
export function sealBadge(
  seal: DocumentSealView | null,
  integrityOk: boolean | null | undefined,
): SealBadge {
  if (!seal?.sealed) return { label: 'Non scellé', tone: 'neutral' };
  if (seal.knownKey === false) return { label: 'Clé inconnue', tone: 'neutral' };
  if (!seal.signatureValid) return { label: 'Cachet invalide', tone: 'danger' };
  // Un horodatage retouché s'annonce avant une simple évolution de contenu, parfois légitime.
  if (seal.timestampMatches === false) return { label: 'Horodatage altéré', tone: 'danger' };
  if (integrityOk === false) return { label: 'Contenu du coffre altéré', tone: 'danger' };
  if (!seal.contentMatches) return { label: 'Contenu modifié depuis', tone: 'warning' };
  return { label: 'Scellé et intact', tone: 'success' };
}

export function sealView(state: {
  seal: DocumentSealView | null;
  integrityOk: boolean | null | undefined;
  sealFailed: boolean;
}): SealViewModel {
  if (state.sealFailed) return { verdict: null, action: null };
  return {
    verdict: sealBadge(state.seal, state.integrityOk),
    action: state.seal?.sealed ? 'renew' : 'apply',
  };
}
