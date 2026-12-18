'use client';

import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import { Breadcrumb, Button, ConfigProvider, Dropdown, Grid, Typography } from 'antd';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { fadeUp } from '../theme/motion';
import { icons, type IconName } from '../theme/icons';
import { colors, fontSize, radii, shadows } from '../theme/tokens';
import { resolveBreadcrumb } from './nav';
import {
  OVERFLOW_ACTIVATABLE_SELECTOR,
  flattenActions,
  overflowClickOutcome,
  overflowPopupSelectors,
  splitActions,
} from './page-header-logic';
import { usePageTitle } from './usePageTitle';
import { useT } from '../i18n/LocaleProvider';

export interface Crumb {
  label: string;
  href?: string;
}

/** Au-delà de ce nombre d'actions, les actions secondaires se rangent dans « Plus » en mobile. */
const MAX_INLINE_ACTIONS = 3;

/**
 * En-tête de page standard, utilisé sur toutes les pages pour la cohérence :
 * fil d'Ariane optionnel, titre (display), actions à droite. Les actions passent
 * sous le titre en mobile.
 *
 * Le titre porte seul l'en-tête : la pastille d'icône qui le précédait a été retirée. La
 * prop `icon` reste acceptée mais n'est plus rendue — l'icône de l'écran vit dans la
 * navigation, pas à côté de son nom.
 *
 * Le titre est aussi posé comme titre d'onglet (« Écran — DocuPro ») tant que l'en-tête est
 * monté, quand il est une chaîne.
 *
 * Fil d'Ariane (`breadcrumb`) : la barre supérieure en affiche déjà un (module / geste / écran)
 * dès 992 px. Un fil d'Ariane de page qui répète EXACTEMENT celui de la barre n'est donc pas
 * rendu à ces largeurs ; un fil différent (écran fils, retour à la fiche) l'est toujours.
 *
 * Actions : au-delà de trois, sous 768 px, une seule reste visible : la dernière action
 * primaire (`type="primary"`, fragments déroulés), à défaut la première action qui n'est pas
 * `danger` (un bouton `danger` n'est jamais mis en avant). Les autres se rangent dans un bouton
 * « Plus » (popover, refermé dès qu'on active une action simple, laissé ouvert sur le déclencheur
 * d'un Dropdown, Popconfirm ou Popover imbriqué : voir `overflowClickOutcome`).
 * `collapseActions={false}` garde toutes les actions en ligne.
 *
 * Pas de sous-titre : les descriptions grises sous les titres d'écran ont été retirées de
 * toute l'application (2026-09-08). Ne pas réintroduire de prop `description` ici.
 */
export function PageHeader({
  title,
  breadcrumb,
  actions,
  collapseActions = true,
}: {
  title: ReactNode;
  /** @deprecated Ignorée (jamais rendue) : l'icône de l'écran vit dans la navigation. */
  icon?: IconName;
  breadcrumb?: Crumb[];
  actions?: ReactNode;
  /**
   * Sous 768 px, range dans « Plus » les actions autres que la primaire (à défaut, la première hors `danger`)
   * quand il y en a plus de trois. `false` : comportement d'avant (toutes en ligne). Défaut : `true`.
   */
  collapseActions?: boolean;
}) {
  const { t, dir } = useT();
  const screens = Grid.useBreakpoint();
  const stacked = !screens.sm;
  const pathname = usePathname();

  usePageTitle(
    typeof title === 'string' ? title : typeof title === 'number' ? String(title) : undefined,
  );

  // Le menu « Plus » n'existe qu'une fois monté : le rendu serveur et le premier rendu client
  // gardent toutes les actions en ligne (pas d'écart d'hydratation).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // Le popover « Plus » se ferme dès qu'on active une action simple qu'il contient (il ne doit pas
  // rester ouvert derrière une modale), jamais sur le déclencheur d'un popup imbriqué (Dropdown,
  // Popconfirm…) : règle et sources dans `overflowClickOutcome` / `overflowPopupSelectors`.
  const [moreOpen, setMoreOpen] = useState(false);
  const { getPrefixCls } = useContext(ConfigProvider.ConfigContext);
  const popupSel = overflowPopupSelectors({
    dropdown: getPrefixCls('dropdown'),
    popover: getPrefixCls('popover'),
  });
  // Décision différée (minuterie) ou fermeture qui attend la fin d'un popup imbriqué (observateur).
  const pendingClose = useRef<{ timer?: number; observer?: MutationObserver }>({});
  const cancelPendingClose = useCallback(() => {
    const pending = pendingClose.current;
    if (pending.timer !== undefined) window.clearTimeout(pending.timer);
    pending.observer?.disconnect();
    pendingClose.current = {};
  }, []);
  useEffect(() => cancelPendingClose, [cancelPendingClose]);
  useEffect(() => {
    if (!moreOpen) cancelPendingClose();
  }, [moreOpen, cancelPendingClose]);

  const onOverflowClick = (e: ReactMouseEvent<HTMLDivElement> | ReactKeyboardEvent<HTMLDivElement>) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    const hit = target.closest(OVERFLOW_ACTIVATABLE_SELECTOR);
    // Rien d'activé (marge, texte) : aucune décision, une fermeture en attente le reste.
    if (!hit) return;
    const container = e.currentTarget;
    // Lu AVANT le rendu qui suit le clic : marque statique du Dropdown, popup déjà ouvert.
    const staticTrigger = hit.closest(popupSel.trigger) !== null;
    const openBefore = hit.closest(popupSel.open) !== null;
    cancelPendingClose();
    // Lu APRÈS ce rendu : React 19 applique les mises à jour d'un clic dans une microtâche, une
    // macrotâche passe après ; le Popconfirm / Popover ouvert par ce clic porte alors sa classe
    // « -open ».
    const timer = window.setTimeout(() => {
      pendingClose.current = {};
      const nestedOpen = () => container.querySelector(popupSel.open) !== null;
      const outcome = overflowClickOutcome({
        activatable: true,
        staticTrigger,
        openBefore,
        openAfter: hit.closest(popupSel.open) !== null,
        nestedOpenAfter: nestedOpen(),
      });
      if (outcome === 'close') {
        setMoreOpen(false);
      } else if (outcome === 'close-when-nested-closes') {
        const observer = new MutationObserver(() => {
          if (nestedOpen()) return;
          cancelPendingClose();
          setMoreOpen(false);
        });
        observer.observe(container, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['class'],
        });
        pendingClose.current = { observer };
      }
    }, 0);
    pendingClose.current = { timer };
  };

  const list = flattenActions(actions);
  const narrow = mounted && screens.md === false;
  const collapse = collapseActions && narrow && list.length > MAX_INLINE_ACTIONS;
  const { inline, overflow } = collapse ? splitActions(list) : { inline: list, overflow: [] };
  // « Plus » disparu (écran élargi, actions moins nombreuses) : il ne se rouvrira pas tout seul
  // quand il reviendra.
  useEffect(() => {
    if (!collapse) setMoreOpen(false);
  }, [collapse]);

  // Fil d'Ariane de page identique à celui de la barre (visible dès 992 px) : redondant.
  const barCrumbs = screens.lg === true ? resolveBreadcrumb(pathname, t) : [];
  const repeatsBar =
    !!breadcrumb &&
    barCrumbs.length === breadcrumb.length &&
    barCrumbs.every((label, i) => label === breadcrumb[i]?.label);
  const showBreadcrumb = !!breadcrumb && breadcrumb.length > 0 && !repeatsBar;

  return (
    <motion.header variants={fadeUp} initial="hidden" animate="show" style={{ marginBottom: 20 }}>
      {showBreadcrumb && (
        <Breadcrumb
          // `anywhere` (et non `break-word`) réduit aussi la largeur minimale : un libellé d'un seul
          // mot très long se coupe au lieu de faire défiler la page.
          style={{ marginBottom: 10, fontSize: fontSize.sm, overflowWrap: 'anywhere' }}
          items={breadcrumb.map((c) => ({
            title: c.href ? <Link href={c.href}>{c.label}</Link> : c.label,
          }))}
        />
      )}
      <div
        style={{
          display: 'flex',
          flexDirection: stacked ? 'column' : 'row',
          // Centré dans une rangée de 36 px (la hauteur d'un bouton) : le titre garde la même
          // assise qu'il y ait des actions à droite ou non.
          alignItems: stacked ? 'stretch' : 'center',
          minHeight: stacked ? undefined : 36,
          justifyContent: 'space-between',
          // Rangée à passage à la ligne : quand titre et actions ne tiennent pas côte à côte, les
          // actions passent SOUS le titre (alignées à gauche) au lieu d'écraser le titre.
          flexWrap: 'wrap',
          columnGap: 16,
          rowGap: stacked ? 16 : 12,
        }}
      >
        {/* Le titre part de sa largeur naturelle (texte sur une ligne). Il ne partage la rangée avec
            les actions que si les deux tiennent ensemble (`flexWrap`) : il n'est donc jamais écrasé.
            `minWidth: 0` + `maxWidth: 100%` : un mot plus long que la page (nom de fichier) se
            coupe au lieu de la faire défiler. */}
        <div style={{ flex: '0 1 auto', minWidth: 0, maxWidth: '100%' }}>
          {/* Titre d'écran : Archivo étroit et gras (`.da-display`), 30 px — 24 px sous 576 px
              (`stacked`), quand la rangée passe en colonne, pour qu'un titre long ne prenne pas
              trois lignes. */}
          <Typography.Title
            level={1}
            className="da-display"
            style={{
              margin: 0,
              // Un mot ne se coupe que s'il est seul sur sa ligne et plus large qu'elle.
              overflowWrap: 'break-word',
              wordBreak: 'normal',
              fontSize: stacked ? fontSize.xl : fontSize.xxl,
              fontWeight: 700,
              lineHeight: 1.1,
              textWrap: 'balance',
            }}
          >
            {title}
          </Typography.Title>
        </div>
        {actions && (
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              alignItems: 'center',
              // Largeur naturelle tant qu'elle tient ; sinon l'ensemble passe sous le titre puis
              // se replie sur plusieurs rangées (jamais plus large que la page).
              flex: '0 1 auto',
              minWidth: 0,
              maxWidth: '100%',
            }}
          >
            {collapse && (
              <Dropdown
                trigger={['click']}
                placement={dir === 'rtl' ? 'bottomRight' : 'bottomLeft'}
                open={moreOpen}
                onOpenChange={setMoreOpen}
                // Le popover porte les actions telles quelles (boutons arbitraires) : on ignore
                // le menu d'origine, vide.
                popupRender={() => (
                  <div
                    onClick={onOverflowClick}
                    // Entrée sur un élément de menu imbriqué : rc-menu n'émet pas de clic, on
                    // passe par la même décision (les boutons natifs émettent déjà leur clic).
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        e.target instanceof Element &&
                        e.target.closest('[role="menuitem"]')
                      ) {
                        onOverflowClick(e);
                      }
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'stretch',
                      gap: 8,
                      minWidth: 200,
                      maxWidth: 'calc(100vw - 32px)',
                      padding: 12,
                      background: colors.bgContainer,
                      borderRadius: radii.lg,
                      boxShadow: shadows.popover,
                    }}
                  >
                    {overflow}
                  </div>
                )}
              >
                <Button aria-label={t('Plus d’actions')} icon={<icons.chevronDown size={16} />}>
                  {t('Plus')}
                </Button>
              </Dropdown>
            )}
            {inline}
          </div>
        )}
      </div>
    </motion.header>
  );
}
