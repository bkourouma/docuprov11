/**
 * Profil de l'organisation : valeurs du formulaire, validation (miroir des bornes du serveur) et
 * charge utile limitée aux champs réellement modifiés. Logique pure : testée dans
 * `organisation.test.ts`.
 */

import type { TFunction } from '../../i18n/types';
import { createTranslator } from '../../i18n/translate';
import type { TenantProfile, TenantProfilePayload } from '../../lib/tenant-admin-api';

const frT: TFunction = createTranslator('fr').t;

export type ProfileField = 'name' | 'legalName' | 'contactEmail' | 'contactPhone' | 'address' | 'country';

export type ProfileFormValues = Record<ProfileField, string>;

export type ProfileErrors = Partial<Record<ProfileField, string>>;

/** Ordre des champs à l'écran (premier champ invalide : focus). */
export const PROFILE_FIELDS: readonly ProfileField[] = [
  'name',
  'legalName',
  'contactEmail',
  'contactPhone',
  'address',
  'country',
];

export const NAME_MIN = 2;
export const NAME_MAX = 200;
export const LEGAL_NAME_MAX = 300;
export const EMAIL_MAX = 200;
export const PHONE_MAX = 60;
export const ADDRESS_MAX = 500;

const EMAIL_FORM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY_FORM = /^[A-Za-z]{2}$/;

export function profileFormFrom(profile: TenantProfile): ProfileFormValues {
  return {
    name: profile.name,
    legalName: profile.legalName ?? '',
    contactEmail: profile.contactEmail ?? '',
    contactPhone: profile.contactPhone ?? '',
    address: profile.address ?? '',
    country: profile.country ?? '',
  };
}

/** Erreurs de saisie par champ ; objet vide = formulaire valide. */
export function validateProfileForm(values: ProfileFormValues, t: TFunction = frT): ProfileErrors {
  const errors: ProfileErrors = {};
  const name = values.name.trim();
  if (name.length < NAME_MIN) errors.name = t('Saisissez le nom de l’organisation (2 caractères au moins).');
  else if (name.length > NAME_MAX) errors.name = t('Ce champ est trop long.');

  if (values.legalName.trim().length > LEGAL_NAME_MAX) errors.legalName = t('Ce champ est trop long.');

  const email = values.contactEmail.trim();
  if (email !== '') {
    if (email.length > EMAIL_MAX) errors.contactEmail = t('Ce champ est trop long.');
    else if (!EMAIL_FORM.test(email)) errors.contactEmail = t('Cette adresse e-mail n’est pas valide.');
  }

  if (values.contactPhone.trim().length > PHONE_MAX) errors.contactPhone = t('Ce champ est trop long.');
  if (values.address.trim().length > ADDRESS_MAX) errors.address = t('Ce champ est trop long.');

  const country = values.country.trim();
  if (country !== '' && !COUNTRY_FORM.test(country)) {
    errors.country = t('Saisissez le code du pays sur deux lettres (par exemple GN).');
  }
  return errors;
}

export function firstInvalidProfileField(errors: ProfileErrors): ProfileField | undefined {
  return PROFILE_FIELDS.find((f) => errors[f] !== undefined);
}

/** Vide -> `null` (efface le champ facultatif). */
const textOrNull = (v: string): string | null => {
  const s = v.trim();
  return s === '' ? null : s;
};

/**
 * Charge utile du PATCH : uniquement les champs dont la valeur normalisée diffère de l'état connu.
 * Jamais le slug, l'état, la langue, le fuseau ni le logo. Objet vide = rien à enregistrer.
 */
export function buildProfilePayload(current: TenantProfile, values: ProfileFormValues): TenantProfilePayload {
  const payload: TenantProfilePayload = {};
  const name = values.name.trim();
  if (name !== current.name) payload.name = name;

  const optional = {
    legalName: textOrNull(values.legalName),
    contactEmail: textOrNull(values.contactEmail)?.toLowerCase() ?? null,
    contactPhone: textOrNull(values.contactPhone),
    address: textOrNull(values.address),
    country: textOrNull(values.country)?.toUpperCase() ?? null,
  } as const;
  for (const key of Object.keys(optional) as (keyof typeof optional)[]) {
    if (optional[key] !== (current[key] ?? null)) payload[key] = optional[key];
  }
  return payload;
}

export function hasProfileChanges(payload: TenantProfilePayload): boolean {
  return Object.keys(payload).length > 0;
}
