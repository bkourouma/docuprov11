import type { ZodType } from 'zod';
import { DEFAULT_LOCALE, t, type Locale } from '../../../../i18n';
import { EffectRefusedError, type ApplierContext } from '../../catalog.contracts';

/**
 * Revalidation STRICTE des arguments stockés d'une action préparée (jamais de confiance dans le JSON stocké).
 * Le message d'erreur ne cite que les noms de champs et le type d'anomalie : jamais une valeur (pas de contenu
 * de courrier dans un refus).
 */
export function parseStrict<T>(schema: ZodType<T>, args: unknown, toolKey: string): T {
  const parsed = schema.safeParse(args);
  if (parsed.success) return parsed.data;
  const fields = [
    ...new Set(
      parsed.error.issues.map((issue) => {
        const path = issue.path.join('.');
        if (issue.code === 'unrecognized_keys') {
          return path ? t('champ non prévu dans « {path} »', { path }) : t('champ non prévu');
        }
        return path ? t('« {text} »', { text: path }) : t('arguments');
      }),
    ),
  ].slice(0, 6);
  throw new EffectRefusedError(
    t('Action « {tool} » refusée : arguments invalides ({fields}).', { tool: toolKey, fields: fields.join(t(', ')) }),
    'invalid_arguments',
  );
}

/** Longueur maximale d'un titre de courrier repris dans une notification in-app. */
export const NOTIFICATION_TITLE_MAX = 300;

/** Tronque `text` à `max` caractères (points de code), avec une ellipse finale. */
export function truncate(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('')}…`;
}

/**
 * Langues des destinataires de notification (écrites pendant la requête du valideur, lues par le destinataire).
 * Lecture groupée et HORS transaction, fournie par le répartiteur ; repli français si elle est absente ou échoue.
 */
export async function recipientLocales(
  ctx: Pick<ApplierContext, 'recipientLocales'>,
  userGroupIds: readonly number[],
): Promise<ReadonlyMap<number, Locale>> {
  if (!ctx.recipientLocales || userGroupIds.length === 0) return new Map();
  try {
    return await ctx.recipientLocales([...new Set(userGroupIds)]);
  } catch {
    return new Map();
  }
}

/** Langue d'un destinataire dans le résultat de `recipientLocales` (repli français). */
export function localeFor(locales: ReadonlyMap<number, Locale>, userGroupId: number): Locale {
  return locales.get(userGroupId) ?? DEFAULT_LOCALE;
}
