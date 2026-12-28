// Docu-Flow — minuteries retenues en attente d'une validation humaine : logique PURE de l'avis de la fiche.
// Les effets annoncés suivent apps/worker/src/processors/workflow-timers.processor.ts.
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';
import { WorkflowApiError, workflowErrorMessage, type WfHeldTimer } from '../../lib/workflows-api';
import type { WfAccess } from './access';

const frT: TFunction = createTranslator('fr').t;

/** Réservé au menu d'administration des workflows : sinon aucun appel et aucun affichage. */
export function canReleaseHeldTimers(access: WfAccess | null | undefined): boolean {
  return access?.canAdminister === true;
}

export function heldTimerKindLabel(kind: string, t: TFunction = frT): string {
  switch (kind) {
    case 'deadline':
      return t('Échéance');
    case 'reminder':
      return t('Relance');
    default:
      return t('Minuterie');
  }
}

/** Ce que fera la validation, selon la nature de la minuterie. */
export function heldTimerEffect(kind: string, t: TFunction = frT, suspended = false): string {
  if (suspended) {
    return `${heldTimerEffect(kind, t)} ${t('L’instance est suspendue : cet effet attend sa reprise.')}`;
  }
  switch (kind) {
    case 'deadline':
      return t(
        'La tâche expire et l’instance est suspendue. Si une escalade est redevenue possible, la tâche est réaffectée à la place. Si la tâche n’est plus ouverte, rien ne change.',
      );
    case 'reminder':
      return t('La relance prévue est envoyée.');
    default:
      return t('L’effet prévu de cette minuterie est appliqué.');
  }
}

/** Nom lisible de l'étape : nom, à défaut la clé. */
export function heldTimerStepName(timer: Pick<WfHeldTimer, 'stepName' | 'stepKey'>): string {
  return timer.stepName?.trim() || timer.stepKey;
}

/**
 * Message après validation. `released: true` : le worker appliquera l'effet peu après (rien n'est encore
 * exécuté) ; `false` : sans effet.
 */
export function releaseOutcome(
  released: boolean,
  t: TFunction = frT,
  suspended = false,
): { type: 'success' | 'info'; text: string } {
  if (released && suspended) {
    return { type: 'success', text: t('Validation enregistrée. L’effet sera appliqué à la reprise de l’instance.') };
  }
  return released
    ? {
        type: 'success',
        text: t('Validation enregistrée. L’effet sera appliqué dans quelques instants : actualisez la fiche pour le voir.'),
      }
    : { type: 'info', text: t('Minuterie déjà traitée ou instance terminée : aucun effet.') };
}

export function releaseErrorMessage(e: unknown, t: TFunction = frT): string {
  if (e instanceof WorkflowApiError) {
    if (e.status === 403) return t('La validation est réservée à l’administration des workflows.');
    if (e.status === 409) return t('L’état de l’instance a changé entre-temps. Actualisez puis réessayez.');
  }
  return workflowErrorMessage(e, t);
}
