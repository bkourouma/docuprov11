// Validation pure du formulaire « Nouveau document » (testable seule).
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/** Traducteur par défaut : le texte français tel quel (appelants sans i18n et tests existants). */
const frT: TFunction = createTranslator('fr').t;

/** Littéraux français = clés du dictionnaire ; la traduction se fait à l'affichage (`t(...)`). */
export const TITLE_REQUIRED_MESSAGE = 'Saisissez un titre.';
export const IMPORT_FILE_REQUIRED_MESSAGE = 'Choisissez le fichier DOCX à importer, ou décochez l’option.';

/** Le titre est obligatoire sauf avec l'import DOCX (le nom du fichier est alors repris). */
export function validateTitle(
  label: string | null | undefined,
  withImport: boolean,
  t: TFunction = frT,
): string | null {
  if (withImport) return null;
  return label?.trim() ? null : t(TITLE_REQUIRED_MESSAGE);
}

/** Avec l'import DOCX, un fichier est requis. */
export function validateImportFile(hasFile: boolean, withImport: boolean, t: TFunction = frT): string | null {
  return withImport && !hasFile ? t(IMPORT_FILE_REQUIRED_MESSAGE) : null;
}
