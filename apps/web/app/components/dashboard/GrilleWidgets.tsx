'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Tooltip, Typography } from 'antd';
import {
  ResponsiveGridLayout,
  useContainerWidth,
  type Layout,
  type ResponsiveLayouts,
} from 'react-grid-layout';
import { icons, iconDefaults } from '../../theme/icons';
import { useT } from '../../i18n/LocaleProvider';
import { EmptyState } from '../EmptyState';
import { fontSize, radii, space } from '../../theme/tokens';
import { HauteurImposee } from './HauteurImposee';
import {
  GEOMETRIE_GRILLE,
  modeGrille,
  styleCadre,
  styleCellule,
  styleContenu,
  styleGrilleLecture,
  type ModeGrille,
} from './styleWidget';

import 'react-grid-layout/css/styles.css';

/**
 * Grille de tableau de bord personnalisable (react-grid-layout v2, API à hooks — `WidthProvider`
 * appartient à l'entrée `legacy` et n'est pas repris ici).
 *
 * **Partagée entre Docu-Courriers et Docu-Archives.** Elle ne connaît ni les widgets ni leurs
 * données : le module appelant fournit un contexte opaque `ctx` et la fonction `rendre` qui
 * transforme un identifiant en vue. La grille ne gère que le placement, l'édition et la remontée
 * des positions — ce qui évite d'entretenir deux copies d'une mécanique dont les subtilités sont
 * coûteuses (cf. le point de rupture ci-dessous).
 *
 * **Une seule grille, sur 12 colonnes, à toutes les largeurs.** C'est le point important, et il
 * corrige un bug de fond : la grille était auparavant déclinée en quatre points de rupture
 * (`lg`/`md`/`sm`/`xs`, 12/12/6/4 colonnes) alors que l'agencement enregistré, lui, n'en a jamais
 * eu qu'un. Or la bibliothèque range les déplacements sous le point de rupture COURANT
 * (`layouts[breakpoint]`) et laisse les autres intacts : relire `layouts.lg` en dur, comme on le
 * faisait, ne remontait donc RIEN dès que la grille n'était pas sur `lg` — un portable 1440 y
 * suffit, une fois le menu latéral (264 px) et les gouttières (64 px) déduits, le conteneur tombe
 * à ~1100 px, soit `md`. L'utilisateur réorganisait son tableau de bord, cliquait
 * « Enregistrer », et l'agencement d'ORIGINE était réécrit tel quel.
 *
 * Supprimer les points de rupture supprime la classe entière de défauts : ce qui est composé est
 * exactement ce qui est enregistré, puis exactement ce qui est réaffiché, quelle que soit la
 * taille de l'écran. La grille ne se réorganise plus en cours de route — elle se contente de
 * rétrécir, la largeur des colonnes étant dérivée du conteneur mesuré.
 *
 * Contrepartie assumée : sur un écran étroit, une mise en page composée côte à côte le reste, au
 * lieu de s'empiler d'elle-même. Elle demeure bornée par les `minW` du catalogue, et les
 * agencements livrés placent l'essentiel des widgets sur 12 colonnes — l'empilement y est donc
 * déjà le comportement par défaut.
 *
 * **Trois rendus pour une même géométrie** (`styleWidget.ts`) :
 *
 *  - **édition** (768 px et plus) : react-grid-layout, cellules à hauteur FIXE dont le contenu
 *    défile à l'intérieur. C'est ce que l'on glisse, redimensionne et enregistre ;
 *  - **lecture** (768 px et plus) : une grille CSS aux mêmes colonnes, gouttières et positions, où
 *    la hauteur enregistrée n'est plus qu'un plancher. Voir plus bas ;
 *  - **compact** (sous 768 px) : widgets empilés à hauteur naturelle.
 *
 * **Pourquoi la lecture ne passe plus par react-grid-layout.** Une cellule de hauteur fixe cache
 * tout ce qui dépasse derrière un défilement interne, et aucune hauteur fixe ne convient : celle du
 * contenu change avec la largeur (les colonnes d'une zone s'empilent sous 992 px, un texte passe
 * sur deux lignes) et avec les données (une alerte en plus, dix lignes au lieu de trois). Relever
 * les hauteurs livrées ne réglait donc qu'une largeur et qu'un jeu de données — et rien pour qui a
 * déjà enregistré son agencement. En lecture, les lignes de la grille s'étirent sur leur contenu :
 * rien n'est caché, quelles que soient la largeur, les données et les hauteurs enregistrées.
 *
 * Conséquence à connaître : un widget peut être plus haut en lecture qu'en édition. La hauteur
 * réglée à la poignée reste la hauteur MINIMALE du widget, pas sa hauteur exacte.
 */
const COLONNES_PERSISTEES = GEOMETRIE_GRILLE.colonnes;
/** Point de rupture unique : `0` le rend toujours actif, quelle que soit la largeur mesurée. */
const RUPTURE = 'base';
const POINTS_DE_RUPTURE = { [RUPTURE]: 0 } as const;
const COLONNES = { [RUPTURE]: COLONNES_PERSISTEES } as const;
const HAUTEUR_LIGNE = GEOMETRIE_GRILLE.hauteurLigne;
const MARGE: readonly [number, number] = [GEOMETRIE_GRILLE.marge, GEOMETRIE_GRILLE.marge];
/** Zone d'un cadre où un clic ne doit jamais amorcer un glissement (boutons du cadre d'édition). */
const CLASSE_SANS_GLISSER = 'tdb-sans-glisser';
/** Classe du conteneur : elle borne les correctifs de style ci-dessous à cette grille. */
const CLASSE_GRILLE = 'da-grille-widgets';

/**
 * Correctifs de la feuille livrée par react-grid-layout, qui code deux valeurs hors palette :
 * un fantôme de placement `background: red` et des poignées de redimensionnement en
 * `rgba(0,0,0,.4)`, invisibles sur fond sombre. On ne redéfinit que les couleurs et le rayon —
 * la géométrie et la règle « poignée révélée au survol » de la bibliothèque restent en place,
 * c'est ce qui les garde discrètes. React 19 hisse et déduplique cette feuille via `href`.
 */
const CORRECTIFS_GRILLE = `
.${CLASSE_GRILLE} .react-grid-item.react-grid-placeholder {
  background: var(--ant-color-primary);
  opacity: 0.12;
  border-radius: ${radii.card}px;
}
.${CLASSE_GRILLE} .react-grid-item > .react-resizable-handle::after {
  border-right-color: var(--ant-color-text-quaternary);
  border-bottom-color: var(--ant-color-text-quaternary);
}
.${CLASSE_GRILLE} .react-grid-item:hover > .react-resizable-handle::after {
  border-right-color: var(--ant-color-primary);
  border-bottom-color: var(--ant-color-primary);
}
`;

/** Position d'un widget dans la grille — la seule chose qui soit persistée, avec son id. */
export interface PlacementWidget {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Widget placé, enrichi des métadonnées du catalogue serveur (jamais du JSON stocké). */
export interface WidgetPlace extends PlacementWidget {
  titre: string;
  minW: number;
  minH: number;
}

export function GrilleWidgets<Ctx>({
  widgets,
  ctx,
  edition,
  onLayoutChange,
  onInteraction,
  onRetirer,
  onDeplacer,
  videAction,
  rendre,
  connu,
}: {
  widgets: WidgetPlace[];
  ctx: Ctx;
  edition: boolean;
  onLayoutChange: (placements: PlacementWidget[]) => void;
  /**
   * Appelée quand l'utilisateur commence à glisser ou à redimensionner un widget. Permet à
   * l'appelant de distinguer ce geste de la remise en forme que la grille applique d'elle-même
   * (tassement vertical) à l'entrée en édition, et qui remonte aussi par `onLayoutChange`.
   */
  onInteraction?: () => void;
  onRetirer: (id: string) => void;
  /**
   * Alternative au glisser-déposer : avec `edition`, chaque cadre porte « Monter » et
   * « Descendre » (ordre de lecture : de haut en bas, puis de gauche à droite). C'est à
   * l'appelant de recalculer les positions. Sans cette prop, aucun bouton n'est ajouté.
   */
  onDeplacer?: (id: string, sens: 'monter' | 'descendre') => void;
  /** Action proposée sous « Aucun widget affiché » (ex. « Ajouter un widget »). */
  videAction?: ReactNode;
  /** Vue d'un widget. Le module appelant est seul à connaître ses données. */
  rendre: (id: string, ctx: Ctx) => ReactNode;
  /** L'identifiant est-il rendu par CETTE version du frontend ? */
  connu: (id: string) => boolean;
}) {
  const { t } = useT();
  // La v2 exige une largeur explicite : ce hook mesure le conteneur et la fournit.
  const { width, mounted, containerRef } = useContainerWidth();

  /**
   * Les graphiques (G2, `autoFit`) ne se recalent que sur l'évènement `resize` de la FENÊTRE.
   * Or la grille change de largeur sans que la fenêtre bouge : à la première mesure (le hook
   * part de 1280 px), puis à chaque repli ou dépli du panneau de navigation. Sans ce relais, un
   * graphique monté trop large reste rogné à droite. On relaie donc tout changement de largeur
   * en `resize`, une fois la transition de la grille terminée (200 ms).
   */
  useEffect(() => {
    if (!mounted || width <= 0) return;
    const timer = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 260);
    return () => window.clearTimeout(timer);
  }, [mounted, width]);

  /**
   * Mode compact : sous 768 px, on SORT de react-grid-layout et on empile les widgets.
   *
   * Sur la grille de 12 colonnes, un widget de 6 colonnes tombe à ~156 px de large sur un
   * écran de 360 — inexploitable pour un graphique. L'empilement leur rend toute la largeur.
   *
   * **RGL n'est alors PAS MONTÉ.** C'est la garantie qui compte : il ne peut émettre aucun
   * `onLayoutChange`, donc l'agencement 12 colonnes enregistré par l'utilisateur ne peut pas
   * être écrasé depuis un téléphone. Le bug documenté en tête de ce fichier venait exactement
   * de là — une grille qui se réorganise et remonte des positions qui ne sont pas celles que
   * l'utilisateur a composées.
   *
   * Contrepartie assumée (arbitrage validé) : ni glissement ni redimensionnement sous 768 px.
   * L'ajout, le retrait et l'enregistrement continuent de fonctionner.
   *
   * `matchMedia` plutôt que la largeur mesurée du conteneur : celle-ci n'est pas monotone au
   * passage du palier (le padding de `.da-page` passe de 16 à 27 px à 768), on ne peut donc
   * pas en déduire un seuil fiable. Posé dans un effet, jamais dans l'initialiseur d'état :
   * lire `window` au rendu créerait un écart d'hydratation.
   */
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Ordre de lecture : de haut en bas, puis de gauche à droite. Sert au mode compact, à l'ordre
  // du DOM en lecture (tabulation, lecteur d'écran) et aux boutons « Monter » / « Descendre ».
  const ordre = useMemo(() => [...widgets].sort((a, b) => a.y - b.y || a.x - b.x), [widgets]);

  /**
   * Après un déplacement, le focus doit rester sur le bouton actionné. La clé React d'un widget
   * est son id (stable), mais en mode compact la liste change d'ordre et le navigateur peut
   * perdre le focus quand le nœud est déplacé : on le redonne au bouton, ou, si celui-ci vient de
   * se désactiver (premier ou dernier rang), à son jumeau.
   */
  const dernierGeste = useRef<{ id: string; sens: 'monter' | 'descendre' } | null>(null);
  useEffect(() => {
    const g = dernierGeste.current;
    if (!g) return;
    dernierGeste.current = null;
    const trouver = (sens: string) =>
      document.querySelector<HTMLButtonElement>(
        `.${CLASSE_GRILLE} button[data-deplacer="${CSS.escape(`${g.id}:${sens}`)}"]`,
      );
    const voulu = trouver(g.sens);
    const cible = voulu && !voulu.disabled ? voulu : trouver(g.sens === 'monter' ? 'descendre' : 'monter');
    if (cible && !cible.disabled && document.activeElement !== cible) cible.focus();
  }, [widgets]);

  const deplacer = onDeplacer
    ? (id: string, sens: 'monter' | 'descendre') => {
        dernierGeste.current = { id, sens };
        onDeplacer(id, sens);
      }
    : undefined;

  const layouts: ResponsiveLayouts<string> = useMemo(
    () => ({
      [RUPTURE]: widgets.map((w) => ({
        i: w.id,
        x: w.x,
        y: w.y,
        w: w.w,
        h: w.h,
        minW: w.minW,
        minH: w.minH,
      })),
    }),
    [widgets],
  );

  const mode = modeGrille(compact, edition);

  if (widgets.length === 0) {
    return <EmptyState icon="analytics" title={t('Aucun widget affiché')} action={videAction} />;
  }

  if (mode === 'compact') {
    // Hauteur NATURELLE : le contenu s'empile et dépasse la hauteur de grille de l'auteur ; une
    // hauteur fixe en cachait jusqu'aux deux tiers derrière un défilement interne. Rien n'est
    // rogné, la page défile. Les cartes `fit` le savent par `HauteurImposee`.
    return (
      <HauteurImposee.Provider value={false}>
        <div
          className={CLASSE_GRILLE}
          style={{ display: 'flex', flexDirection: 'column', gap: MARGE[1] }}
        >
          {ordre.map((w, rang) => (
            <div key={w.id} data-widget={w.id}>
              <CadreWidget
                widget={w}
                ctx={ctx}
                edition={edition}
                onRetirer={onRetirer}
                onDeplacer={deplacer}
                rang={rang}
                total={ordre.length}
                rendre={rendre}
                connu={connu}
                mode="compact"
              />
            </div>
          ))}
        </div>
      </HauteurImposee.Provider>
    );
  }

  return (
    <div ref={containerRef} className={CLASSE_GRILLE} style={{ width: '100%' }}>
      <style href="da-grille-widgets" precedence="default">
        {CORRECTIFS_GRILLE}
      </style>
      {mode === 'lecture' && (
        // Hors édition, react-grid-layout N'EST PAS MONTÉ : rien ne peut bouger ni remonter de
        // position (un glissement accidentel ne modifie pas une mise en page qu'on croit figée),
        // et les lignes de cette grille CSS s'étirent sur leur contenu — plus de défilement
        // interne. Les positions sont celles de l'agencement, telles quelles : comme la grille
        // d'édition le faisait hors édition, on ne tasse pas ici ce que l'utilisateur n'a pas
        // encore retouché.
        <div style={styleGrilleLecture()}>
          {ordre.map((w, rang) => (
            <div key={w.id} data-widget={w.id} style={styleCellule(w)}>
              <CadreWidget
                widget={w}
                ctx={ctx}
                edition={false}
                onRetirer={onRetirer}
                rang={rang}
                total={ordre.length}
                rendre={rendre}
                connu={connu}
                mode="lecture"
              />
            </div>
          ))}
        </div>
      )}
      {/* Tant que le conteneur n'est pas mesuré, une largeur nulle empilerait tous les widgets
          au même endroit le temps d'une image. */}
      {mode === 'edition' && mounted && width > 0 && (
        <ResponsiveGridLayout
          width={width}
          layouts={layouts}
          breakpoints={POINTS_DE_RUPTURE}
          cols={COLONNES}
          rowHeight={HAUTEUR_LIGNE}
          margin={MARGE}
          containerPadding={[0, 0]}
          dragConfig={{
            enabled: true,
            // Poignée dédiée : sans elle, tout clic dans un widget (un onglet, un lien) amorcerait
            // un glissement et l'écran deviendrait inutilisable en mode édition.
            handle: '.tdb-poignee',
            // Les boutons du cadre (Monter, Descendre, Retirer) sont DANS la poignée : on les
            // exclut du glissement, sinon un clic dessus amorcerait un déplacement.
            cancel: `.${CLASSE_SANS_GLISSER}`,
          }}
          resizeConfig={{ enabled: true }}
          onDragStart={() => onInteraction?.()}
          onResizeStart={() => onInteraction?.()}
          onLayoutChange={(courant: Layout) => {
            // `courant` EST la disposition qui vient de changer. La lire directement, au lieu de
            // rouvrir `layouts.lg` en dur, est tout l'objet du correctif : il n'existe plus qu'un
            // point de rupture, donc ces positions sont TOUJOURS celles de la grille enregistrée.
            if (courant.length === 0) return;
            onLayoutChange(courant.map((l) => ({ id: l.i, x: l.x, y: l.y, w: l.w, h: l.h })));
          }}
        >
          {widgets.map((w) => (
            <div key={w.id} data-widget={w.id} style={{ overflow: 'hidden' }}>
              <CadreWidget
                widget={w}
                ctx={ctx}
                edition
                onRetirer={onRetirer}
                onDeplacer={deplacer}
                rang={ordre.indexOf(w)}
                total={ordre.length}
                rendre={rendre}
                connu={connu}
                mode="edition"
              />
            </div>
          ))}
        </ResponsiveGridLayout>
      )}
    </div>
  );
}

function CadreWidget<Ctx>({
  widget,
  ctx,
  edition,
  onRetirer,
  onDeplacer,
  rang,
  total,
  rendre,
  connu,
  mode,
}: {
  /** Rendu de la grille : cellule fixe (édition), extensible (lecture) ou empilée (compact). */
  mode: ModeGrille;
  widget: WidgetPlace;
  ctx: Ctx;
  edition: boolean;
  onRetirer: (id: string) => void;
  onDeplacer?: (id: string, sens: 'monter' | 'descendre') => void;
  /** Rang du widget dans l'ordre de lecture (0 = premier). */
  rang: number;
  total: number;
  rendre: (id: string, ctx: Ctx) => ReactNode;
  connu: (id: string) => boolean;
}) {
  const { t } = useT();
  const Deplacer = icons.expand;
  const Fermer = icons.close;
  const Haut = icons.arrowUp;
  const Bas = icons.arrowDown;

  return (
    <div style={styleCadre(mode)}>
      {/* En-tête toujours visible (identifie le widget dans la grille) ; en mode édition, cette
          même zone devient la poignée de glissement + le bouton de retrait. */}
      {(edition || widget.titre) && (
      <div
        className={edition ? 'tdb-poignee' : undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: edition ? '4px 8px' : '0 2px',
          marginBottom: edition ? 4 : 10,
          borderRadius: radii.base,
          background: edition ? 'var(--ant-color-fill-quaternary)' : 'transparent',
          border: edition ? '1px dashed var(--ant-color-border)' : 'none',
          cursor: edition ? 'move' : 'default',
        }}
      >
        {edition ? (
          <Tooltip title={t('Glisser pour déplacer')}>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                flex: 1,
                minWidth: 0,
                color: 'var(--ant-color-text-tertiary)',
              }}
            >
              <Deplacer {...iconDefaults} size={14} />
              <Typography.Text style={{ fontSize: fontSize.xs }} ellipsis>
                {widget.titre}
              </Typography.Text>
            </span>
          </Tooltip>
        ) : (
          <Typography.Text
            strong
            style={{
              fontSize: fontSize.sm,
              color: 'var(--ant-color-text-secondary)',
              flex: 1,
              minWidth: 0,
            }}
            ellipsis
          >
            {widget.titre}
          </Typography.Text>
        )}
        {edition && (
          <span className={CLASSE_SANS_GLISSER} style={{ display: 'flex', alignItems: 'center', gap: space.xs }}>
            {onDeplacer && (
              <>
                <Tooltip title={t('Monter')}>
                  <Button
                    type="text"
                    aria-label={t('Monter {titre}', { titre: widget.titre })}
                    data-deplacer={`${widget.id}:monter`}
                    disabled={rang <= 0}
                    onClick={() => onDeplacer(widget.id, 'monter')}
                    icon={<Haut {...iconDefaults} size={14} />}
                  />
                </Tooltip>
                <Tooltip title={t('Descendre')}>
                  <Button
                    type="text"
                    aria-label={t('Descendre {titre}', { titre: widget.titre })}
                    data-deplacer={`${widget.id}:descendre`}
                    disabled={rang >= total - 1}
                    onClick={() => onDeplacer(widget.id, 'descendre')}
                    icon={<Bas {...iconDefaults} size={14} />}
                  />
                </Tooltip>
              </>
            )}
            <Tooltip title={t('Retirer du tableau de bord')}>
              <Button
                type="text"
                aria-label={t('Retirer {titre}', { titre: widget.titre })}
                onClick={() => onRetirer(widget.id)}
                icon={<Fermer {...iconDefaults} size={14} />}
              />
            </Tooltip>
          </span>
        )}
      </div>
      )}

      {/* Défilement VERTICAL seulement, et en édition seulement (en lecture la cellule grandit,
          empilé la hauteur est naturelle). Les zones composent leurs tuiles avec `Row gutter`, dont
          Ant Design implémente les gouttières par une marge négative (`margin-inline: -8px`) : en
          `overflow: auto`, ces 8 px de débordement suffisaient à faire apparaître une barre de
          défilement horizontale sous CHAQUE widget, pour un contenu qui tient pourtant en largeur
          (les colonnes compensent la marge par leur propre padding — rien n'est rogné en la
          masquant). Le contenu réellement trop large reste défilable : les tableaux Ant Design
          gèrent leur propre défilement horizontal, qui n'est pas concerné par cette règle. */}
      <div style={styleContenu(mode)}>
        {connu(widget.id) ? (
          rendre(widget.id, ctx)
        ) : (
          // Backend plus récent que le frontend déployé : on le dit au lieu de rendre un trou.
          <EmptyState compact icon="alert" title={t('Widget non reconnu')} />
        )}
      </div>
    </div>
  );
}
