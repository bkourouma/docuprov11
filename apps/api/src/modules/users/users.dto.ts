import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '../auth/login.dto';

/**
 * Mot de passe provisoire fixé par un gestionnaire. L'écran de connexion retire les espaces de
 * début et de fin de la saisie : un mot de passe qui en porte ne pourrait plus jamais être saisi.
 * Même règle que les écrans de choix du mot de passe (`apps/web/app/lib/account-api.ts`).
 */
const temporaryPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH)
  .refine((p) => p === p.trim(), 'Le mot de passe ne doit ni commencer ni finir par un espace.');

/**
 * Création DIRECTE d'un collaborateur par l'administrateur (FR-033) : identifiant libre et mot de
 * passe provisoire, à changer à la première connexion. Elle sert aux personnes sans adresse e-mail
 * et aux plateformes sans envoi d'e-mail : l'adresse est donc FACULTATIVE ici.
 *
 * L'adresse saisie est une adresse de CONTACT non prouvée (FR-054) : elle sert à joindre la
 * personne par le canal e-mail des notifications (§03.5), jamais à l'identifier ni à rattacher son
 * compte. Sans adresse, la personne ne reçoit pas de notification par e-mail.
 *
 * L'identifiant libre ne doit pas avoir la forme d'une adresse (FR-023) : contrôle dans le service,
 * qui répond avec un code stable.
 */
export const createUserSchema = z.object({
  username: z.string().trim().min(1).max(400),
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  email: z.string().trim().email('Adresse e-mail invalide').max(200).nullable().optional(),
  password: temporaryPassword,
  isAdmin: z.boolean().optional(),
  groupId: z.number().int().positive().optional(),
  roleId: z.number().int().positive().nullable().optional(),
  /** Habilitation de confidentialité : rang minimal que l'utilisateur peut consulter. */
  confidentialiteId: z.number().int().positive().nullable().optional(),
});

/**
 * Mise à jour partielle. Les champs d'IDENTITÉ (`username`, `firstName`, `lastName`, `email`,
 * `password`) ne sont modifiables que pour un compte à identifiant libre, non exploitant et propre
 * à ce tenant (FR-053) ; une valeur identique à l'actuelle n'est pas un changement (l'écran
 * d'édition renvoie tout le formulaire). `password` pose un mot de passe PROVISOIRE (à changer à
 * la première connexion). `isDisabled` et `isAdmin` passent par les mêmes contrôles que
 * `POST /users/:id/disable|enable` (dernier administrateur, soi-même).
 */
export const updateUserSchema = z.object({
  username: z.string().trim().min(1).max(400).optional(),
  firstName: z.string().trim().min(1).max(50).optional(),
  lastName: z.string().trim().min(1).max(50).optional(),
  email: z.string().trim().email('Adresse e-mail invalide').max(200).nullable().optional(),
  password: temporaryPassword.optional(),
  isDisabled: z.boolean().optional(),
  isAdmin: z.boolean().optional(),
  roleId: z.number().int().positive().nullable().optional(),
  /** Habilitation de confidentialité : rang minimal que l'utilisateur peut consulter. */
  confidentialiteId: z.number().int().positive().nullable().optional(),
});

/**
 * Affectation EN MASSE du niveau de confidentialité (écran « Confidentialité des utilisateurs »,
 * menu Sécurité Documentaire). Volontairement distinct de `updateUserSchema` : cet écran est
 * accessible sans le menu « Utilisateurs », il ne doit donc jamais servir de porte dérobée vers
 * `isAdmin`, `roleId` ou `password`. `null` retire l'habilitation.
 */
export const bulkConfidentialiteSchema = z.object({
  userIds: z.array(z.number().int().positive()).min(1),
  confidentialiteId: z.number().int().positive().nullable(),
});

/**
 * Réinitialisation du mot de passe (FR-036) : compte à adresse prouvée -> un lien part à cette
 * adresse et `newPassword` est ignoré (l'administrateur ne fixe rien) ; compte à identifiant
 * libre -> `newPassword` est obligatoire et devient le mot de passe provisoire.
 */
export const resetPasswordSchema = z.object({
  newPassword: temporaryPassword.optional(),
});

export const assignGroupSchema = z.object({
  groupId: z.number().int().positive(),
  isDefault: z.boolean().optional(),
});

export const createGroupSchema = z.object({
  // 200 = taille de la colonne `app_group.name`.
  name: z.string().trim().min(1).max(200),
});

export type CreateUserDto = z.infer<typeof createUserSchema>;
export type UpdateUserDto = z.infer<typeof updateUserSchema>;
export type BulkConfidentialiteDto = z.infer<typeof bulkConfidentialiteSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type AssignGroupDto = z.infer<typeof assignGroupSchema>;
export type CreateGroupDto = z.infer<typeof createGroupSchema>;
