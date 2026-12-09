'use client';

import { DatePicker, Segmented } from 'antd';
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
    { label: t('Personnalisée'), value: 'custom', title: t('Choisir les dates de début et de fin') },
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
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', maxWidth: '100%' }}>
      {/* Étroit (390 px), les sept choix ne tiennent pas côte à côte : le sélecteur défile
          horizontalement dans son propre cadre au lieu d'être rogné par la page. */}
      <div style={{ maxWidth: '100%', overflowX: 'auto' }}>
        <Segmented<PeriodPreset>
          aria-label={t('Période affichée')}
          options={periodOptions(t)}
          value={value.preset}
          onChange={(p) =>
            onChange(
              p === 'custom'
                ? { preset: 'custom', period: value.period }
                : { preset: p, period: presetToPeriod(p) },
            )
          }
        />
      </div>
      {value.preset === 'custom' && (
        <RangePicker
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
      )}
    </div>
  );
}
