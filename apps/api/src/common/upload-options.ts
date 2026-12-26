/**
 * Options multer communes aux dépôts de fichiers. Les navigateurs envoient le nom du fichier en
 * UTF-8 (accents, arabe) : il est lu comme tel, car il peut être affiché ou servir de titre.
 */
export const UTF8_FILENAMES = { defParamCharset: 'utf8' };
