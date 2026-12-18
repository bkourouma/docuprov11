'use client';

import { createElement, useCallback, useMemo, type ReactNode } from 'react';
import { Alert, App } from 'antd';
import { errorMessage } from '../lib/api';
import { useT } from '../i18n/LocaleProvider';
import { getTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';
import { ERROR_MESSAGE_DURATION_S } from './notify-config';

/**
 * Helpers de feedback cohérents (au-dessus du contexte AntD `App`).
 * Vocabulaire uniforme (Confirmer / Annuler, dans la langue courante).
 *
 * Pour un écran neuf, préférer `useNotify()` (messages) et `useConfirm()` (confirmations) ;
 * `useFeedback()` reste disponible tel quel pour les écrans existants.
 */
export function useFeedback() {
  const { message, modal } = App.useApp();
  const { t } = useT();

  /** Boîte de confirmation pour une action importante/destructrice. */
  const confirm = (opts: {
    title: string;
    content?: React.ReactNode;
    okText?: string;
    danger?: boolean;
    onOk: () => void | Promise<void>;
  }) =>
    modal.confirm({
      title: opts.title,
      content: opts.content,
      okText: opts.okText ? t(opts.okText) : t('Confirmer'),
      cancelText: t('Annuler'),
      okButtonProps: opts.danger ? { danger: true } : undefined,
      onOk: opts.onOk,
    });

  return { message, confirm };
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

/** Messages éphémères de l'interface. */
export interface Notify {
  /** Montre une erreur lisible : `e` est n'importe quelle erreur capturée (voir `errorMessage`). */
  error(e: unknown, fallback?: string): void;
  /** Confirme qu'une action a abouti. */
  success(text: ReactNode): void;
  /** Signale un point d'attention qui n'empêche pas l'action. */
  warning(text: ReactNode): void;
  /** Informe, sans enjeu. */
  info(text: ReactNode): void;
}

/**
 * Messages éphémères avec erreurs toujours lisibles : `notify.error(e)` passe par `errorMessage`
 * (jamais « HTTP 400 » ni de route). Le retour est stable entre les rendus.
 *
 * @example const notify = useNotify(); … catch (e) { notify.error(e, 'Enregistrement impossible.') }
 */
export function useNotify(): Notify {
  const { message } = App.useApp();
  const { t } = useT();
  return useMemo<Notify>(
    () => ({
      error: (e, fallback) =>
        void message.error({
          content: errorMessage(e, fallback ? t(fallback) : undefined, t),
          duration: ERROR_MESSAGE_DURATION_S,
        }),
      success: (text) => void message.success(text),
      warning: (text) => void message.warning(text),
      info: (text) => void message.info(text),
    }),
    [message, t],
  );
}

// ---------------------------------------------------------------------------
// Confirmations
// ---------------------------------------------------------------------------

/** Nature de l'action confirmée : fixe le libellé du bouton. */
export type ConfirmKind = 'delete' | 'deactivate' | 'confirm';

/** Libellé du bouton de validation selon la nature de l'action (en français : pour la langue courante, `confirmLabel(kind, t)`). */
export const CONFIRM_LABELS: Record<ConfirmKind, string> = {
  delete: 'Supprimer',
  deactivate: 'Désactiver',
  confirm: 'Confirmer',
};

/** Libellé du bouton de validation dans la langue courante : `confirmLabel('delete', t)`. */
export function confirmLabel(kind: ConfirmKind, t: TFunction = getTranslator('fr').t): string {
  switch (kind) {
    case 'delete':
      return t('Supprimer');
    case 'deactivate':
      return t('Désactiver');
    default:
      return t('Confirmer');
  }
}

/** Libellé du bouton de renoncement, partout (en français : pour la langue courante, `t(CANCEL_LABEL)`). */
export const CANCEL_LABEL = 'Annuler';

/** Options d'une confirmation (voir `useConfirm`). */
export interface ConfirmOptions {
  /** Question posée, à l'infinitif ou à la forme interrogative (« Supprimer ce courrier ? »). */
  title: string;
  /** Précision sur la conséquence (ce qui sera perdu, ce qui reste). */
  content?: ReactNode;
  /** `delete` → « Supprimer » (rouge) ; `deactivate` → « Désactiver » ; `confirm` (défaut) → « Confirmer ». */
  kind?: ConfirmKind;
  /** Bouton de validation en rouge. Défaut : vrai pour `delete`, faux sinon. */
  danger?: boolean;
  /** Libellé du bouton, à n'utiliser que si les trois libellés normalisés ne conviennent pas. */
  okText?: string;
  /** Libellé du bouton de renoncement. Défaut : « Annuler » (`CANCEL_LABEL`). */
  cancelText?: string;
  /**
   * Action à exécuter à la validation. Asynchrone : le bouton tourne pendant l'attente ; en cas
   * d'échec la modale RESTE OUVERTE et dit l'erreur, pour réessayer ou annuler.
   */
  onOk: () => void | Promise<void>;
}

interface ConfirmState {
  pending?: boolean;
  error?: string | null;
}

/**
 * Confirmation unique de l'application (remplace Popconfirm, `modal.confirm` et
 * `useFeedback().confirm` pour les écrans neufs) : mêmes libellés « Supprimer » / « Désactiver »
 * / « Confirmer » et « Annuler », attente sur le bouton, erreur dite dans la modale.
 *
 * - `confirm(opts)` exécute `opts.onOk` à la validation.
 * - `ask(opts)` rend une promesse : `true` si l'utilisateur valide, `false` s'il annule (sans `onOk`).
 *
 * @example confirm({ title: 'Supprimer ce lot ?', kind: 'delete', onOk: () => deleteBatch(id) })
 */
export function useConfirm() {
  const { modal } = App.useApp();
  const { t } = useT();

  const confirm = useCallback(
    (opts: ConfirmOptions): void => {
      const kind = opts.kind ?? 'confirm';
      const danger = opts.danger ?? kind === 'delete';
      const view = (s: ConfirmState) => ({
        content:
          opts.content || s.error
            ? createElement(
                'div',
                null,
                opts.content,
                s.error
                  ? createElement(Alert, {
                      type: 'error',
                      showIcon: true,
                      message: s.error,
                      role: 'alert',
                      style: { marginTop: opts.content ? 12 : 0 },
                    })
                  : null,
              )
            : undefined,
        okButtonProps: { danger, loading: !!s.pending },
        cancelButtonProps: { disabled: !!s.pending },
        keyboard: !s.pending,
      });
      let pending = false;
      const instance = modal.confirm({
        title: opts.title,
        okText: opts.okText ? t(opts.okText) : confirmLabel(kind, t),
        cancelText: t(opts.cancelText ?? CANCEL_LABEL),
        ...view({}),
        // Un paramètre déclaré : AntD ne ferme alors pas la modale de lui-même (voir ActionButton) ;
        // on la ferme ici, seulement quand l'action a abouti.
        onOk: (_close?: unknown) => {
          if (pending) return;
          pending = true;
          instance.update(view({ pending: true }));
          void Promise.resolve()
            .then(() => opts.onOk())
            .then(
              () => instance.destroy(),
              (e: unknown) => {
                pending = false;
                instance.update(view({ error: errorMessage(e, undefined, t) }));
              },
            );
        },
      });
    },
    [modal, t],
  );

  const ask = useCallback(
    (opts: Omit<ConfirmOptions, 'onOk'>): Promise<boolean> => {
      const kind = opts.kind ?? 'confirm';
      return new Promise<boolean>((resolve) => {
        modal.confirm({
          title: opts.title,
          content: opts.content,
          okText: opts.okText ? t(opts.okText) : confirmLabel(kind, t),
          cancelText: t(opts.cancelText ?? CANCEL_LABEL),
          okButtonProps: { danger: opts.danger ?? kind === 'delete' },
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
    },
    [modal, t],
  );

  return useMemo(() => ({ confirm, ask }), [confirm, ask]);
}
