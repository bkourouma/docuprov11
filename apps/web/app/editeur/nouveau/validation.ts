// Validation pure du formulaire « Nouveau document » (testable seule).

export const TITLE_REQUIRED_MESSAGE = 'Saisissez un titre.';
export const IMPORT_FILE_REQUIRED_MESSAGE = 'Choisissez le fichier DOCX à importer, ou décochez l’option.';

/** Le titre est obligatoire sauf avec l'import DOCX (le nom du fichier est alors repris). */
export function validateTitle(label: string | null | undefined, withImport: boolean): string | null {
  if (withImport) return null;
  return label?.trim() ? null : TITLE_REQUIRED_MESSAGE;
}

/** Avec l'import DOCX, un fichier est requis. */
export function validateImportFile(hasFile: boolean, withImport: boolean): string | null {
  return withImport && !hasFile ? IMPORT_FILE_REQUIRED_MESSAGE : null;
}
