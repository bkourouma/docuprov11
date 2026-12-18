// Docu-Flow — disponibilité du niveau d'autonomie « autonome » dans l'éditeur (affichage seulement :
// le serveur refuse de toute façon la publication, cf. AUTONOMY_REQUIRES_LOW_RISK / checkAutonomyAllowed).
import { WfAutonomyLevel, checkAutonomyAllowed, type WfAutonomyKey } from '@archivage/types';
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

const FR_T: TFunction = createTranslator('fr').t;

export interface AutonomyOption {
  key: WfAutonomyKey;
  label: string;
  description: string;
}

/** Options d'autonomie dans la langue du traducteur `t` (français par défaut). */
export function getAutonomyOptions(t: TFunction = FR_T): AutonomyOption[] {
  return [
    {
      key: 'suggere',
      label: t('Suggère'),
      description: t("L'agent propose un résultat ; une personne le valide ou le corrige avant toute suite."),
    },
    {
      key: 'agit_avec_validation',
      label: t('Agit avec validation'),
      description: t(
        "L'agent réalise l'étape, mais une personne confirme le résultat avant qu'il soit pris en compte.",
      ),
    },
    {
      key: 'autonome',
      label: t('Autonome'),
      description: t(
        "L'agent enchaîne seul tant que sa confiance dépasse le seuil. Réservé aux workflows à faible risque évalués.",
      ),
    },
  ];
}

/** Version française, conservée pour la compatibilité (tests, usages hors React). */
export const AUTONOMY_OPTIONS: readonly AutonomyOption[] = getAutonomyOptions();

export interface AutonomyAvailability {
  allowed: boolean;
  /** Motif traduit quand `allowed` est faux, sinon null. */
  reason: string | null;
}

export function autonomyAvailability(
  input: {
    isLowRisk: boolean;
    hasPassedEval: boolean | null;
  },
  t: TFunction = FR_T,
): AutonomyAvailability {
  const lowRisk = input.isLowRisk === true;
  const evalOk = input.hasPassedEval === true;
  const evalUnavailable = input.hasPassedEval === null;

  // Cohérence avec la règle partagée côté serveur : elle seule peut autoriser.
  const shared = checkAutonomyAllowed({
    level: WfAutonomyLevel.Autonomous,
    isLowRisk: lowRisk,
    hasPassedEvalRun: evalOk,
  });
  if (shared.allowed) return { allowed: true, reason: null };

  if (!lowRisk && !evalOk) {
    return {
      allowed: false,
      reason: evalUnavailable
        ? t(
            'Le niveau autonome reste réservé : le workflow doit d’abord être marqué à faible risque par un administrateur, et les évaluations ne sont pas encore disponibles.',
          )
        : t(
            'Le niveau autonome est réservé : le workflow doit d’abord être marqué à faible risque par un administrateur, et la version doit avoir passé une évaluation avec succès.',
          ),
    };
  }
  if (!lowRisk) {
    return {
      allowed: false,
      reason: t(
        'Le niveau autonome est réservé : le workflow doit d’abord être marqué à faible risque par un administrateur.',
      ),
    };
  }
  return {
    allowed: false,
    reason: evalUnavailable
      ? t('Les évaluations ne sont pas encore disponibles : le niveau autonome reste réservé.')
      : t('Le niveau autonome exige une évaluation réussie de cette version, et aucune n’a réussi pour le moment.'),
  };
}
