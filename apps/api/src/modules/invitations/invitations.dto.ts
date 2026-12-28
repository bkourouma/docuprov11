import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '../auth/login.dto';
import { INT4_MAX } from '../../common/parse-id.pipe';
import { normalizeInvitationEmail } from './invitation-rules';

/** Taille de colonne `tenant_invitation.email`. */
const EMAIL_MAX = 200;

export const createInvitationSchema = z.object({
  email: z
    .string()
    .trim()
    .max(EMAIL_MAX)
    .email("L'adresse e-mail est obligatoire et doit être valide")
    .transform(normalizeInvitationEmail),
  roleId: z.number().int().positive().max(INT4_MAX).nullable().optional(),
  isAdmin: z.boolean().optional(),
});

/** `open` (défaut) : en attente et échues ; `all` : tout l'historique. */
export const listInvitationsSchema = z.object({
  scope: z.enum(['open', 'all']).optional(),
});

/** Le jeton n'est jamais décrit plus finement ici : une forme invalide donne la même réponse qu'un jeton inconnu. */
const tokenField = z.string().max(512);

const FIRST_NAME = 'Le prénom doit faire entre 1 et 50 caractères';
const LAST_NAME = 'Le nom doit faire entre 1 et 50 caractères';

export const inspectInvitationSchema = z.object({ token: tokenField });

export const acceptInvitationSchema = z.object({
  token: tokenField,
  firstName: z.string().trim().min(1, FIRST_NAME).max(50, FIRST_NAME),
  lastName: z.string().trim().min(1, LAST_NAME).max(50, LAST_NAME),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Le mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères`)
    .max(128, 'Le mot de passe ne doit pas dépasser 128 caractères'),
});

export const acceptAuthenticatedSchema = z.object({ token: tokenField });

export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;
export type ListInvitationsDto = z.infer<typeof listInvitationsSchema>;
export type InspectInvitationDto = z.infer<typeof inspectInvitationSchema>;
export type AcceptInvitationDto = z.infer<typeof acceptInvitationSchema>;
export type AcceptAuthenticatedDto = z.infer<typeof acceptAuthenticatedSchema>;
