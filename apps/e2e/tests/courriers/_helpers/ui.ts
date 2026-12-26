import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Pilotage des composants Ant Design v5 utilisés par les écrans courrier.
 *
 * Hypothèses à vérifier en phase B :
 *  - Les options visibles d'un Select sont des `.ant-select-item-option` portant `title=<libellé>`
 *    (rc-select le pose pour un libellé texte) ; la liste d'accessibilité cachée (`role=option`,
 *    hauteur nulle) n'est volontairement PAS ciblée.
 *  - Un Select `showSearch` accepte la saisie dans son `input[role=combobox]` pour filtrer : on tape
 *    le libellé avant de cliquer, pour que l'option soit dans la fenêtre virtualisée.
 *  - Les toasts `App.useApp().message` sont rendus sous `.ant-message`.
 *  - Navigation « Registre » : un rail des modules (« Modules ») et un panneau des écrans du module
 *    courant (`.da-panel`). Le panneau démarre replié sous 1300 px : la fixture `page` de
 *    `./test` le déplie.
 */

/** Liste déroulante AntD actuellement ouverte. */
export function openDropdown(page: Page): Locator {
  return page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden)');
}

/**
 * Choisit `optionLabel` dans le Select dont `combobox` est l'input (`getByLabel(...)` ou `#id`).
 * Pour un Select multiple, la liste reste ouverte : on la ferme par Échap.
 */
export async function selectOption(
  page: Page,
  combobox: Locator,
  optionLabel: string,
  opts: { multiple?: boolean; search?: boolean } = {},
): Promise<void> {
  await combobox.click();
  if (opts.search !== false) await combobox.fill(optionLabel);
  const option = openDropdown(page).getByTitle(optionLabel, { exact: true });
  await expect(option).toBeVisible();
  await option.click();
  if (opts.multiple) await combobox.press('Escape');
}

/** Saisit une date `JJ/MM/AAAA` dans un DatePicker AntD (format de l'application). */
export async function fillDate(input: Locator, ddmmyyyy: string): Promise<void> {
  await input.click();
  await input.fill(ddmmyyyy);
  await input.press('Enter');
}

/** Toast AntD (`message.success/error/warning`) contenant `text`. */
export function toast(page: Page, text: string | RegExp): Locator {
  return page.locator('.ant-message').getByText(text);
}

/** Message d'erreur de validation d'un champ de formulaire AntD. */
export function fieldError(page: Page, text: string): Locator {
  return page.locator('.ant-form-item-explain-error').filter({ hasText: text });
}

/** Message de refus du `MenuPermissionGuard` (403), relayé tel quel par `apiJson` du web. */
export const FORBIDDEN_MESSAGE = "Vous n'avez pas accès à cette section.";

/**
 * Entrée du panneau de navigation. Le nom accessible commence par le libellé et peut être suivi du
 * compteur (« 2 à traiter »), d'où l'ancrage en tête seulement.
 * Le panneau ne montre que le module de la route courante : être sur un écran du même module.
 */
export function sidebarItem(page: Page, label: string): Locator {
  return page
    .locator('.da-panel')
    .getByRole('menuitem', { name: new RegExp(`^${escapeRegExp(label)}`) });
}

/** Panneau des écrans d'un module (« Docu-Courriers », « Réglages »). */
export function moduleNav(page: Page, moduleLabel: string): Locator {
  return page.getByRole('navigation', { name: moduleLabel, exact: true });
}

/** Entrée d'un panneau par son libellé exact (un compteur éventuel est toléré). */
export function navItem(scope: Locator, label: string): Locator {
  return scope.getByRole('menuitem', {
    name: new RegExp(`^${escapeRegExp(label)}(\\s*\\d+\\+?( à traiter)?)?$`),
  });
}

/** Fenêtre de confirmation (`modal.confirm`) portant ce titre. */
export function confirmDialog(page: Page, title: string): Locator {
  return page.getByRole('dialog').filter({ hasText: title });
}

/** État « Accès refusé » d'une liste ou d'une fiche dont la lecture est refusée (403). */
export function accessDenied(scope: Page | Locator): Locator {
  return scope.getByText(/Accès refusé\. Votre niveau d’accès/);
}

export function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Convertit `AAAA-MM-JJ` en `JJ/MM/AAAA` (format des DatePicker de l'application). */
export function isoToFr(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
