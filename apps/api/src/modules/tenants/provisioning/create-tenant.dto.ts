import { z } from 'zod';

export const TENANT_LOCALES = ['fr', 'en', 'es', 'ar'] as const;

/** Forme d'une adresse e-mail : un identifiant libre n'en a jamais la forme (FR-023). */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

/** Messages des champs, en français (clés de l'i18n) : jamais le texte anglais par défaut de zod. */
export const FIELD_MESSAGES = {
  email: 'Adresse e-mail invalide : vérifiez sa forme (exemple : nom@domaine.fr), sans caractère accentué avant le @',
  emailLength: "L'adresse e-mail ne peut pas dépasser 200 caractères",
  tenantName: 'Le nom de l’organisation doit faire entre 2 et 200 caractères',
  adminName: 'Le nom de l’administrateur doit faire entre 1 et 101 caractères',
  login: "L'identifiant doit faire entre 3 et 100 caractères",
  firstName: 'Le prénom doit faire entre 1 et 50 caractères',
  lastName: 'Le nom doit faire entre 1 et 50 caractères',
} as const;

const trimmed = (max: number, message: string, min = 1) => z.string().trim().min(min, message).max(max, message);
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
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
  legalName: optionalText(300, 'La raison sociale ne peut pas dépasser 300 caractères'),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, FIELD_MESSAGES.emailLength)
    .email(FIELD_MESSAGES.email)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null)),
  contactPhone: optionalText(60, 'Le téléphone ne peut pas dépasser 60 caractères'),
  address: optionalText(500, 'L’adresse ne peut pas dépasser 500 caractères'),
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
      name: trimmed(101, FIELD_MESSAGES.adminName),
      email: z.string().trim().toLowerCase().max(200, FIELD_MESSAGES.emailLength).email(FIELD_MESSAGES.email),
    })
    .strict(),
  z
    .object({
      mode: z.literal('direct'),
      login: trimmed(100, FIELD_MESSAGES.login, 3).refine((v) => !ADDRESS_FORM.test(v) && !/\s/.test(v), {
        message: "L'identifiant ne doit ni contenir d'espace ni avoir la forme d'une adresse e-mail",
      }),
      firstName: trimmed(50, FIELD_MESSAGES.firstName),
      lastName: trimmed(50, FIELD_MESSAGES.lastName),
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
    // Espaces en trop réunis, comme à la modification : « A  B » et « A B » sont le même nom.
    name: trimmed(200, FIELD_MESSAGES.tenantName, 2).transform((v) => v.replace(/\s+/g, ' ')),
    slug: slugSchema,
    ...tenantIdentityFields,
    locale: z.enum(TENANT_LOCALES).default('fr'),
    timeZone: trimmed(64, 'Fuseau horaire inconnu').refine(isValidTimeZone, { message: 'Fuseau horaire inconnu' }).default('UTC'),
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
