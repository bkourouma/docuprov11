import { cookies } from 'next/headers';
import { LOCALE_COOKIE, normalizeLocale, type Locale } from './config';
import { getTranslator, type Translator } from './translate';

/** Langue de la requête, lue dans le cookie `docupro-locale` ; repli sur le français. */
export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return normalizeLocale(store.get(LOCALE_COOKIE)?.value);
}

/**
 * Traducteur côté serveur (composants serveur, `generateMetadata`, route handlers) :
 * `const { t, tn, locale, dir, format } = await getT();`
 */
export async function getT(): Promise<Translator> {
  return getTranslator(await getLocale());
}
