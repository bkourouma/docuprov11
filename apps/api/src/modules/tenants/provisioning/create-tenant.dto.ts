import { z } from 'zod';

export const TENANT_LOCALES = ['fr', 'en', 'es', 'ar'] as const;

/** Forme d'une adresse e-mail : un identifiant libre n'en a jamais la forme (FR-023). */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

const trimmed = (max: number, min = 1) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null));

/** Fuseau IANA reconnu par le moteur d'internationalisation de Node. */
export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/, 'Identifiant court invalide (minuscules, chiffres et tirets)');

export const tenantIdentityFields = {
  legalName: optionalText(300),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .email()
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null)),
  contactPhone: optionalText(60),
  address: optionalText(500),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Code pays à deux lettres attendu')
    .nullish()
    .transform((v) => v ?? null),
};

/** Premier administrateur : invitation par e-mail (cas normal) ou compte direct à identifiant libre. */
const firstAdminSchema = z.discriminatedUnion('mode', [
  z
    .object({
      mode: z.literal('invitation'),
      name: trimmed(101),
      email: z.string().trim().toLowerCase().max(200).email(),
    })
    .strict(),
  z
    .object({
      mode: z.literal('direct'),
      login: trimmed(100, 3).refine((v) => !ADDRESS_FORM.test(v) && !/\s/.test(v), {
        message: "L'identifiant ne doit ni contenir d'espace ni avoir la forme d'une adresse e-mail",
      }),
      firstName: trimmed(50),
      lastName: trimmed(50),
    })
    .strict(),
]);

/**
 * Ouverture d'un tenant (FR-002) : fiche, identité de départ et premier administrateur.
 * `creationKey` rend une ouverture répétée à l'identique inoffensive (FR-003) ; absente, le serveur
 * en dérive une du contenu de la demande.
 */
export const createTenantSchema = z
  .object({
    name: trimmed(200, 2),
    slug: slugSchema,
    ...tenantIdentityFields,
    locale: z.enum(TENANT_LOCALES).default('fr'),
    timeZone: trimmed(64).refine(isValidTimeZone, { message: 'Fuseau horaire inconnu' }).default('UTC'),
    creationKey: z.string().trim().min(8).max(100).optional(),
    firstAdmin: firstAdminSchema,
  })
  .strict();

export type CreateTenantDto = z.infer<typeof createTenantSchema>;
export type FirstAdminDto = CreateTenantDto['firstAdmin'];

export type FirstAdminOutcome =
  | { mode: 'invitation'; invitationId: number; expiresAt: Date; deliveryStatus: 'sent' | 'not_sent' }
  | { mode: 'direct'; userId: number; login: string; provisionalPassword: string };

export interface CreateTenantResult {
  tenantId: number;
  slug: string;
  name: string;
  status: 'active';
  /** `true` si la demande répétait une ouverture déjà faite : aucun tenant n'a été créé en plus. */
  replayed: boolean;
  /** Absent d'une réponse rejouée (le mot de passe provisoire ne se montre qu'une fois). */
  firstAdmin?: FirstAdminOutcome;
}
