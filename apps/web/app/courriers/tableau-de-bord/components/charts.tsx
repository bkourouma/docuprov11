'use client';

import dynamic from 'next/dynamic';
import type { ComponentType, ReactNode } from 'react';
import { Skeleton } from 'antd';
import { useChartTheme } from '../../../theme/charts';
import { useT } from '../../../i18n/LocaleProvider';
import type { FluxPoint, RepartitionTranche } from '../lib/api';
import { graduationEntiere } from './graduation';

// Import client-only : @ant-design/plots (G2 v5) ne supporte pas le rendu serveur. Le cast évite
// le bruit de typage des props G2 — même parti pris que `dashboards/components/charts.tsx`.
const loading = () => <Skeleton active paragraph={{ rows: 5 }} />;
const Column = dynamic(() => import('@ant-design/plots').then((m) => m.Column), {
  ssr: false,
  loading,
}) as ComponentType<Record<string, unknown>>;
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

/**
 * Formateurs communs des graphiques : date des seaux (ISO `AAAA-MM-JJ`, lue en UTC pour ne pas
 * glisser d'un jour selon le fuseau) et entiers, dans la langue courante.
 */
function useFormatsGraphique() {
  const { format } = useT();
  const date = (v: string | null | undefined): string =>
    v && /^\d{4}-\d{2}-\d{2}/.test(v)
      ? format.date(v.slice(0, 10), { dateStyle: 'short', timeZone: 'UTC' })
      : (v ?? '');
  const entier = (v: number | null | undefined): string => format.number(Math.round(v ?? 0));
  const graduation = (v: number): string => graduationEntiere(v, format.number);
  return { date, entier, graduation };
}

/**
 * Les graphiques G2 se dessinent de gauche à droite : sous `dir="rtl"`, légende et libellés d'axe se
 * chevauchent. Le conteneur reste en `ltr` ; le texte arabe s'y affiche normalement.
 */
function GraphiqueLtr({ children }: { children: ReactNode }) {
  return <div dir="ltr">{children}</div>;
}

/**
 * Entrées et sorties par période, en barres groupées.
 *
 * Les séries sont mises au format long ({ bucket, serie, valeur }) : c'est ce que G2 attend pour
 * grouper, et cela garde les seaux vides — le service les renvoie à zéro plutôt que de les omettre,
 * sans quoi la courbe relierait deux dates non contiguës comme si rien ne s'était passé entre elles.
 */
export function FluxColonnes({ points, height = 260 }: { points: FluxPoint[]; height?: number }) {
  const t = useChartTheme();
  const { t: tr } = useT();
  const f = useFormatsGraphique();
  const data = points.flatMap((p) => [
    { bucket: p.bucket, serie: tr('Entrées'), valeur: p.entrees },
    { bucket: p.bucket, serie: tr('Sorties'), valeur: p.sorties },
  ]);

  return (
    <GraphiqueLtr>
      <Column
        data={data}
        xField="bucket"
        yField="valeur"
        colorField="serie"
        group
        height={height}
        autoFit
        animate={false}
        scale={{ color: { range: [t.palette[0], t.palette[2]] } }}
        axis={{
          x: { labelFormatter: (v: string) => f.date(v), labelFill: t.label, labelFontFamily: t.fontFamily },
          y: { labelFormatter: f.graduation, labelFill: t.label, labelFontFamily: t.fontFamily },
        }}
        tooltip={{
          title: (d: { bucket: string }) => f.date(d.bucket),
          items: [{ channel: 'y', valueFormatter: (v: number) => f.entier(v) }],
        }}
        legend={{ color: { itemLabelFill: t.label, itemLabelFontFamily: t.fontFamily } }}
      />
    </GraphiqueLtr>
  );
}

/**
 * Encours cumulé. La courbe démarre au stock ANTÉRIEUR à la fenêtre (`backlogInitial`) : sans cette
 * amorce, elle repartirait de zéro à chaque changement de période et sous-évaluerait grossièrement
 * l'encours. C'est la courbe qui dit si l'organisation décroche.
 */
export function EncoursAire({ points, height = 200 }: { points: FluxPoint[]; height?: number }) {
  const t = useChartTheme();
  const { t: tr } = useT();
  const f = useFormatsGraphique();
  return (
    <GraphiqueLtr>
      <Area
        data={points}
        xField="bucket"
        yField="backlogNet"
        height={height}
        autoFit
        animate={false}
        style={{ fill: t.primary, fillOpacity: 0.4 }}
        axis={{
          x: { labelFormatter: (v: string) => f.date(v), labelFill: t.label, labelFontFamily: t.fontFamily },
          y: {
            labelFormatter: f.graduation,
            title: tr('Encours'),
            labelFill: t.label, labelFontFamily: t.fontFamily,
            titleFill: t.label, titleFontFamily: t.fontFamily,
          },
        }}
        tooltip={{
          title: (d: { bucket: string }) => f.date(d.bucket),
          items: [{ channel: 'y', name: tr('Encours'), valueFormatter: (v: number) => f.entier(v) }],
        }}
        legend={false}
      />
    </GraphiqueLtr>
  );
}

/** Anneau — composition d'une dimension à faible cardinalité (statut, type). */
export function RepartitionAnneau({
  tranches,
  height = 260,
}: {
  tranches: RepartitionTranche[];
  height?: number;
}) {
  const t = useChartTheme();
  const f = useFormatsGraphique();
  return (
    <GraphiqueLtr>
      <Pie
        data={tranches}
        angleField="valeur"
        colorField="label"
        innerRadius={0.6}
        height={height}
        autoFit
        animate={false}
        scale={{ color: { range: t.palette } }}
        label={false}
        tooltip={{ items: [{ channel: 'y', valueFormatter: (v: number) => f.entier(v) }] }}
        legend={{ color: { itemLabelFill: t.label, itemLabelFontFamily: t.fontFamily, maxRows: 3 } }}
      />
    </GraphiqueLtr>
  );
}

/** Barres horizontales — dimensions à libellés longs (correspondants, services, objets). */
export function RepartitionBarres({
  tranches,
  height = 260,
}: {
  tranches: RepartitionTranche[];
  height?: number;
}) {
  const t = useChartTheme();
  const { t: tr } = useT();
  const f = useFormatsGraphique();
  return (
    <GraphiqueLtr>
      <Bar
        data={tranches}
        xField="label"
        yField="valeur"
        height={height}
        autoFit
        animate={false}
        style={{ fill: t.primary }}
        axis={{
          x: { labelFill: t.label, labelFontFamily: t.fontFamily },
          y: { labelFormatter: f.graduation, labelFill: t.label, labelFontFamily: t.fontFamily },
        }}
        tooltip={{
          items: [{ channel: 'y', name: tr('Courriers'), valueFormatter: (v: number) => f.entier(v) }],
        }}
        legend={false}
      />
    </GraphiqueLtr>
  );
}
