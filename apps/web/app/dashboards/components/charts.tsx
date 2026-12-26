'use client';

import dynamic from 'next/dynamic';
import { useId, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { Button, Grid, Skeleton } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { useChartTheme } from '../../theme/charts';
import { fontSize, radii, space } from '../../theme/tokens';
import { useHauteurDisponible } from './ChartCard';
import {
  dateGraphique,
  decrireCroissance,
  decrireRepartition,
  entier,
  entierGraphique,
  graduationsEntieres,
  hauteurGraphique,
  libelleLegende,
  tableauCroissance,
  tableauRepartition,
  tronquerLibelle,
  type TableauChiffres,
} from './chiffres';

/** Longueur maximale (ellipse comprise) d'un libellé de barre sous 576 px. */
const LIBELLE_BARRE_ETROIT = 18;

// @ant-design/plots est client-only (canvas, dépend de `window`) → import dynamique
// ssr:false. Casté en ComponentType<any> : l'API spec G2 v5 est permissive et on
// veut éviter le bruit de typage sur les nombreuses options.
const loading = () => <Skeleton active paragraph={{ rows: 5 }} />;
const Area = dynamic(() => import('@ant-design/plots').then((m) => m.Area), {
  ssr: false,
  loading,
}) as ComponentType<Record<string, unknown>>;
const Pie = dynamic(() => import('@ant-design/plots').then((m) => m.Pie), {
  ssr: false,
  loading,
}) as ComponentType<Record<string, unknown>>;
const Bar = dynamic(() => import('@ant-design/plots').then((m) => m.Bar), {
  ssr: false,
  loading,
}) as ComponentType<Record<string, unknown>>;

export interface TimelinePoint {
  bucket: string;
  count: number;
  cumulative: number;
}
export interface DistributionSlice {
  name: string;
  value: number;
}

/**
 * Un graphique ne se lit pas qu'à la couleur : le dessin porte une description écrite
 * (`role="img"` + `aria-label`) et un tableau des valeurs que l'on déplie sous lui. Le tableau est
 * hors du `role="img"`, sinon les lecteurs d'écran n'en liraient pas les cellules.
 */
function GraphiqueLisible({
  description,
  tableau,
  titre,
  children,
}: {
  description: string;
  tableau: TableauChiffres;
  titre: string;
  children: ReactNode;
}) {
  const { t } = useT();
  const [ouvert, setOuvert] = useState(false);
  const idTableau = useId();
  return (
    <div>
      {/* RTL: exception — le canevas G2 (axes, légende, étiquettes) n'est pas miroité : il reste en ltr, comme les nombres. */}
      <div role="img" aria-label={description} dir="ltr">
        {children}
      </div>
      <Button
        type="link"
        aria-expanded={ouvert}
        aria-controls={idTableau}
        onClick={() => setOuvert((o) => !o)}
        style={{ paddingInline: 0 }}
      >
        {ouvert ? t('Masquer les chiffres') : t('Voir les chiffres')}
      </Button>
      <div id={idTableau} hidden={!ouvert}>
        {ouvert && <TableauDesChiffres titre={titre} tableau={tableau} />}
      </div>
    </div>
  );
}

/** Place du lien « Voir les chiffres » (bouton de 32 px + marge), à déduire de celle de la carte. */
const RESERVE_LIEN = 36;

/**
 * Hauteur du dessin : dans une carte qui remplit sa cellule (`ChartCard fit`), la place mesurée
 * moins le lien « Voir les chiffres » ; ailleurs, la hauteur demandée.
 */
function useHauteurGraphique(repli: number): number {
  return hauteurGraphique(useHauteurDisponible(), RESERVE_LIEN, repli);
}

const CELLULE = {
  padding: `${space.xs}px ${space.sm}px`,
  borderBottom: '1px solid var(--ant-color-border-secondary)',
} as const;

function TableauDesChiffres({ titre, tableau }: { titre: string; tableau: TableauChiffres }) {
  const { t } = useT();
  return (
    <div style={{ maxHeight: 220, overflow: 'auto' }}>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontSize: fontSize.sm,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <caption className="da-sr-only">{t('Chiffres : {title}', { title: titre })}</caption>
        <thead>
          <tr>
            {tableau.entetes.map((e, i) => (
              <th
                key={e}
                scope="col"
                style={{
                  ...CELLULE,
                  textAlign: i === 0 ? 'start' : 'end',
                  fontWeight: 600,
                  color: 'var(--ant-color-text-secondary)',
                  borderBottom: '1px solid var(--ant-color-text)',
                }}
              >
                {e}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tableau.lignes.map((l) => (
            <tr key={l.cle}>
              {l.cellules.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" style={{ ...CELLULE, textAlign: 'start', fontWeight: 400 }}>
                    {c}
                  </th>
                ) : (
                  <td key={i} style={{ ...CELLULE, textAlign: 'end' }}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Aire cumulée — croissance du fonds dans le temps. */
export function CumulativeArea({
  data,
  height = 280,
  titre: titreDemande,
}: {
  data: TimelinePoint[];
  height?: number;
  titre?: string;
}) {
  const lang = useT();
  const { t, locale } = lang;
  const theme = useChartTheme();
  const hauteur = useHauteurGraphique(height);
  const titre = titreDemande ?? t('Croissance du fonds');
  return (
    <GraphiqueLisible
      titre={titre}
      description={decrireCroissance(titre, data, lang)}
      tableau={tableauCroissance(data, lang)}
    >
    <Area
      data={data}
      xField="bucket"
      yField="cumulative"
      height={hauteur}
      autoFit
      animate={false}
      style={{ fill: theme.primary, fillOpacity: 0.5 }}
      axis={{
        x: { labelFormatter: (v: string) => dateGraphique(v, locale), labelFill: theme.label, labelFontFamily: theme.fontFamily },
        y: {
          tickMethod: graduationsEntieres,
          labelFormatter: (v: number) => entierGraphique(v, locale),
          title: t('Fonds cumulé'),
          labelFill: theme.label, labelFontFamily: theme.fontFamily,
          titleFill: theme.label, titleFontFamily: theme.fontFamily,
        },
      }}
      tooltip={{
        title: (d: TimelinePoint) => dateGraphique(d.bucket, locale),
        items: [{ channel: 'y', name: t('Fonds cumulé'), valueFormatter: (v: number) => entierGraphique(v, locale) }],
      }}
      legend={false}
    />
    </GraphiqueLisible>
  );
}

/** Anneau — composition (répartition par type, top N + Autres + Sans type). */
export function TypeDonut({
  data,
  height = 280,
  titre: titreDemande,
}: {
  data: DistributionSlice[];
  height?: number;
  titre?: string;
}) {
  const lang = useT();
  const { t, locale } = lang;
  const theme = useChartTheme();
  const hauteur = useHauteurGraphique(height);
  const titre = titreDemande ?? t('Par type de document');
  // Sous 768 px (seuil du mode empilé du tableau de bord), la légende du graphique (à droite, sur une ligne par entrée) est coupée par le
  // bord : on la remplace par une légende HTML sous l'anneau. `=== false` : avant la première
  // mesure, `md` est indéfini et on garde la mise en page large.
  const etroit = Grid.useBreakpoint().md === false;
  // La valeur est écrite dans la légende (« Contrat — 128 ») : la part ne se lit plus à la seule
  // couleur ni à l'infobulle. L'ordre, donc la couleur de chaque entité, ne change pas.
  const avecValeurs = useMemo(
    () => data.map((d) => ({ ...d, name: libelleLegende(d.name, d.value, locale) })),
    [data, locale],
  );
  return (
    <GraphiqueLisible
      titre={titre}
      description={decrireRepartition(titre, data, lang)}
      tableau={tableauRepartition(data, { categorie: t('Type'), valeur: t('Documents') }, lang)}
    >
    <Pie
      data={avecValeurs}
      angleField="value"
      colorField="name"
      innerRadius={0.6}
      height={hauteur}
      autoFit
      animate={false}
      scale={{ color: { range: theme.palette } }}
      tooltip={{ items: [{ channel: 'y', valueFormatter: (v: number) => entierGraphique(v, locale) }] }}
      legend={
        etroit
          ? false
          // Position physique : ChartFigure force dir="ltr", la légende reste donc à droite aussi en RTL.
          : { color: { position: 'right', maxRows: 6, itemLabelFontFamily: theme.fontFamily, itemLabelFill: theme.label } }
      }
      label={false}
    />
    {etroit && (
      <ul
        aria-hidden
        style={{ listStyle: 'none', margin: `${space.sm}px 0 0`, padding: 0, fontSize: fontSize.sm }}
      >
        {data.map((d, i) => (
          <li
            key={`${i}-${d.name}`}
            style={{ display: 'flex', alignItems: 'baseline', gap: space.sm, padding: `${space.xs / 2}px 0` }}
          >
            <span
              style={{
                flex: 'none',
                width: 10,
                height: 10,
                borderRadius: radii.sm,
                background: theme.palette[i % theme.palette.length],
              }}
            />
            <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {d.name}
              <span style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                {` — ${entier(d.value, locale)}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    )}
    </GraphiqueLisible>
  );
}

/** Barres horizontales — répartition par dimension catégorielle (dossier, plan…) : les libellés longs se lisent à l'horizontale. */
export function DistributionBars({
  data,
  height = 280,
  titre: titreDemande,
}: {
  data: DistributionSlice[];
  height?: number;
  titre?: string;
}) {
  const lang = useT();
  const { t, locale } = lang;
  const theme = useChartTheme();
  const hauteur = useHauteurGraphique(height);
  const titre = titreDemande ?? t('Répartition');
  // Sous 576 px, un libellé long est coupé par le bord gauche : on le tronque par une ellipse.
  const etroit = Grid.useBreakpoint().sm === false;
  return (
    <GraphiqueLisible
      titre={titre}
      description={decrireRepartition(titre, data, lang)}
      tableau={tableauRepartition(data, { categorie: t('Libellé'), valeur: t('Documents') }, lang)}
    >
    <Bar
      data={data}
      xField="name"
      yField="value"
      height={hauteur}
      autoFit
      animate={false}
      style={{ fill: theme.primary, radiusTopRight: radii.sm, radiusBottomRight: radii.sm }}
      axis={{
        x: {
          labelAutoRotate: false,
          labelFormatter: (v: string) => (etroit ? tronquerLibelle(v, LIBELLE_BARRE_ETROIT) : v),
          labelFill: theme.label, labelFontFamily: theme.fontFamily,
        },
        y: { tickMethod: graduationsEntieres, labelFormatter: (v: number) => entierGraphique(v, locale), labelFill: theme.label, labelFontFamily: theme.fontFamily },
      }}
      tooltip={{ items: [{ channel: 'y', name: t('Documents'), valueFormatter: (v: number) => entierGraphique(v, locale) }] }}
      legend={false}
    />
    </GraphiqueLisible>
  );
}
