/**
 * AntD recopie `aria-required` sur l'enveloppe d'une liste déroulante, où l'attribut n'est pas
 * permis (axe `aria-allowed-attr`). Il a sa place sur la saisie (`combobox`).
 */
export const REQUIRED_WRAPPER_SELECTOR = '.ant-select[aria-required]';

interface AttributeHolder {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
}

export interface SelectWrapper extends AttributeHolder {
  removeAttribute(name: string): void;
  querySelector(selector: string): AttributeHolder | null;
}

/** Sans saisie où le porter, l'attribut est laissé en place : l'information ne se perd pas. */
export function relocateRequired(wrapper: SelectWrapper): void {
  const value = wrapper.getAttribute('aria-required');
  const input = value === null ? null : wrapper.querySelector('input[role="combobox"]');
  if (value === null || !input) return;
  if (input.getAttribute('aria-required') === null) input.setAttribute('aria-required', value);
  wrapper.removeAttribute('aria-required');
}
