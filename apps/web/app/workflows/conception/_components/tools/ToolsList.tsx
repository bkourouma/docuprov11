'use client';

import {
  CheckCircleOutlined,
  EditOutlined,
  EyeOutlined,
  StopOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';
import { WfToolSideEffect } from '@archivage/types';
import { useT } from '../../../../i18n/LocaleProvider';
import { sideEffectLabel, toolRiskNote } from '../../../_lib/guardrails-logic';
import { rowError, usedByLabel, type EditRow } from './tools-logic';

export interface ToolsListProps {
  rows: readonly EditRow[];
  /** Outil -> noms des étapes de la dernière version qui l'utilisent. */
  usedBy: ReadonlyMap<string, readonly string[]>;
  busy?: boolean;
  onToggle(toolKey: string, granted: boolean): void;
  onMaxCalls(toolKey: string, text: string): void;
}

function effectIcon(sideEffect: number): ReactNode {
  if (sideEffect === WfToolSideEffect.Read) return <EyeOutlined aria-hidden="true" />;
  if (sideEffect === WfToolSideEffect.ReversibleWrite) return <EditOutlined aria-hidden="true" />;
  return <WarningOutlined aria-hidden="true" />;
}

function effectClass(sideEffect: number): string {
  if (sideEffect === WfToolSideEffect.Read) return 'wft-effect wft-effect--read';
  if (sideEffect === WfToolSideEffect.ReversibleWrite) return 'wft-effect wft-effect--write';
  return 'wft-effect wft-effect--danger';
}

/** Identifiant HTML sûr dérivé de la clé (texte venant de l'API : on ne garde que des caractères inoffensifs). */
function safeId(key: string, index: number): string {
  return `wft-${index}-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

/**
 * Liste des outils du catalogue fusionnés aux autorisations. Un seul balisage : tableau sur grand écran,
 * cartes empilées sous 768 px (CSS). Tout texte de l'API est affiché en texte brut (échappé par React).
 */
export function ToolsList({ rows, usedBy, busy = false, onToggle, onMaxCalls }: ToolsListProps) {
  const { t, locale } = useT();
  return (
    <table className="wft-table">
      <caption className="wf-sr-only">{t('Outils du catalogue et autorisations pour ce workflow')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('Autoriser')}</th>
          <th scope="col">{t('Outil')}</th>
          <th scope="col">{t('Effet')}</th>
          <th scope="col">{t('Validation humaine')}</th>
          <th scope="col">{t('Statut')}</th>
          <th scope="col">{t('Plafond d’appels par instance')}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => {
          const id = safeId(r.toolKey, i);
          const usedNames = usedBy.get(r.toolKey) ?? [];
          const error = rowError(r, t, locale);
          const availabilityError = error !== undefined && r.granted && !r.isEnabled ? error : undefined;
          const maxError = error !== undefined && !availabilityError ? error : undefined;
          const cannotGrant = !r.granted && !r.isEnabled;
          const checkDisabled = busy || cannotGrant;
          const descIds = [
            availabilityError ? `${id}-avail` : null,
            cannotGrant ? `${id}-why` : null,
            usedNames.length > 0 ? `${id}-used` : null,
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <tr key={r.toolKey} className={r.granted ? 'wft-row wft-row--granted' : 'wft-row'}>
              <td data-label={t('Autoriser')} className="wft-cell-check">
                <input
                  id={`${id}-check`}
                  type="checkbox"
                  className="wft-checkbox"
                  checked={r.granted}
                  disabled={checkDisabled}
                  aria-describedby={descIds || undefined}
                  onChange={(e) => onToggle(r.toolKey, e.target.checked)}
                />
                <label htmlFor={`${id}-check`} className="wft-check-label">
                  {t('Autoriser')}
                  <span className="wf-sr-only"> {t('l’outil {label}', { label: r.label })}</span>
                </label>
              </td>
              <th scope="row" data-label={t('Outil')} className="wft-cell-tool">
                <div className="wft-tool-inner">
                <span className="wft-tool-label">{r.label}</span>
                <code className="wft-tool-key">{r.toolKey}</code>
                {r.description ? <span className="wft-tool-desc">{r.description}</span> : null}
                {usedNames.length > 0 ? (
                  <span id={`${id}-used`} className="wft-used">
                    {usedByLabel(usedNames, t)}
                  </span>
                ) : null}
                {cannotGrant ? (
                  <span id={`${id}-why`} className="wft-note">
                    {t(
                      'Désactivé dans le catalogue : cet outil ne peut pas être autorisé tant qu’un administrateur ne l’a pas réactivé.',
                    )}
                  </span>
                ) : null}
                {availabilityError ? (
                  <span id={`${id}-avail`} className="wft-error">
                    {availabilityError}
                  </span>
                ) : null}
                </div>
              </th>
              <td data-label={t('Effet')}>
                <span className={effectClass(r.sideEffect)}>
                  {effectIcon(r.sideEffect)} {sideEffectLabel(r.sideEffect, t)}
                </span>
                <span className="wft-note">{toolRiskNote(r, t)}</span>
              </td>
              <td data-label={t('Validation humaine')}>{r.requiresValidation ? t('Requise') : t('Non requise')}</td>
              <td data-label={t('Statut')}>
                {r.orphan ? (
                  <span className="wft-status wft-status--off">
                    <StopOutlined aria-hidden="true" /> {t('Absent du catalogue')}
                  </span>
                ) : r.isEnabled ? (
                  <span className="wft-status wft-status--on">
                    <CheckCircleOutlined aria-hidden="true" /> {t('Activé')}
                  </span>
                ) : (
                  <span className="wft-status wft-status--off">
                    <StopOutlined aria-hidden="true" /> {t('Désactivé')}
                  </span>
                )}
              </td>
              <td data-label={t('Plafond d’appels par instance')}>
                <label htmlFor={`${id}-max`} className="wf-sr-only">
                  {t('Plafond d’appels par instance pour {label} (vide : illimité)', { label: r.label })}
                </label>
                <input
                  id={`${id}-max`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="wft-input"
                  placeholder={t('Illimité')}
                  value={r.maxCallsText}
                  disabled={busy || !r.granted}
                  aria-invalid={maxError ? true : undefined}
                  aria-describedby={maxError ? `${id}-max-err` : undefined}
                  onChange={(e) => onMaxCalls(r.toolKey, e.target.value)}
                />
                {maxError ? (
                  <span id={`${id}-max-err`} className="wft-error">
                    {maxError}
                  </span>
                ) : null}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
