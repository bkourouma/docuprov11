import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { ZodIssue, ZodSchema } from 'zod';
import { t } from '../i18n';

/** Clé paramétrée (message par défaut de zod v3, en anglais) d'une issue, avec ses variables. */
interface DefaultKey {
  key: string;
  vars: Record<string, string | number>;
}

/** Valeurs d'un enum zod, comme dans le message par défaut : `'a' | 'b'`. */
function joinValues(values: unknown[]): string {
  return values.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(' | ');
}

/**
 * Reconstruit, à partir du CODE de l'issue (jamais en analysant le texte), la clé du message par défaut
 * de zod v3. Renvoie null pour les motifs non couverts (le message est alors traité comme personnalisé).
 */
function defaultKeyOf(issue: ZodIssue): DefaultKey | null {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.received === 'undefined') return { key: 'Required', vars: {} };
      return {
        key: 'Expected {expected}, received {received}',
        vars: { expected: issue.expected, received: issue.received },
      };
    case 'invalid_string':
      if (issue.validation === 'email') return { key: 'Invalid email', vars: {} };
      if (issue.validation === 'url') return { key: 'Invalid url', vars: {} };
      if (issue.validation === 'uuid') return { key: 'Invalid uuid', vars: {} };
      return { key: 'Invalid', vars: {} };
    case 'invalid_enum_value':
      return {
        key: "Invalid enum value. Expected {expected}, received '{received}'",
        vars: { expected: joinValues(issue.options), received: String(issue.received) },
      };
    case 'custom':
      return { key: 'Invalid input', vars: {} };
    case 'too_small': {
      const min = Number(issue.minimum);
      if (issue.type === 'string' && issue.inclusive && !issue.exact) {
        return { key: 'String must contain at least {min} character(s)', vars: { min } };
      }
      if (issue.type === 'array' && issue.inclusive && !issue.exact) {
        return { key: 'Array must contain at least {min} element(s)', vars: { min } };
      }
      if (issue.type === 'number' && !issue.exact) {
        return {
          key: issue.inclusive ? 'Number must be greater than or equal to {min}' : 'Number must be greater than {min}',
          vars: { min },
        };
      }
      return null;
    }
    case 'too_big': {
      const max = Number(issue.maximum);
      if (issue.type === 'string' && issue.inclusive && !issue.exact) {
        return { key: 'String must contain at most {max} character(s)', vars: { max } };
      }
      if (issue.type === 'array' && issue.inclusive && !issue.exact) {
        return { key: 'Array must contain at most {max} element(s)', vars: { max } };
      }
      if (issue.type === 'number' && !issue.exact) {
        return {
          key: issue.inclusive ? 'Number must be less than or equal to {max}' : 'Number must be less than {max}',
          vars: { max },
        };
      }
      return null;
    }
    default:
      return null;
  }
}

/** Substitution `{nom}` identique à celle du traducteur (sert à reconnaître le message par défaut). */
function fill(key: string, vars: Record<string, string | number>): string {
  return key.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole));
}

/**
 * Message d'une issue dans la langue de la requête : message par défaut de zod -> clé paramétrée
 * (français/inconnu : texte anglais d'origine, inchangé) ; message personnalisé -> `t(message)`.
 */
function translateIssueMessage(issue: ZodIssue): string {
  const def = defaultKeyOf(issue);
  if (def && issue.message === fill(def.key, def.vars)) return t(def.key, def.vars);
  return t(issue.message);
}

/** Validates a request payload against a Zod schema; throws 400 with details on failure. */
export class ZodValidationPipe<T> implements PipeTransform {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException(
        result.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${translateIssueMessage(i)}`),
      );
    }
    return result.data;
  }
}
