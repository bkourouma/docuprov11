import { Children, cloneElement, Fragment, isValidElement, type ReactNode } from 'react';

/**
 * Actions à plat : les fragments (`<>…</>`) sont déroulés, les valeurs vides écartées. Les clés
 * des éléments d'un fragment sont préfixées par le chemin du fragment : `Children.toArray` donne
 * « .0 », « .1 » à chaque niveau, et deux fragments voisins produiraient des clés en double.
 */
export function flattenActions(node: ReactNode, prefix = ''): ReactNode[] {
  return Children.toArray(node).flatMap((child) => {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      return flattenActions(child.props.children, `${prefix}${child.key ?? ''}/`);
    }
    return prefix && isValidElement(child)
      ? [cloneElement(child, { key: `${prefix}${child.key ?? ''}` })]
      : [child];
  });
}

/** Vrai si l'action est un élément portant `type="primary"` (bouton primaire). */
function isPrimaryAction(action: ReactNode): boolean {
  return isValidElement<{ type?: unknown }>(action) && action.props.type === 'primary';
}

/** Vrai si l'action est un élément portant `danger` (geste destructeur : jamais mis en avant). */
function isDangerAction(action: ReactNode): boolean {
  return isValidElement<{ danger?: unknown }>(action) && action.props.danger === true;
}

/**
 * Index de l'action qui reste visible quand les autres se rangent dans « Plus ». Un bouton
 * `danger` n'est jamais choisi tant qu'une autre action existe : la dernière action primaire
 * (hors danger) ; à défaut la PREMIÈRE action hors danger ; en dernier recours (tout est danger)
 * la dernière action. -1 si la liste est vide.
 */
export function pickVisibleActionIndex(actions: readonly ReactNode[]): number {
  for (let i = actions.length - 1; i >= 0; i--) {
    if (isPrimaryAction(actions[i]) && !isDangerAction(actions[i])) return i;
  }
  const firstSafe = actions.findIndex((a) => !isDangerAction(a));
  if (firstSafe >= 0) return firstSafe;
  return actions.length - 1;
}

/**
 * Éléments qui « activent » quelque chose dans le popover « Plus » : un clic ailleurs (marge,
 * texte, champ) ne le referme jamais.
 */
export const OVERFLOW_ACTIVATABLE_SELECTOR = 'button, a, [role="menuitem"]';

/** Préfixes de classe d'Ant Design, tels que `ConfigProvider` les donne (`getPrefixCls`). */
export interface PopupPrefixes {
  /** `getPrefixCls('dropdown')`, « ant-dropdown » par défaut. */
  dropdown: string;
  /** `getPrefixCls('popover')`, « ant-popover » par défaut (Popover ET Popconfirm). */
  popover: string;
}

/**
 * Sélecteurs CSS des popups imbriqués d'Ant Design 5, établis d'après le code installé
 * (antd 5.29, rc-dropdown 4.2, @rc-component/trigger 2.3, rc-menu 9.16) :
 *
 * - `trigger` : déclencheur reconnaissable AVANT le clic. `antd/lib/dropdown/dropdown.js` pose
 *   `${prefix}-trigger` sur l'enfant de TOUT `Dropdown`, ouvert ou non. `aria-haspopup` n'est posé
 *   que par rc-menu (titre de sous-menu, `rc-menu/lib/SubMenu`) ou par un déclencheur maison :
 *   ni Dropdown, ni Popover, ni Popconfirm, ni Tooltip ne le posent.
 * - `open` : déclencheur dont le popup est OUVERT. rc-dropdown (`lib/Dropdown.js`) ajoute
 *   `${dropdown}-open` à l'enfant tant que le menu est visible ; Tooltip (`antd/lib/tooltip`)
 *   ajoute `${prefixCls}-open` à l'enfant tant qu'il est ouvert, et Popover comme Popconfirm
 *   passent par Tooltip avec le préfixe du Popover : `${popover}-open`. Aucune marque statique
 *   n'existe pour Popover / Popconfirm : seul l'état ouvert, lu APRÈS le rendu, les révèle.
 *
 * `ant-tooltip-open` est volontairement exclu : une infobulle ne porte aucune interaction, et sur
 * mobile rc-trigger change le survol en clic (`hooks/useAction.js`), si bien qu'un bouton simple
 * coiffé d'une infobulle serait pris pour un déclencheur et « Plus » ne se fermerait plus.
 */
export function overflowPopupSelectors(p: PopupPrefixes): { trigger: string; open: string } {
  return {
    trigger: `.${p.dropdown}-trigger, [aria-haspopup]:not([aria-haspopup="false"])`,
    open: `.${p.dropdown}-open, .${p.popover}-open`,
  };
}

/** Ce qu'on sait d'un clic dans le contenu de « Plus » (lu dans le DOM par `PageHeader`). */
export interface OverflowClickFacts {
  /** Le clic a touché un bouton, un lien ou un élément de menu (`OVERFLOW_ACTIVATABLE_SELECTOR`). */
  activatable: boolean;
  /** Cet élément est un déclencheur reconnaissable au clic (sélecteur `trigger`). */
  staticTrigger: boolean;
  /** Au moment du clic, cet élément ancrait un popup ouvert : le clic le referme (bascule). */
  openBefore: boolean;
  /** Après le rendu qui suit le clic, cet élément ancre un popup ouvert : il vient de l'ouvrir. */
  openAfter: boolean;
  /** Après ce rendu, un popup ancré dans le contenu de « Plus » est encore ouvert. */
  nestedOpenAfter: boolean;
}

/**
 * Suite à donner à un clic dans le popover « Plus » :
 * - `keep` : il reste ouvert ;
 * - `close` : il se ferme maintenant ;
 * - `close-when-nested-closes` : il se fermera dès que plus aucun popup imbriqué n'est ouvert.
 */
export type OverflowClickOutcome = 'keep' | 'close' | 'close-when-nested-closes';

/**
 * Le popover « Plus » se ferme quand on active une action simple qu'il contient (il ne doit pas
 * rester ouvert derrière la modale qu'elle ouvre), mais PAS quand l'élément activé est le
 * déclencheur d'un popup imbriqué (Dropdown, Popconfirm, Popover…) : fermé, « Plus » masquerait
 * l'ancre du menu ou de la confirmation.
 *
 * Règle, sur des faits lus avant ET après le rendu qui suit le clic (`OverflowClickFacts`) :
 * 1. clic hors bouton / lien / élément de menu → `keep` ;
 * 2. déclencheur reconnu au clic (Dropdown, `aria-haspopup`), popup qu'il ancrait refermé par ce
 *    clic, ou popup qu'il vient d'ouvrir (Popconfirm, Popover) → `keep` ;
 * 3. sinon c'est une action : `close`, sauf si un popup imbriqué est encore ouvert après le clic
 *    (« OK » d'un Popconfirm asynchrone, qui reste ouvert le temps de la promesse ; bouton d'un
 *    formulaire dans un Popover) → `close-when-nested-closes`.
 *
 * Un clic dans le popup d'un enfant (élément du menu « DOCX », « OK » / « Annuler » d'un
 * Popconfirm) arrive aussi ici : React propage les événements à travers les portails. C'est une
 * action (règle 3) : le menu ou la confirmation se referme, « Plus » avec.
 *
 * @example overflowClickOutcome({ activatable: true, staticTrigger: true, openBefore: false, openAfter: true, nestedOpenAfter: true }) // 'keep' (bouton « DOCX »)
 * @example overflowClickOutcome({ activatable: true, staticTrigger: false, openBefore: false, openAfter: false, nestedOpenAfter: false }) // 'close'
 */
export function overflowClickOutcome(f: OverflowClickFacts): OverflowClickOutcome {
  if (!f.activatable) return 'keep';
  if (f.staticTrigger || f.openBefore || f.openAfter) return 'keep';
  return f.nestedOpenAfter ? 'close-when-nested-closes' : 'close';
}

/** Sépare l'action gardée visible (`inline`) des autres (`overflow`, ordre d'origine conservé). */
export function splitActions(actions: readonly ReactNode[]): {
  inline: ReactNode[];
  overflow: ReactNode[];
} {
  const keep = pickVisibleActionIndex(actions);
  return {
    inline: keep < 0 ? [] : [actions[keep]],
    overflow: actions.filter((_, i) => i !== keep),
  };
}

/**
 * Le fil d'Ariane de la page répète-t-il la fin de celui de la barre ? Même écran en dernier, et
 * chacun de ses libellés déjà dans la barre, dans l'ordre. Un fil identique est toujours redondant ;
 * un fil plus court reste affiché s'il porte un lien (la barre n'en a aucun).
 */
export function breadcrumbRepeatsBar(
  page: readonly { label: string; href?: string }[],
  bar: readonly string[],
): boolean {
  const norm = (label: string) => label.trim().toLocaleLowerCase();
  const own = page.map((c) => norm(c.label));
  const shown = bar.map(norm);
  if (own.length === 0 || shown.length === 0 || own[own.length - 1] !== shown[shown.length - 1]) return false;
  if (own.length === shown.length && own.every((label, i) => label === shown[i])) return true;
  if (page.slice(0, -1).some((c) => c.href)) return false;
  let from = 0;
  return own.every((label) => {
    const at = shown.indexOf(label, from);
    from = at + 1;
    return at >= 0;
  });
}
