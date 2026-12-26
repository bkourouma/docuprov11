'use client';

import '@ant-design/v5-patch-for-react-19';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { App, ConfigProvider } from 'antd';
import { MotionConfig } from 'motion/react';
import { buildTheme } from '../theme/antdTheme';
import { MESSAGE_DURATION_S } from './notify-config';
import { DomAccessibility } from './DomAccessibility';
import { ANTD_LOCALES, applyDayjsLocale } from '../i18n/antd';
import { dirOf, type Locale } from '../i18n/config';
import { LocaleProvider } from '../i18n/LocaleProvider';

type Mode = 'light' | 'dark';

interface ThemeCtx {
  mode: Mode;
  toggle: () => void;
  setMode: (m: Mode) => void;
}

const ThemeContext = createContext<ThemeCtx>({
  mode: 'light',
  toggle: () => {},
  setMode: () => {},
});

/** Accès au mode clair/sombre et à son basculement, partout dans l'app. */
export function useThemeMode(): ThemeCtx {
  return useContext(ThemeContext);
}

/**
 * Messages éphémères d'Ant : jamais plus de trois à l'écran, et laissés assez longtemps pour être
 * lus (4 s au lieu de 3 s ; AntD 5 n'accepte qu'une durée pour tous les types de message).
 */
const MESSAGE_CONFIG = { maxCount: 3, duration: MESSAGE_DURATION_S } as const;

/**
 * Fournisseurs globaux : langue (cookie lu par le layout), thème AntD (clair uniquement — le
 * sombre n'est plus proposé), locale et sens d'écriture AntD, contexte App (toasts/confirm), et respect de
 * prefers-reduced-motion via MotionConfig.
 */
export function Providers({ children, locale }: { children: ReactNode; locale: Locale }) {
  // Thème sombre retiré de l'interface : sa bascule ne figure plus dans la barre du haut
  // (cf. `TopBar`) et le choix persistant n'est plus relu au montage — un « dark » resté en
  // stockage d'une session précédente ne peut donc plus rendre l'application sombre sans
  // moyen d'en sortir. Le contexte reste en place (`StatTile`, `charts`… lisent `mode`).
  const [mode, setModeState] = useState<Mode>('light');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
  }, [mode]);

  // Le choix n'est plus enregistré : plus rien ne le relit (voir ci-dessus).
  const setMode = useCallback((m: Mode) => setModeState(m), []);

  const toggle = useCallback(() => setMode(mode === 'dark' ? 'light' : 'dark'), [mode, setMode]);

  // dayjs est global : on ne le règle que dans le navigateur, jamais pendant le rendu serveur
  // (deux requêtes de langues différentes s'y croiseraient).
  if (typeof window !== 'undefined') applyDayjsLocale(locale);

  const theme = useMemo(() => buildTheme(mode), [mode]);
  const ctx = useMemo(() => ({ mode, toggle, setMode }), [mode, toggle, setMode]);

  return (
    <LocaleProvider locale={locale}>
      <ThemeContext.Provider value={ctx}>
        <ConfigProvider locale={ANTD_LOCALES[locale]} direction={dirOf(locale)} theme={theme}>
          <MotionConfig reducedMotion="user">
            <App message={MESSAGE_CONFIG}>{children}</App>
            <DomAccessibility />
          </MotionConfig>
        </ConfigProvider>
      </ThemeContext.Provider>
    </LocaleProvider>
  );
}
