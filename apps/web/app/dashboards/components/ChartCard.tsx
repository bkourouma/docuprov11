'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Card, Skeleton, Typography } from 'antd';
import { EmptyState } from '../../components/EmptyState';
import { useT } from '../../i18n/LocaleProvider';
import { fontSize, space } from '../../theme/tokens';
import { useHauteurImposee } from '../../components/dashboard/HauteurImposee';
import { fitApplicable } from '../../components/dashboard/styleWidget';
import { HAUTEUR_GRAPHIQUE_MIN } from './chiffres';

/**
 * Hauteur (px) réellement disponible pour le contenu d'une carte `fit`, ou `null` hors d'une telle
 * carte. Les graphiques la lisent avec `useHauteurDisponible` pour se caler dessus.
 */
const HauteurDisponible = createContext<number | null>(null);
export const useHauteurDisponible = (): number | null => useContext(HauteurDisponible);

/** Mesure la hauteur d'un élément (ResizeObserver), `null` tant qu'elle n'est pas connue. */
function useHauteurMesuree() {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => setH(el.clientHeight));
    obs.observe(el);
    setH(el.clientHeight);
    return () => obs.disconnect();
  }, []);
  return [ref, h] as const;
}

/**
 * Conteneur standard d'un widget de dashboard : titre, action optionnelle,
 * hauteur réservée (anti layout-shift), squelette au chargement, état vide
 * explicite. Chaque widget charge indépendamment.
 */
export function ChartCard({
  title,
  subtitle,
  extra,
  loading,
  empty,
  emptyText,
  height = 300,
  failed = false,
  onRetry,
  failedText,
  ariaLabel,
  flush = false,
  fit: fitDemande = false,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  extra?: ReactNode;
  loading?: boolean;
  empty?: boolean;
  /** Texte de l'état vide (par défaut : « Aucune donnée pour cette période. », traduit). */
  emptyText?: string;
  height?: number;
  /** La lecture a échoué : affiche l'échec (jamais « Aucune donnée ») après le squelette. */
  failed?: boolean;
  /** Relance la lecture ; la promesse rendue pilote l'attente du bouton « Réessayer ». */
  onRetry?: () => void | Promise<void>;
  /** Texte de l'état d'échec (par défaut : « Les données n’ont pas pu être chargées », traduit). */
  failedText?: string;
  /** Nom accessible du groupe (la carte) ; le titre par défaut. */
  ariaLabel?: string;
  /**
   * Le contenu (un tableau) touche les bords de la carte : `.da-flush-card` + corps sans marge
   * intérieure. L'en-tête de la carte et ce qui accompagne le tableau gardent leur gouttière.
   */
  flush?: boolean;
  /**
   * La carte remplit la hauteur de sa cellule (grille de widgets) et le contenu prend la place
   * restante sous le titre et le sous-titre, au lieu d'une hauteur imposée : un graphique n'est plus
   * coupé par le bas de la carte. `height` sert alors de repli tant que la place n'est pas mesurée.
   */
  fit?: boolean;
  children: ReactNode;
}) {
  const { t } = useT();
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    if (!onRetry) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  // Le groupe porte déjà le titre comme nom : quand le nom est le titre, le titre visible est
  // masqué aux lecteurs d'écran pour ne pas être annoncé deux fois.
  const nameIsTitle = ariaLabel === undefined || ariaLabel === title;
  // `fit` ne vaut que si le widget a une hauteur imposée : empilé (mobile), il garde sa hauteur naturelle.
  const fit = fitApplicable(fitDemande, useHauteurImposee());
  const [fitRef, fitHeight] = useHauteurMesuree();
  // Seul le contenu (le graphique) se cale sur la place mesurée ; squelette, vide et échec gardent leur flux.
  const fitContent = fit && !loading && !failed && !empty;

  return (
    <Card
      role="group"
      aria-label={ariaLabel ?? title}
      className={flush ? 'da-flush-card' : undefined}
      styles={{
        body: {
          padding: flush ? 0 : space.lg,
          ...(fit ? { height: '100%', display: 'flex', flexDirection: 'column' as const } : null),
        },
      }}
      style={{ height: '100%' }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: space.md,
          // `flush` : la gouttière (16 px × 24 px) vient de `.da-flush-card`.
          ...(flush ? null : { marginBottom: space.md }),
        }}
      >
        <div style={{ minWidth: 0 }}>
          {/* Titre de carte de l'échelle typographique (16 px) — le widget est bien une carte. */}
          <Typography.Text
            strong
            style={{ fontSize: fontSize.md }}
            aria-hidden={nameIsTitle || undefined}
          >
            {title}
          </Typography.Text>
          {subtitle && (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {subtitle}
              </Typography.Text>
            </div>
          )}
        </div>
        {extra && <div style={{ flex: 'none' }}>{extra}</div>}
      </div>
      <div
        ref={fit ? fitRef : undefined}
        // Échec : pas de hauteur réservée. Une carte à hauteur imposée (cellule de la grille) coupait
        // sinon « Réessayer » par le bas ; l'état d'échec compact tient sous le titre et le sous-titre.
        style={
          fitContent
            ? // La place restante de la carte, au plus bas le plancher d'un graphique lisible ; le
              // contenu est posé en absolu pour que sa propre hauteur ne gonfle pas la mesure.
              { flex: 1, minHeight: HAUTEUR_GRAPHIQUE_MIN, position: 'relative' }
            : failed
            ? flush
              ? { margin: 0 }
              : undefined
            : flush
              ? { minHeight: height, margin: 0 }
              : { minHeight: height }
        }
        aria-busy={loading || undefined}
      >
        {loading ? (
          flush ? (
            <div style={{ padding: `0 ${space.xl}px ${space.lg}px` }}>
              <Skeleton active paragraph={{ rows: 5 }} />
            </div>
          ) : (
            <Skeleton active paragraph={{ rows: 5 }} />
          )
        ) : failed ? (
          <EmptyState
            dense
            icon="alert"
            title={failedText ?? t('Les données n’ont pas pu être chargées')}
            action={
              onRetry ? (
                <Button loading={retrying} onClick={() => void retry()}>
                  {t('Réessayer')}
                </Button>
              ) : undefined
            }
          />
        ) : empty ? (
          <EmptyState compact icon="analytics" title={emptyText ?? t('Aucune donnée pour cette période.')} />
        ) : fitContent ? (
          <div style={{ position: 'absolute', inset: 0, overflowX: 'hidden', overflowY: 'auto' }}>
            <HauteurDisponible.Provider value={fitHeight}>{children}</HauteurDisponible.Provider>
          </div>
        ) : (
          children
        )}
      </div>
    </Card>
  );
}
