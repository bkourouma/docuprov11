import { z } from 'zod';
import {
  FIELD_MESSAGES,
  isValidTimeZone,
  tenantIdentityFields,
  TENANT_LOCALES,
} from './provisioning/create-tenant.dto';

export const TENANT_STATUSES = ['active', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

/** Liste des tenants : filtre par statut, recherche sur le nom, pagination bornée. */
export const listTenantsQuerySchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    status: z.enum(TENANT_STATUSES).optional(),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
  })
  .strict();

export type ListTenantsQuery = z.infer<typeof listTenantsQuerySchema>;

/**
 * Modification de l'identité d'un tenant. Le slug et le statut n'y figurent pas : `.strict()` rejette
 * toute tentative. Les champs absents ne changent pas ; `null` efface un champ facultatif.
 * (`.optional()` est posé APRÈS les transformations de `tenantIdentityFields` : un champ absent reste
 * absent au lieu de devenir `null`.)
 */
export const updateTenantSchema = z
  .object({
    name: z.string().trim().min(2, FIELD_MESSAGES.tenantName).max(200, FIELD_MESSAGES.tenantName).optional(),
    legalName: tenantIdentityFields.legalName.optional(),
    contactEmail: tenantIdentityFields.contactEmail.optional(),
    contactPhone: tenantIdentityFields.contactPhone.optional(),
    address: tenantIdentityFields.address.optional(),
    country: tenantIdentityFields.country.optional(),
    locale: z.enum(TENANT_LOCALES).optional(),
    timeZone: z
      .string()
      .trim()
      .min(1, 'Fuseau horaire inconnu')
      .max(64, 'Fuseau horaire inconnu')
      .refine(isValidTimeZone, { message: 'Fuseau horaire inconnu' })
      .optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'Au moins un champ à modifier est attendu',
  });

export type UpdateTenantDto = z.infer<typeof updateTenantSchema>;

/** Suspension ou réactivation : le motif est obligatoire et conservé au journal. */
export const tenantTransitionSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(3, 'Le motif doit faire entre 3 et 1000 caractères')
      .max(1000, 'Le motif doit faire entre 3 et 1000 caractères'),
  })
  .strict();

export type TenantTransitionDto = z.infer<typeof tenantTransitionSchema>;
