/**
 * Raccourcis clavier de la modale d’indexation : ←/↑ et →/↓ changent de document, Entrée enregistre.
 *
 * Logique pure (sans DOM réel) pour pouvoir la tester : la cible est décrite par un objet minimal
 * que `HTMLElement` satisfait.
 */

/** Ce que la logique lit d’un élément du DOM. */
export interface ShortcutTarget {
  tagName?: string;
  isContentEditable?: boolean;
  closest?(selector: string): unknown;
  matches?(selector: string): boolean;
}

export interface ShortcutEvent {
  key: string;
  defaultPrevented?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  target?: ShortcutTarget | null;
}

/** Adapte un événement clavier du navigateur à la description lue par la logique. */
export function toShortcutEvent(e: KeyboardEvent): ShortcutEvent {
  return {
    key: e.key,
    defaultPrevented: e.defaultPrevented,
    ctrlKey: e.ctrlKey,
    altKey: e.altKey,
    metaKey: e.metaKey,
    target: e.target as ShortcutTarget | null,
  };
}

/**
 * Éléments dans lesquels une flèche garde son sens propre : la visionneuse (elle gère ses
 * flèches), les onglets, les listes déroulantes et sélecteurs de date, et tout contrôle qui
 * traite lui-même les flèches (interrupteur, curseur, bouton radio, option, liste, champ
 * numérique, entrée de menu).
 */
const OWN_ARROWS_SELECTOR = [
  '.da-pdf',
  '[role="tab"]',
  '[role="switch"]',
  '[role="slider"]',
  '[role="radio"]',
  '[role="option"]',
  '[role="combobox"]',
  '[role="listbox"]',
  '[role="spinbutton"]',
  '[role="menuitem"]',
  '.ant-select',
  '.ant-picker',
  '.ant-tree-select',
].join(',');

/**
 * Éléments dans lesquels Entrée et Espace gardent leur sens propre : ceux de la liste
 * précédente, plus les contrôles activables (Entrée les active). Les flèches, elles, ne sont pas
 * prises par un simple bouton ou lien : le focus y reste après un clic, et les ignorer figeait la
 * navigation entre documents.
 */
const OWN_ACTIVATION_SELECTOR = [OWN_ARROWS_SELECTOR, 'button', 'a', '[role="button"]'].join(',');

/** Fond de la modale : seuls endroits où Entrée vaut « enregistrer ». */
const MODAL_BACKGROUND_SELECTOR = '.ant-modal-wrap, .ant-modal, .ant-modal-content, .ant-modal-body';

const EDITABLE_TAGS = new Set(['input', 'textarea', 'select']);

/**
 * Vrai quand le gestionnaire global doit laisser la touche tranquille : un autre gestionnaire l’a
 * déjà prise (`defaultPrevented`), une touche de commande est enfoncée (Alt+← = retour du
 * navigateur), ou la cible est un élément qui sait déjà quoi faire de la touche (un bouton garde
 * Entrée et Espace, mais pas les flèches).
 */
export function shouldIgnoreShortcut(e: ShortcutEvent): boolean {
  if (e.defaultPrevented) return true;
  if (e.ctrlKey || e.altKey || e.metaKey) return true;
  const t = e.target;
  if (!t) return false;
  if (t.isContentEditable) return true;
  if (t.tagName && EDITABLE_TAGS.has(t.tagName.toLowerCase())) return true;
  const own = e.key === 'Enter' || e.key === ' ' ? OWN_ACTIVATION_SELECTOR : OWN_ARROWS_SELECTOR;
  return !!t.closest?.(own) || !!t.closest?.('[contenteditable="true"]');
}

/** Vrai quand la cible est le fond de la modale (ou la page derrière), pas un contrôle. */
export function isModalBackground(t: ShortcutTarget | null | undefined): boolean {
  if (!t) return true;
  const tag = t.tagName?.toLowerCase();
  if (tag === 'body' || tag === 'html') return true;
  return !!t.matches?.(MODAL_BACKGROUND_SELECTOR);
}

export type ShortcutAction = 'previous' | 'next' | 'save' | null;

/**
 * Action déclenchée par une touche. Entrée n’enregistre que si le focus est sur le fond de la
 * modale ; les flèches valent partout où `shouldIgnoreShortcut` le laisse passer. Une autre
 * boîte de dialogue ouverte par-dessus (confirmation) suspend tout.
 */
export function shortcutAction(
  e: ShortcutEvent,
  opts: { otherDialogOpen?: boolean; dir?: 'ltr' | 'rtl' } = {},
): ShortcutAction {
  if (opts.otherDialogOpen) return null;
  if (shouldIgnoreShortcut(e)) return null;
  // En écriture de droite à gauche, « suivant » est à gauche : les flèches horizontales s'inversent.
  const forward = opts.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backward = opts.dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  if (e.key === 'ArrowDown' || e.key === forward) return 'next';
  if (e.key === 'ArrowUp' || e.key === backward) return 'previous';
  if (e.key === 'Enter' && isModalBackground(e.target)) return 'save';
  return null;
}
