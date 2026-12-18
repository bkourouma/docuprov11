import { z } from 'zod';

/** Forme d'une adresse e-mail : l'identifiant d'un exploitant n'en a jamais la forme. */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

/** Longueur minimale du mot de passe d'un exploitant. */
export const OPERATOR_PASSWORD_MIN = 12;
/** bcrypt ne lit que les 72 premiers octets : au-delà, la saisie serait tronquée sans le dire. */
export const OPERATOR_PASSWORD_MAX = 72;

/** Ajout d'un exploitant : identifiant libre, nom et mot de passe provisoire. */
export const createOperatorSchema = z
  .object({
    login: z
      .string()
      .trim()
      .min(3)
      .max(100)
      .refine((v) => !ADDRESS_FORM.test(v) && !/\s/.test(v), {
        message: "L'identifiant ne doit ni contenir d'espace ni avoir la forme d'une adresse e-mail",
      }),
    firstName: z.string().trim().min(1).max(50),
    lastName: z.string().trim().min(1).max(50),
    password: z.string().min(OPERATOR_PASSWORD_MIN).max(OPERATOR_PASSWORD_MAX),
  })
  .strict();

export type CreateOperatorDto = z.infer<typeof createOperatorSchema>;

/**
 * Changement de mot de passe de l'exploitant connecté : mot de passe actuel et nouveau mot de passe
 * (mêmes bornes que la création, 12 à 72 caractères).
 */
export const changeOperatorPasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(OPERATOR_PASSWORD_MAX),
    newPassword: z.string().min(OPERATOR_PASSWORD_MIN).max(OPERATOR_PASSWORD_MAX),
  })
  .strict();

export type ChangeOperatorPasswordDto = z.infer<typeof changeOperatorPasswordSchema>;
