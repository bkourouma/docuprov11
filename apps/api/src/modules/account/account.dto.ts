import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '../auth/login.dto';

const tokenField = z.string().min(1).max(200);

export const tokenSchema = z.object({ token: tokenField });
export type TokenDto = z.infer<typeof tokenSchema>;

export const passwordResetConfirmSchema = z.object({
  token: tokenField,
  newPassword: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères`)
    .max(128, 'Le mot de passe ne doit pas dépasser 128 caractères'),
});
export type PasswordResetConfirmDto = z.infer<typeof passwordResetConfirmSchema>;

export const emailProofRequestSchema = z.object({
  email: z.string().trim().toLowerCase().max(200).email('Adresse e-mail invalide'),
  currentPassword: z.string().min(1),
});
export type EmailProofRequestDto = z.infer<typeof emailProofRequestSchema>;

export const updateIdentitySchema = z.object({
  firstName: z.string().trim().min(1, 'Le prénom doit faire entre 1 et 50 caractères').max(50, 'Le prénom doit faire entre 1 et 50 caractères'),
  lastName: z.string().trim().min(1, 'Le nom doit faire entre 1 et 50 caractères').max(50, 'Le nom doit faire entre 1 et 50 caractères'),
});
export type UpdateIdentityDto = z.infer<typeof updateIdentitySchema>;
