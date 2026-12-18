/**
 * Pastilles d'identité de « Mon profil » : le drapeau administrateur et le nom du rôle. Quand le
 * rôle s'appelle lui-même « Administrateur », le drapeau suffit : la même étiquette n'apparaît
 * qu'une fois.
 */
export function shouldShowRoleTag(
  isAdmin: boolean,
  roleName: string | null | undefined,
  adminLabel = 'Administrateur',
): boolean {
  if (!roleName) return false;
  if (!isAdmin) return true;
  return roleName.trim().toLowerCase() !== adminLabel.toLowerCase();
}
