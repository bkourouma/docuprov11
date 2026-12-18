import type { Prisma } from '@archivage/db';
import { ASSIGNABLE_MENU_KEYS } from '../../roles/menu-catalog';
import type { StarterPackResult } from '../tenants.contracts';

// Jeu de départ d'un tenant neuf (FR-004) : l'état d'une installation vierge, sans donnée de
// démonstration ni donnée d'un autre tenant. À exécuter DANS `runAsTenant(tenantId, …)` : c'est
// l'extension de cloisonnement qui pose `tenantId` sur chaque écriture.
//
// Pas de racine de plan de classement, de localisation ou de dossier : les écrans créent un élément
// sans parent comme élément racine (voir `createPlanSchema`), une racine neutre serait donc une
// ligne superflue visible dans les arbres.

export const STARTER_ADMIN_ROLE_NAME = 'Admin système';
export const STARTER_ADMIN_ROLE_DESCRIPTION =
  'Rôle système par défaut — accès à tous les menus. Non supprimable.';
export const STARTER_ADMIN_GROUP_NAME = 'Administrateurs';

export const STARTER_FILE_TYPES = [
  { extension: '.pdf', friendlyName: 'PDF', isMedia: false },
  { extension: '.jpg', friendlyName: 'Image JPEG', isMedia: true },
  { extension: '.png', friendlyName: 'Image PNG', isMedia: true },
  { extension: '.tiff', friendlyName: 'Image TIFF', isMedia: true },
] as const;

/** Types d'imputation de courrier ; `suivi` déclenche le « traité » automatique à la lecture. */
export const STARTER_INPUTATION_TYPES = [
  { label: 'Validation DG', suivi: false },
  { label: 'Pour Suivi', suivi: true },
  { label: 'Validation Direction', suivi: false },
  { label: 'En Copie', suivi: false },
] as const;

export const STARTER_EXTERNAL_ENTITY_TYPE = 'Non défini';
export const STARTER_DESTRUCTION_MODES = ['Broyage', 'Incinération', 'Effacement numérique'] as const;
export const STARTER_FINAL_FATES = ['Conservation définitive', 'Destruction', 'Versement aux archives'] as const;
export const STARTER_LENDING_MOTIVES = ['Consultation', 'Contrôle', 'Litige'] as const;

/** Sous-ensemble du client de transaction que le jeu de départ utilise. */
export type StarterPackDb = Pick<
  Prisma.TransactionClient,
  | 'role'
  | 'roleMenuPermission'
  | 'appGroup'
  | 'fileType'
  | 'mailInputationType'
  | 'externalEntityType'
  | 'destructionMode'
  | 'finalFate'
  | 'lendingMotive'
  | 'gedAiSetting'
  | 'emailTemplateSetting'
  | 'wfBudget'
>;

/**
 * Crée le jeu de départ du tenant courant. Les identifiants des types d'imputation sont ordinaires :
 * seul le libellé les désigne (les identifiants figés 5, 10, 14 et 17 sont ceux d'une installation
 * historique).
 */
export async function applyStarterPack(
  tx: StarterPackDb,
  tenantId: number,
  options: { skipInputationTypes?: boolean } = {},
): Promise<StarterPackResult> {
  // Le jeu de départ n'écrit que dans le tenant du contexte : le paramètre sert aux traces et aux tests.
  void tenantId;

  const role = await tx.role.create({
    data: { name: STARTER_ADMIN_ROLE_NAME, description: STARTER_ADMIN_ROLE_DESCRIPTION, isSystem: true },
    select: { roleId: true },
  });
  await tx.roleMenuPermission.createMany({
    data: ASSIGNABLE_MENU_KEYS.map((menuKey) => ({ roleId: role.roleId, menuKey })),
  });
  const group = await tx.appGroup.create({ data: { name: STARTER_ADMIN_GROUP_NAME }, select: { groupId: true } });

  await tx.fileType.createMany({ data: STARTER_FILE_TYPES.map((f) => ({ ...f })) });

  // Référentiels d'amorce : sans eux, les écrans de cycle de vie, de communication et de courrier
  // n'ont rien à proposer au premier démarrage.
  // Si le lot courrier fournit les types d'imputation système, c'est lui qui les crée (pas de doublon).
  if (!options.skipInputationTypes) {
    await tx.mailInputationType.createMany({ data: STARTER_INPUTATION_TYPES.map((t) => ({ ...t })) });
  }
  await tx.externalEntityType.create({ data: { label: STARTER_EXTERNAL_ENTITY_TYPE } });
  await tx.destructionMode.createMany({ data: STARTER_DESTRUCTION_MODES.map((label) => ({ label })) });
  await tx.finalFate.createMany({ data: STARTER_FINAL_FATES.map((label) => ({ label })) });
  await tx.lendingMotive.createMany({ data: STARTER_LENDING_MOTIVES.map((label) => ({ label })) });

  // Réglages à une ligne par tenant. IA désactivée : aucun appel ni donnée sortante tant que le
  // tenant n'a pas choisi ; masquage actif.
  await tx.gedAiSetting.create({ data: { mode: 0, maskingEnabled: true } });
  await tx.emailTemplateSetting.create({ data: {} });
  // Budget global des agents : sans plafond chiffré, arrêt d'urgence inactif.
  await tx.wfBudget.create({ data: { periodKind: 0 } });

  return { adminRoleId: role.roleId, adminGroupId: group.groupId };
}
