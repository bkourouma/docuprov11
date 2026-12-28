import type { CheckboxProps } from 'antd';
import type { TFunction } from '../../i18n/types';

type NamedCheckbox = Partial<CheckboxProps> & { 'aria-label': string };

/**
 * Noms accessibles des cases à cocher d'un tableau AntD (WCAG 4.1.2) : sans eux, un lecteur d'écran
 * annonce une case sans dire ce qu'elle sélectionne. `labelOf` donne le libellé de la ligne.
 */
export function selectionLabels<T>(t: TFunction, labelOf: (row: T) => string) {
  return {
    getCheckboxProps: (row: T): NamedCheckbox => ({
      'aria-label': t('Sélectionner {label}', { label: labelOf(row) }),
    }),
    getTitleCheckboxProps: (): NamedCheckbox => ({ 'aria-label': t('Tout sélectionner') }),
  };
}
