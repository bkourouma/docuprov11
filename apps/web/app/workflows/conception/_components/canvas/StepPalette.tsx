'use client';

import type { DragEvent } from 'react';
import type { WfTaskTypeKey } from '@archivage/types';
import { useT } from '../../../../i18n/LocaleProvider';
import { stepTypeLabel } from '../../../_lib/labels';
import { paletteItems } from './canvas-logic';
import { StepTypeIcon } from './step-visuals';
import { STEP_DRAG_MIME } from './types';

export interface StepPaletteProps {
  disabled: boolean;
  onAdd(type: WfTaskTypeKey): void;
}

/** Palette des types d'étape : clic/Entrée pour ajouter, ou glisser-déposer vers le canevas. */
export function StepPalette({ disabled, onAdd }: StepPaletteProps) {
  const { t } = useT();
  const onDragStart = (event: DragEvent<HTMLButtonElement>, type: WfTaskTypeKey) => {
    event.dataTransfer.setData(STEP_DRAG_MIME, type);
    event.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <section className="wfc-palette" aria-labelledby="wfc-palette-title">
      <h2 id="wfc-palette-title" className="wfc-palette-title">
        {t('Ajouter une étape')}
      </h2>
      {disabled && <p className="wfc-palette-note">{t('Version en lecture seule')}</p>}
      <ul className="wfc-palette-list">
        {paletteItems(t).map(({ type, description }) => (
          <li key={type}>
            <button
              type="button"
              className="wfc-palette-btn"
              disabled={disabled}
              draggable={!disabled}
              onDragStart={(e) => onDragStart(e, type)}
              onClick={() => onAdd(type)}
            >
              <span className="wfc-palette-icon">
                <StepTypeIcon type={type} />
              </span>
              <span className="wfc-palette-text">
                <span className="wfc-palette-label">
                  {stepTypeLabel(type, t)}
                  {type === 'agent' && <span className="wfc-badge wfc-badge--ai">{t('IA')}</span>}
                </span>
                <span className="wfc-palette-desc">{description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
