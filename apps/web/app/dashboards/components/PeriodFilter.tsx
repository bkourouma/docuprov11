'use client';

import { DatePicker, Grid, Segmented, Select } from 'antd';
import dayjs from 'dayjs';
import { useT } from '../../i18n/LocaleProvider';
import type { TFunction } from '../../i18n/types';

const { RangePicker } = DatePicker;
const ISO = 'YYYY-MM-DD';

export type PeriodPreset = 'today' | '7d' | '30d' | 'month' | 'quarter' | 'year' | 'custom';
export interface Period {
  from: string;
  to: string;
}
export interface PeriodState {
  preset: PeriodPreset;
  period: Period;
}

/** Choix du sélecteur de période (les valeurs ne changent pas, seuls les libellés sont traduits). */
function periodOptions(t: TFunction): { label: string; value: PeriodPreset; title: string }[] {
  return [
    { label: t('Aujourd’hui'), value: 'today', title: t('Aujourd’hui') },
    { label: t('7 j'), value: '7d', title: t('Les 7 derniers jours') },
    { label: t('30 j'), value: '30d', title: t('Les 30 derniers jours') },
    { label: t('Mois'), value: 'month', title: t('Depuis le début du mois') },
    { label: t('Trimestre'), value: 'quarter', title: t('Depuis le début du trimestre') },
    { label: t('Année'), value: 'year', title: t('Depuis le début de l’année') },
    {
      label: t('Personnalisée'),
      value: 'custom',
      title: t('Choisir les dates de début et de fin'),
    },
  ];
}

/** Calcule les bornes (incluses) d'un préset, sans plugin dayjs externe. */
export function presetToPeriod(p: PeriodPreset): Period {
  const to = dayjs();
  switch (p) {
    case 'today':
      return { from: to.format(ISO), to: to.format(ISO) };
    case '7d':
      return { from: to.subtract(6, 'day').format(ISO), to: to.format(ISO) };
    case '30d':
      return { from: to.subtract(29, 'day').format(ISO), to: to.format(ISO) };
    case 'month':
      return { from: to.startOf('month').format(ISO), to: to.format(ISO) };
    case 'quarter': {
      // startOf('quarter') nécessite un plugin → on calcule le 1er mois du trimestre.
      const qStartMonth = Math.floor(to.month() / 3) * 3;
      return { from: to.month(qStartMonth).startOf('month').format(ISO), to: to.format(ISO) };
    }
    case 'year':
      return { from: to.startOf('year').format(ISO), to: to.format(ISO) };
    case 'custom':
      return { from: to.subtract(29, 'day').format(ISO), to: to.format(ISO) };
  }
}

/** Filtre de période global : présets + plage personnalisée (JJ/MM/AAAA). */
export function PeriodFilter({
  value,
  onChange,
}: {
  value: PeriodState;
  onChange: (v: PeriodState) => void;
}) {
  const { t } = useT();
  // Sous 576 px, les sept choix ne tiennent pas côte à côte : une liste remplace la barre.
  const etroit = Grid.useBreakpoint().sm === false;
  const choisir = (p: PeriodPreset) =>
    onChange(
      p === 'custom'
        ? { preset: 'custom', period: value.period }
        : { preset: p, period: presetToPeriod(p) },
    );
  return (
    <div
      style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', maxWidth: '100%' }}
    >
      {etroit ? (
        <Select<PeriodPreset>
          aria-label={t('Période affichée')}
          options={periodOptions(t)}
          value={value.preset}
          onChange={choisir}
          style={{ width: 200, maxWidth: '100%' }}
        />
      ) : (
        // La barre défile dans son propre cadre si la place manque encore.
        <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
          <Segmented<PeriodPreset>
            aria-label={t('Période affichée')}
            options={periodOptions(t)}
            value={value.preset}
            onChange={choisir}
          />
        </div>
      )}
      {value.preset === 'custom' && (
        <>
          {/* Chaque champ de la plage porte son propre nom : sans lui, ils sont anonymes. */}
          <label htmlFor="periode-debut" className="da-sr-only">
            {t('Date de début')}
          </label>
          <label htmlFor="periode-fin" className="da-sr-only">
            {t('Date de fin')}
          </label>
          <RangePicker
            id={{ start: 'periode-debut', end: 'periode-fin' }}
            format="DD/MM/YYYY"
            allowClear={false}
            value={[dayjs(value.period.from), dayjs(value.period.to)]}
            onChange={(vals) => {
              if (vals?.[0] && vals?.[1]) {
                onChange({
                  preset: 'custom',
                  period: { from: vals[0].format(ISO), to: vals[1].format(ISO) },
                });
              }
            }}
          />
        </>
      )}
    </div>
  );
}
