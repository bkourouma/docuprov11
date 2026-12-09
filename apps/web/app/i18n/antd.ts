import type { ConfigProviderProps } from 'antd';
import arEG from 'antd/locale/ar_EG';
import enUS from 'antd/locale/en_US';
import esES from 'antd/locale/es_ES';
import frFR from 'antd/locale/fr_FR';
import dayjs from 'dayjs';
import 'dayjs/locale/ar';
import 'dayjs/locale/en';
import 'dayjs/locale/es';
import 'dayjs/locale/fr';
import type { Locale } from './config';

type AntdLocale = NonNullable<ConfigProviderProps['locale']>;

/** Locale AntD (libellés des composants : pagination, calendrier, « Annuler »…). */
export const ANTD_LOCALES: Record<Locale, AntdLocale> = {
  fr: frFR,
  en: enUS,
  es: esES,
  ar: arEG,
};

/** Locale dayjs correspondante (noms de mois et de jours). */
export function applyDayjsLocale(locale: Locale): void {
  dayjs.locale(locale);
}
