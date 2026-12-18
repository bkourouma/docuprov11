import { z } from 'zod';
import { MIN_PASSWORD_LENGTH } from '../auth/login.dto';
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
  roleId: z.number().int().positive().nullable().optional(),
  isAdmin: z.boolean().optional(),
});

/** `open` (défaut) : en attente et échues ; `all` : tout l'historique. */
export const listInvitationsSchema = z.object({
  scope: z.enum(['open', 'all']).optional(),
});

/** Le jeton n'est jamais décrit plus finement ici : une forme invalide donne la même réponse qu'un jeton inconnu. */
const tokenField = z.string().max(512);

export const inspectInvitationSchema = z.object({ token: tokenField });

export const acceptInvitationSchema = z.object({
  token: tokenField,
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
  password: z.string().min(MIN_PASSWORD_LENGTH).max(128),
});

export const acceptAuthenticatedSchema = z.object({ token: tokenField });

export type CreateInvitationDto = z.infer<typeof createInvitationSchema>;
export type ListInvitationsDto = z.infer<typeof listInvitationsSchema>;
export type InspectInvitationDto = z.infer<typeof inspectInvitationSchema>;
export type AcceptInvitationDto = z.infer<typeof acceptInvitationSchema>;
export type AcceptAuthenticatedDto = z.infer<typeof acceptAuthenticatedSchema>;
