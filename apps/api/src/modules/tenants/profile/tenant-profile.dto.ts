import { z } from 'zod';
import { FIELD_MESSAGES, tenantIdentityFields } from '../provisioning/create-tenant.dto';

/**
 * Profil modifiable par l'administrateur du tenant : nom, raison sociale, contact, adresse, pays.
 * `.strict()` rejette tout autre champ (identifiant court, statut, langue, fuseau, logo). Les champs
 * absents ne changent pas ; `null` efface un champ facultatif.
 */
export const updateTenantProfileSchema = z
  .object({
    name: z.string().trim().min(2, FIELD_MESSAGES.tenantName).max(200, FIELD_MESSAGES.tenantName).optional(),
    legalName: tenantIdentityFields.legalName.optional(),
    contactEmail: tenantIdentityFields.contactEmail.optional(),
    contactPhone: tenantIdentityFields.contactPhone.optional(),
    address: tenantIdentityFields.address.optional(),
    country: tenantIdentityFields.country.optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Au moins un champ à modifier est attendu',
  });

export type UpdateTenantProfileDto = z.infer<typeof updateTenantProfileSchema>;
