/**
 * En-tête `Content-Disposition` valide pour un nom de fichier éventuellement non ASCII.
 *
 * - Nom ASCII sûr (lettres, chiffres, `. _ -` et espace) : `attachment; filename="documents.xlsx"`,
 *   exactement comme avant.
 * - Sinon : un repli ASCII dans `filename` (pour les clients anciens) ET le nom réel dans
 *   `filename*=UTF-8''…` (RFC 5987 / 6266), percent-encodé.
 */

const SAFE_ASCII = /^[A-Za-z0-9._ -]+$/;

/** Repli ASCII : accents retirés, tout autre caractère remplacé par `_` (suites écrasées). */
function asciiFallback(filename: string): string {
  const stripped = filename
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9._ -]+/g, '_')
    .replace(/_{2,}/g, '_');
  const dot = stripped.lastIndexOf('.');
  const ext = dot > 0 ? stripped.slice(dot) : '';
  const base = dot > 0 ? stripped.slice(0, dot) : stripped;
  // Rien de lisible ne subsiste (nom entièrement non latin) : nom générique, extension conservée.
  return /[A-Za-z0-9]/.test(base) ? stripped : `download${ext}`;
}

/** Encodage RFC 5987 : `encodeURIComponent` + les 5 caractères qu'il laisse passer. */
function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function contentDisposition(type: 'attachment' | 'inline', filename: string): string {
  if (SAFE_ASCII.test(filename)) return `${type}; filename="${filename}"`;
  return `${type}; filename="${asciiFallback(filename)}"; filename*=UTF-8''${encodeRfc5987(filename)}`;
}
