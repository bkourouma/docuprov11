import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { z, type ZodIssue, type ZodSchema } from 'zod';
import { DEFAULT_LOCALE, currentLocale, t, translateKey } from '../i18n';
import { markLocalized } from './localized-error';

/** Phrase de remplacement (clé française, avec ses variables) d'un message par défaut de zod. */
interface Fallback {
  key: string;
  vars?: Record<string, string | number>;
}

const INVALID: Fallback = { key: 'Valeur invalide' };
const BAD_FORMAT: Fallback = { key: 'Une valeur n’a pas le format attendu' };
const BAD_DATE: Fallback = { key: 'La date n’est pas valide' };
const BAD_CHOICE: Fallback = { key: 'Une valeur ne fait pas partie des choix possibles' };
const MISSING: Fallback = { key: 'Une valeur obligatoire est manquante' };

/** Borne non respectée d'un texte, d'un nombre ou d'une liste. */
function boundFallback(issue: Extract<ZodIssue, { code: 'too_small' | 'too_big' }>): Fallback {
  const small = issue.code === 'too_small';
  const bound = Number(small ? issue.minimum : issue.maximum);
  const vars: Fallback['vars'] = small ? { min: bound } : { max: bound };
  const { type, exact, inclusive } = issue;
  if (type === 'string') {
    if (exact) return { key: 'Une valeur doit contenir exactement {n} caractère(s)', vars: { n: bound } };
    return small
      ? { key: 'Une valeur est trop courte ({min} caractère(s) au minimum)', vars }
      : { key: 'Une valeur est trop longue ({max} caractère(s) au maximum)', vars };
  }
  if (type === 'array' || type === 'set') {
    if (exact) return { key: 'Une liste doit contenir exactement {n} élément(s)', vars: { n: bound } };
    return small
      ? { key: 'Une liste doit contenir au moins {min} élément(s)', vars }
      : { key: 'Une liste doit contenir au plus {max} élément(s)', vars };
  }
  if (type === 'number' || type === 'bigint') {
    if (exact) return INVALID;
    if (small) {
      return { key: inclusive ? 'Un nombre doit être supérieur ou égal à {min}' : 'Un nombre doit être supérieur à {min}', vars };
    }
    return { key: inclusive ? 'Un nombre doit être inférieur ou égal à {max}' : 'Un nombre doit être inférieur à {max}', vars };
  }
  return type === 'date' ? BAD_DATE : INVALID;
}

/** Phrase claire, sans nom technique, choisie d'après le CODE de l'issue (jamais d'après le texte). */
function fallbackOf(issue: ZodIssue): Fallback {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.received === 'undefined' || issue.received === 'null') return MISSING;
      if (issue.expected === 'integer') return { key: 'Un nombre entier est attendu' };
      return issue.expected === 'date' ? BAD_DATE : BAD_FORMAT;
    case 'invalid_string':
      if (issue.validation === 'email') return { key: 'L’adresse e-mail n’est pas valide' };
      if (issue.validation === 'url') return { key: 'L’adresse web n’est pas valide' };
      if (issue.validation === 'datetime' || issue.validation === 'date') return BAD_DATE;
      return BAD_FORMAT;
    case 'invalid_enum_value':
    case 'invalid_literal':
      return BAD_CHOICE;
    case 'too_small':
    case 'too_big':
      return boundFallback(issue);
    case 'invalid_date':
      return BAD_DATE;
    case 'unrecognized_keys':
      return { key: 'La demande contient une information non prévue' };
    case 'not_multiple_of':
      return { key: 'Un nombre doit être un multiple de {step}', vars: { step: Number(issue.multipleOf) } };
    default:
      return INVALID;
  }
}

/** Vrai si le message est celui que zod écrit de lui-même (le schéma n'en donne pas de propre). */
function isZodDefault(issue: ZodIssue): boolean {
  return issue.message === z.defaultErrorMap(issue, { defaultError: 'Invalid input', data: undefined }).message;
}

/**
 * Message d'une issue dans la langue de la requête : message par défaut de zod remplacé par une phrase
 * du dictionnaire ; message propre au champ conservé et traduit s'il est connu. `translated` : le texte
 * rendu est bien dans la langue demandée.
 */
function issueMessage(issue: ZodIssue): { text: string; translated: boolean } {
  const locale = currentLocale();
  const { key, vars } = isZodDefault(issue) ? fallbackOf(issue) : { key: issue.message, vars: undefined };
  return { text: t(key, vars), translated: locale !== DEFAULT_LOCALE && translateKey(locale, key) !== null };
}

/** Validates a request payload against a Zod schema; throws 400 with details on failure. */
export class ZodValidationPipe<T> implements PipeTransform {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      const issues = result.error.issues.map((i) => ({ path: i.path.join('.') || '(root)', ...issueMessage(i) }));
      // Le chemin reste en tête (détail par champ) : le web le retire avant l'affichage.
      const error = new BadRequestException(issues.map((i) => `${i.path}: ${i.text}`));
      throw issues.every((i) => i.translated) ? markLocalized(error) : error;
    }
    return result.data;
  }
}
