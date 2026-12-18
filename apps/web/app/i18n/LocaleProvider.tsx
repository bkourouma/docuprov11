'use client';

import { createContext, useCallback, useContext, useMemo, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  LOCALE_COOKIE_MAX_AGE_S,
  dirOf,
  type Direction,
  type Locale,
} from './config';
import { apiFetch } from '../lib/api';
import { readSessionToken } from '../lib/session';
import { persistLocale } from './locale-header';
import { getTranslator, type Translator } from './translate';

const LocaleContext = createContext<Translator>(getTranslator(DEFAULT_LOCALE));
const SetLocaleContext = createContext<{ setLocale: (next: Locale) => void; pending: boolean }>({
  setLocale: () => {},
  pending: false,
});

/**
 * Fournit la langue au sous-arbre client. `locale` vient du cookie lu côté serveur par
 * `app/layout.tsx` (via `Providers`) : un `router.refresh()` après changement de cookie suffit
 * à tout rebasculer. Hors fournisseur (tests, rendu isolé), la langue est le français.
 */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const setLocale = useCallback(
    (next: Locale) => {
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${LOCALE_COOKIE}=${next}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE_S}; SameSite=Lax${secure}`;
      // Profil : après le cookie (l'en-tête de langue est déjà le nouveau), sans attendre.
      persistLocale(next, {
        readToken: readSessionToken,
        send: (locale) =>
          apiFetch('/auth/profile/locale', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ locale }),
          }),
      });
      startTransition(() => router.refresh());
    },
    [router],
  );

  const translator = useMemo(() => getTranslator(locale), [locale]);
  const setter = useMemo(() => ({ setLocale, pending }), [setLocale, pending]);

  return (
    <LocaleContext.Provider value={translator}>
      <SetLocaleContext.Provider value={setter}>{children}</SetLocaleContext.Provider>
    </LocaleContext.Provider>
  );
}

/**
 * Traduction dans un composant client :
 * `const { t, tn, locale, dir, format } = useT();` puis `t('Texte français {x}', { x })`.
 */
export function useT(): Translator {
  return useContext(LocaleContext);
}

/** Langue courante et son changement (écrit le cookie puis rafraîchit la page). */
export function useLocale(): {
  locale: Locale;
  dir: Direction;
  setLocale: (next: Locale) => void;
  pending: boolean;
} {
  const { locale } = useContext(LocaleContext);
  const { setLocale, pending } = useContext(SetLocaleContext);
  return { locale, dir: dirOf(locale), setLocale, pending };
}
