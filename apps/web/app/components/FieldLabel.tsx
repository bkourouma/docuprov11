'use client';

import { cloneElement, isValidElement, useId, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { Space } from 'antd';
import { fontSize, space } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';

/**
 * Libellé de champ du registre : un VRAI `<label htmlFor>` de 14 px posé 8 px au-dessus du champ.
 * L'astérisque d'un champ obligatoire est à l'encre secondaire — jamais en rouge : une marque de
 * forme n'est pas un problème. `optional` ajoute « (facultatif) » à la même encre.
 *
 * À utiliser seul quand l'appelant gère lui-même l'identifiant du champ ; sinon préférer `FormField`.
 *
 * @example <FieldLabel htmlFor="nom" required>Nom</FieldLabel>
 */
export function FieldLabel({
  htmlFor,
  id,
  children,
  required = false,
  optional = false,
  style,
}: {
  /** Identifiant du champ étiqueté. Omis pour étiqueter un groupe (voir `id`). */
  htmlFor?: string;
  /** Identifiant du libellé (pour `aria-labelledby` d'un groupe de champs). */
  id?: string;
  children: ReactNode;
  /** Astérisque à l'encre secondaire (le champ doit porter `aria-required` ; pour un groupe, « obligatoire » est ajouté pour les lecteurs d'écran). */
  required?: boolean;
  /** « (facultatif) » à l'encre secondaire. Sans effet si `required`. */
  optional?: boolean;
  style?: CSSProperties;
}) {
  const { t } = useT();
  const content = (
    <>
      {children}
      {required && (
        <span aria-hidden style={{ marginInlineStart: 4, color: 'var(--ant-color-text-secondary)' }}>
          *
        </span>
      )}
      {/* Libellé de groupe (pas de champ unique portant `aria-required`) : l'obligation est dite au lecteur d'écran. */}
      {required && !htmlFor && <span className="da-sr-only"> {t('(obligatoire)')}</span>}
      {optional && !required && (
        <span style={{ marginInlineStart: 6, color: 'var(--ant-color-text-secondary)' }}>{t('(facultatif)')}</span>
      )}
    </>
  );
  const common: CSSProperties = {
    display: 'block',
    marginBottom: space.sm,
    fontSize: fontSize.base,
    color: 'var(--ant-color-text)',
    ...style,
  };
  // Sans champ unique à désigner (groupe), le libellé n'est pas un `<label>` : il n'y a rien à focaliser.
  return htmlFor ? (
    <label id={id} htmlFor={htmlFor} style={common}>
      {content}
    </label>
  ) : (
    <span id={id} style={common}>
      {content}
    </span>
  );
}

type ControlProps = {
  id?: string;
  'aria-required'?: boolean | 'true' | 'false';
  'aria-invalid'?: boolean | 'true' | 'false';
  'aria-describedby'?: string;
};

/**
 * Champ de formulaire complet : libellé (`FieldLabel`), champ, aide et erreur, reliés entre eux.
 *
 * - l'identifiant est généré et injecté dans l'enfant (un `id` déjà posé est respecté) ;
 * - `help` et `error` sont reliés au champ par `aria-describedby` ; `error` pose aussi
 *   `aria-invalid` et s'annonce (`role="alert"`) ;
 * - `required` pose `aria-required` sur le champ et l'astérisque à l'encre secondaire ;
 * - un `Space.Compact` (champ + bouton accolés) est étiqueté comme un groupe : le libellé n'est
 *   plus un `<label>` mais nomme le groupe (`role="group"`, `aria-labelledby`).
 *
 * @example <FormField label="Intitulé" required error={err}><Input value={v} onChange={…} /></FormField>
 */
export function FormField({
  label,
  required = false,
  optional = false,
  help,
  error,
  group,
  style,
  children,
}: {
  label: ReactNode;
  /** Astérisque (encre secondaire) et `aria-required` sur le champ. */
  required?: boolean;
  /** « (facultatif) » après le libellé. */
  optional?: boolean;
  /** Aide sous le champ, reliée par `aria-describedby`. */
  help?: ReactNode;
  /** Message d'erreur sous le champ (rouge : c'est un problème), annoncé et relié au champ. */
  error?: ReactNode;
  /** Force le mode groupe (libellé qui nomme un ensemble de champs). Détecté seul pour un `Space.Compact`. */
  group?: boolean;
  style?: CSSProperties;
  children: ReactElement<ControlProps>;
}) {
  const baseId = useId();
  const child = isValidElement<ControlProps>(children) ? children : null;
  const isGroup = group ?? child?.type === Space.Compact;
  const fieldId = child?.props.id ?? `${baseId}-field`;
  const labelId = `${baseId}-label`;
  const helpId = help ? `${baseId}-help` : undefined;
  const errorId = error ? `${baseId}-error` : undefined;
  const describedBy =
    [child?.props['aria-describedby'], helpId, errorId].filter(Boolean).join(' ') || undefined;

  const control = child
    ? isGroup
      ? child
      : cloneElement(child, {
          id: fieldId,
          'aria-required': required || undefined,
          'aria-invalid': error ? true : undefined,
          'aria-describedby': describedBy,
        })
    : children;

  return (
    <div style={style}>
      <FieldLabel
        id={isGroup ? labelId : undefined}
        htmlFor={isGroup ? undefined : fieldId}
        required={required}
        optional={optional}
      >
        {label}
      </FieldLabel>
      {isGroup ? (
        <div role="group" aria-labelledby={labelId} aria-describedby={describedBy}>
          {control}
        </div>
      ) : (
        control
      )}
      {help && (
        <div
          id={helpId}
          style={{ marginTop: space.xs, fontSize: fontSize.xs, color: 'var(--ant-color-text-secondary)' }}
        >
          {help}
        </div>
      )}
      {error && (
        <div
          id={errorId}
          role="alert"
          style={{ marginTop: space.xs, fontSize: fontSize.sm, color: 'var(--ant-color-error)' }}
        >
          {error}
        </div>
      )}
    </div>
  );
}
