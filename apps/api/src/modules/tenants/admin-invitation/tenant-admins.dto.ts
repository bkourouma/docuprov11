import { z } from 'zod';
import { FIELD_MESSAGES } from '../provisioning/create-tenant.dto';

/** Forme d'une adresse e-mail : un identifiant libre n'en a jamais la forme. */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

const trimmed = (max: number, message: string, min = 1) => z.string().trim().min(min, message).max(max, message);

/**
 * Invitation d'un administrateur. `supportConsentRef` : référence de l'accord écrit de l'adresse de
 * contact du tenant (numéro de ticket, de courriel, de document) ; ce n'est jamais un secret.
 */
export const inviteTenantAdminSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(200, FIELD_MESSAGES.emailLength).email(FIELD_MESSAGES.email),
    name: trimmed(101, FIELD_MESSAGES.adminName).optional(),
    supportConsentRef: trimmed(300, 'La référence de l’accord écrit doit faire entre 10 et 300 caractères', 10).optional(),
  })
  .strict();

export type InviteTenantAdminDto = z.infer<typeof inviteTenantAdminSchema>;

/** Administrateur direct : identifiant libre (pas une adresse), mot de passe généré par le système. */
export const createDirectTenantAdminSchema = z
  .object({
    login: trimmed(100, FIELD_MESSAGES.login, 3).refine((v) => !ADDRESS_FORM.test(v) && !/\s/.test(v), {
      message: "L'identifiant ne doit ni contenir d'espace ni avoir la forme d'une adresse e-mail",
    }),
    firstName: trimmed(50, FIELD_MESSAGES.firstName),
    lastName: trimmed(50, FIELD_MESSAGES.lastName),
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
