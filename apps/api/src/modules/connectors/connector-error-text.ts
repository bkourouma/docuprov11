import {
  CredentialsCryptoError,
  OAuthConfigError,
  OAuthFlowError,
  fillTemplate,
} from '@archivage/connectors';
import { createTranslator, currentLocale, t, type Messages } from '../../i18n';
import { messages as defaultRegistry } from '../../i18n/messages';

/** Erreurs du paquet connecteurs qui portent un modèle de message traduisible. */
export type ConnectorTemplateError = CredentialsCryptoError | OAuthConfigError | OAuthFlowError;

export function isConnectorTemplateError(e: unknown): e is ConnectorTemplateError {
  return (
    e instanceof CredentialsCryptoError || e instanceof OAuthConfigError || e instanceof OAuthFlowError
  );
}

/**
 * Message d'une de ces erreurs, dans la langue de la requête (français par défaut, identique au
 * message d'origine). Les variables restent des valeurs brutes, non traduites.
 */
export function connectorErrorText(e: ConnectorTemplateError): string {
  return t(e.template, e.vars);
}

// ---------------------------------------------------------------------------
// Messages STOCKÉS en français (worker, paquet connecteurs) : traduits à la lecture.
// ---------------------------------------------------------------------------

interface StoredMatcher {
  key: string;
  re: RegExp;
  /** Nom de variable de chaque groupe capturant (dans l'ordre). */
  groups: string[];
  literalLength: number;
}

/** Texte littéral minimal (hors variables) pour qu'un gabarit soit utilisé : évite `{a} : {b}`. */
const MIN_LITERAL_LENGTH = 8;
const MAX_DETAIL_DEPTH = 2;
/**
 * Variables qui portent elles-mêmes un texte français connu (message d'une autre erreur, libellé
 * d'un type de connecteur) : traduites récursivement. Les autres variables restent brutes ; en
 * particulier `problemes` (fragments de validation de schéma) n'est pas traduisible.
 */
const NESTED_VARS = ['detail', 'raison'] as const;
/**
 * Gabarits dont `{nom}` est le libellé d'un type de connecteur (texte du registre, jamais saisi) :
 * seuls ces gabarits traduisent cette variable. Ailleurs `nom` reste brut.
 */
const TYPE_LABEL_TEMPLATES: ReadonlySet<string> = new Set([
  "Le mode demandé n'est pas supporté par le connecteur « {nom} ».",
  'Configuration du connecteur « {nom} » invalide : {problemes}',
  'Identifiants du connecteur « {nom} » invalides : {problemes}',
]);
/** Borne de longueur : au-delà, le message est rendu tel quel. */
export const STORED_MESSAGE_MAX_LENGTH = 4000;
const VAR_SPLIT_RE = /\{(\w+)\}/g;
const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matchersCache = new WeakMap<Messages, StoredMatcher[]>();

function buildMatchers(registry: Messages): StoredMatcher[] {
  const out: StoredMatcher[] = [];
  for (const key of Object.keys(registry)) {
    if (!/\{\w+\}/.test(key)) continue;
    const groups: string[] = [];
    let source = '';
    let literalLength = 0;
    let last = 0;
    for (const m of key.matchAll(VAR_SPLIT_RE)) {
      const literal = key.slice(last, m.index);
      source += escapeRe(literal);
      literalLength += literal.length;
      const name = m[1]!;
      const seen = groups.indexOf(name);
      if (seen >= 0) source += `\\${seen + 1}`;
      else {
        groups.push(name);
        source += '([\\s\\S]+?)';
      }
      last = m.index + m[0].length;
    }
    const tail = key.slice(last);
    source += escapeRe(tail);
    literalLength += tail.length;
    if (literalLength < MIN_LITERAL_LENGTH) continue;
    out.push({ key, re: new RegExp(`^${source}$`), groups, literalLength });
  }
  return out.sort((a, b) => b.literalLength - a.literalLength);
}

function matchersOf(registry: Messages): StoredMatcher[] {
  let m = matchersCache.get(registry);
  if (!m) {
    m = buildMatchers(registry);
    matchersCache.set(registry, m);
  }
  return m;
}

function translateStored(message: string, registry: Messages, depth: number): string {
  const tr = createTranslator(currentLocale(), registry);
  if (Object.prototype.hasOwnProperty.call(registry, message)) return tr.t(message);
  for (const matcher of matchersOf(registry)) {
    const match = matcher.re.exec(message);
    if (!match) continue;
    const vars: Record<string, string> = {};
    matcher.groups.forEach((name, i) => {
      vars[name] = match[i + 1]!;
    });
    // Aller-retour exact : le gabarit rempli doit redonner le message stocké au caractère près.
    if (fillTemplate(matcher.key, vars) !== message) continue;
    const shown: Record<string, string> = { ...vars };
    if (depth < MAX_DETAIL_DEPTH) {
      const nested: readonly string[] = TYPE_LABEL_TEMPLATES.has(matcher.key)
        ? [...NESTED_VARS, 'nom']
        : NESTED_VARS;
      for (const name of nested) {
        const inner = vars[name];
        if (inner !== undefined) shown[name] = translateStored(inner, registry, depth + 1);
      }
    }
    return tr.t(matcher.key, shown);
  }
  return message;
}

/**
 * Traduit, dans la langue de la requête, un message d'erreur de connecteur stocké en français
 * (`lastError`, `errorMessage`) : clé exacte du dictionnaire, ou gabarit `{nom}` reconnu avec
 * extraction des variables. Texte inconnu = inchangé ; null/undefined/'' rendus tels quels. Ne
 * lève jamais, n'ajoute ni ne retire aucune information.
 */
export function translateStoredConnectorError(message: string, registry?: Messages): string;
export function translateStoredConnectorError(
  message: string | null,
  registry?: Messages,
): string | null;
export function translateStoredConnectorError(
  message: string | null | undefined,
  registry?: Messages,
): string | null | undefined;
export function translateStoredConnectorError(
  message: string | null | undefined,
  registry: Messages = defaultRegistry,
): string | null | undefined {
  if (!message) return message;
  if (message.length > STORED_MESSAGE_MAX_LENGTH) return message;
  try {
    return translateStored(message, registry, 0);
  } catch {
    return message;
  }
}
