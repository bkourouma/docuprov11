// Références d'un connecteur relues dans le tenant du job (règle R1 du socle multi-tenant).
//
// Le dossier cible et les groupes de droits d'un connecteur sont des identifiants scalaires : la
// base ne vérifie pas qu'ils appartiennent au même tenant que le connecteur. Avant d'écrire un
// document ou une permission, le worker les relit donc dans le contexte du job ; un identifiant
// introuvable dans ce tenant arrête le traitement (rien n'est créé).
import type { PrismaClient } from '@prisma/client';
import { fillTemplate, rightsConfigSchema } from '@archivage/connectors';

export type ReferencePrisma = Pick<PrismaClient, 'dossier' | 'appUserGroup'>;

/** Messages stockés (traduits à la lecture par l'API) : libellés existants. */
export const TARGET_DOSSIER_NOT_FOUND = 'Dossier cible introuvable';
export const MISSING_GROUPS_TEMPLATE = 'Groupe(s) de droits inexistant(s) : {liste}';

/** Groupes cités par la clé `rights` de la configuration (repli et correspondances). */
export function referencedGroupIds(config: unknown): number[] {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) return [];
  const parsed = rightsConfigSchema.safeParse((config as { rights?: unknown }).rights ?? {});
  if (!parsed.success) return [];
  return [
    ...new Set([...parsed.data.fallbackUserGroupIds, ...Object.values(parsed.data.principalMap)]),
  ];
}

/**
 * Relit le dossier cible et les groupes de droits dans le tenant courant (l'extension filtre les
 * lectures). Renvoie le message d'erreur à enregistrer, ou `null` si tout est du tenant.
 */
export async function findMissingTenantReference(
  prisma: ReferencePrisma,
  config: unknown,
  targetDossierId: number | null,
): Promise<string | null> {
  if (targetDossierId != null) {
    const dossier = await prisma.dossier.findFirst({
      where: { dossierId: targetDossierId },
      select: { dossierId: true },
    });
    if (!dossier) return TARGET_DOSSIER_NOT_FOUND;
  }
  const wanted = referencedGroupIds(config);
  if (wanted.length > 0) {
    const found = await prisma.appUserGroup.findMany({
      where: { userGroupId: { in: wanted } },
      select: { userGroupId: true },
    });
    const known = new Set(found.map((g) => g.userGroupId));
    const missing = wanted.filter((g) => !known.has(g));
    if (missing.length > 0) return fillTemplate(MISSING_GROUPS_TEMPLATE, { liste: missing.join(', ') });
  }
  return null;
}
