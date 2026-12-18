import { z } from 'zod';

/** Forme d'une adresse e-mail : un identifiant libre n'en a jamais la forme. */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

const trimmed = (max: number, min = 1) => z.string().trim().min(min).max(max);

/**
 * Invitation d'un administrateur. `supportConsentRef` : référence de l'accord écrit de l'adresse de
 * contact du tenant (numéro de ticket, de courriel, de document) ; ce n'est jamais un secret.
 */
export const inviteTenantAdminSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(200).email(),
    name: trimmed(101).optional(),
    supportConsentRef: trimmed(300, 10).optional(),
  })
  .strict();

export type InviteTenantAdminDto = z.infer<typeof inviteTenantAdminSchema>;

/** Administrateur direct : identifiant libre (pas une adresse), mot de passe généré par le système. */
export const createDirectTenantAdminSchema = z
  .object({
    login: trimmed(100, 3).refine((v) => !ADDRESS_FORM.test(v) && !/\s/.test(v), {
      message: "L'identifiant ne doit ni contenir d'espace ni avoir la forme d'une adresse e-mail",
    }),
    firstName: trimmed(50),
    lastName: trimmed(50),
  })
  .strict();

export type CreateDirectTenantAdminDto = z.infer<typeof createDirectTenantAdminSchema>;

export interface InviteAdminResult {
  invitationId: number;
  expiresAt: Date;
  kind: 'member' | 'support_admin';
  deliveryStatus: 'sent' | 'not_sent';
}

export interface PendingInvitationView {
  invitationId: number;
  email: string;
  kind: string;
  isAdmin: boolean;
  expiresAt: Date;
  createdAt: Date;
  invitedByAccountId: number | null;
  expired: boolean;
}
