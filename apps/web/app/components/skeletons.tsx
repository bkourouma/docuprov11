'use client';

import { Skeleton } from 'antd';
import { radii } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';

/**
 * Squelettes qui épousent la forme du contenu (pas de spinner générique).
 * Évite le layout shift au chargement.
 *
 * Toutes les teintes viennent des variables AntD (cssVar) : filets de lignes sur
 * `border-secondary` comme les tables, contour de carte sur `border`.
 */

/**
 * Squelette de tableau : en-tête + N lignes.
 *
 * `minmax(0, 1fr)` et non `1fr` : le minimum implicite d'une piste `1fr` est `auto`, donc la
 * largeur minimale de son contenu. Or `Skeleton.Button` porte un `min-width` imposé par AntD
 * (`controlHeightSM × 2` = 56 px) : les pistes refusaient de descendre sous 56 px et la grille
 * devenait irréductible à N × 56 + gouttières. Mesuré à 360 px pendant le chargement, avant
 * correction : 7 colonnes (files courrier) donnaient `56px` × 7 et une page de 537 px de large,
 * soit 177 px de débordement — sur le TOUT PREMIER écran affiché, celui du chargement.
 * Le `minWidth: 0` posé sur chaque `Skeleton.Button` lève le plancher côté enfant.
 */
export function TableSkeleton({
  rows = 6,
  columns = 4,
  label,
}: {
  rows?: number;
  columns?: number;
  label?: string;
}) {
  const { t } = useT();
  return (
    <div style={{ width: '100%' }} role="status" aria-busy="true">
      <span className="da-sr-only">{label ?? t('Chargement…')}</span>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gap: 16,
          padding: '12px 8px',
          borderBottom: '1px solid var(--ant-color-border-secondary)',
        }}
      >
        {Array.from({ length: columns }).map((_, i) => (
          <Skeleton.Button
            key={i}
            active
            size="small"
            style={{ width: '60%', height: 14, minWidth: 0 }}
            block={false}
          />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gap: 16,
            padding: '14px 8px',
            borderBottom: '1px solid var(--ant-color-border-secondary)',
          }}
        >
          {Array.from({ length: columns }).map((_, c) => (
            <Skeleton.Button
              key={c}
              active
              size="small"
              style={{ width: c === 0 ? '85%' : '50%', height: 16, minWidth: 0 }}
              block={false}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Squelette de grille de cartes. */
export function CardsSkeleton({
  count = 4,
  label,
}: {
  count?: number;
  label?: string;
}) {
  const { t } = useT();
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        gap: 16,
      }}
      role="status"
      aria-busy="true"
    >
      <span className="da-sr-only">{label ?? t('Chargement…')}</span>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            // Carte plate : même bordure et même rayon que les vraies cartes.
            border: '1px solid var(--ant-color-border)',
            borderRadius: radii.card,
            padding: 20,
            background: 'var(--ant-color-bg-container)',
          }}
        >
          <Skeleton active paragraph={{ rows: 2 }} />
        </div>
      ))}
    </div>
  );
}

/**
 * Squelette de tableau de bord : épouse les zones qu'il remplace — une rangée de chiffres
 * clés, deux graphiques, une liste — au lieu d'une pile de barres identiques. Chaque zone
 * est une feuille de papier bordée, comme les widgets qui la remplaceront.
 */
export function DashboardSkeleton({ label }: { label?: string }) {
  const { t } = useT();
  const zone = {
    background: 'var(--ant-color-bg-container)',
    border: '1px solid var(--ant-color-border)',
    borderRadius: radii.card,
    padding: 16,
  } as const;
  return (
    <div role="status" aria-busy="true" style={{ display: 'grid', gap: 16 }}>
      <span className="da-sr-only">{label ?? t('Chargement…')}</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={zone}>
            <Skeleton active title={{ width: '50%' }} paragraph={{ rows: 1, width: '35%' }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} style={{ ...zone, minHeight: 260 }}>
            <Skeleton active title={{ width: '40%' }} paragraph={{ rows: 5 }} />
          </div>
        ))}
      </div>
      <div style={zone}>
        <Skeleton active title={{ width: '30%' }} paragraph={{ rows: 4 }} />
      </div>
    </div>
  );
}

/**
 * Squelette de fiche : un bloc « descriptions » (paires libellé/valeur), une rangée d'onglets
 * factices puis un bloc de contenu, chacun sur sa feuille de papier bordée.
 *
 * @example <DetailSkeleton fields={8} />
 */
export function DetailSkeleton({
  label,
  fields = 6,
}: {
  label?: string;
  fields?: number;
}) {
  const { t } = useT();
  const zone = {
    background: 'var(--ant-color-bg-container)',
    border: '1px solid var(--ant-color-border)',
    borderRadius: radii.card,
    padding: 16,
  } as const;
  return (
    <div role="status" aria-busy="true" style={{ display: 'grid', gap: 16 }}>
      <span className="da-sr-only">{label ?? t('Chargement…')}</span>
      <div
        style={{
          ...zone,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16,
        }}
      >
        {Array.from({ length: fields }).map((_, i) => (
          <div key={i} style={{ display: 'grid', gap: 8 }}>
            <Skeleton.Button active size="small" style={{ width: 80, height: 12, minWidth: 0 }} />
            <Skeleton.Button active size="small" style={{ width: 140, height: 16, minWidth: 0 }} />
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton.Button key={i} active size="small" style={{ width: 90, minWidth: 0 }} />
        ))}
      </div>
      <div style={{ ...zone, minHeight: 200 }}>
        <Skeleton active title={{ width: '30%' }} paragraph={{ rows: 5 }} />
      </div>
    </div>
  );
}
