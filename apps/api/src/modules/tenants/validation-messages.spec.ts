import { runWithLocale } from '../../i18n';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { acceptInvitationSchema } from '../invitations/invitations.dto';
import { createOperatorSchema } from '../platform/operators.dto';
import { inviteTenantAdminSchema } from './admin-invitation/tenant-admins.dto';
import { updateTenantProfileSchema } from './profile/tenant-profile.dto';
import { createTenantSchema } from './provisioning/create-tenant.dto';
import { tenantTransitionSchema, updateTenantSchema } from './tenants.dto';

const OPENING = {
  name: 'Acme',
  slug: 'acme',
  firstAdmin: { mode: 'invitation', name: 'Jean', email: 'jean@acme.org' },
};

function messagesOf(schema: ConstructorParameters<typeof ZodValidationPipe>[0], value: unknown, locale: 'fr' | 'en' | 'es' | 'ar' = 'fr') {
  try {
    runWithLocale(locale, () => new ZodValidationPipe(schema).transform(value));
  } catch (error) {
    return (error as { getResponse(): { message: string[] } }).getResponse().message;
  }
  return [];
}

/** Messages par défaut de zod (anglais), jamais attendus à l'écran. */
const ZOD_DEFAULT = /Invalid email|String must contain|Invalid input/;

describe('messages de validation des formulaires multi-organisations', () => {
  const long = 'x'.repeat(2000);
  it.each([
    ['ouverture', createTenantSchema, { ...OPENING, name: 'a', legalName: long, contactEmail: 'a@b.c', contactPhone: long, address: long }],
    ['premier administrateur', createTenantSchema, { ...OPENING, firstAdmin: { mode: 'invitation', name: '', email: 'é@acme.org' } }],
    ['compte direct', createTenantSchema, { ...OPENING, firstAdmin: { mode: 'direct', login: 'a', firstName: '', lastName: long } }],
    ['identité', updateTenantSchema, { name: long, contactEmail: 'é@acme.org', timeZone: '' }],
    ['profil', updateTenantProfileSchema, { name: 'a', contactEmail: 'a@b.c', contactPhone: long }],
    ['invitation', inviteTenantAdminSchema, { email: 'a@b.c', name: long, supportConsentRef: 'court' }],
    ['motif', tenantTransitionSchema, { reason: 'a' }],
    ['exploitant', createOperatorSchema, { login: 'a', firstName: '', lastName: long, password: 'court' }],
    ['acceptation', acceptInvitationSchema, { token: 't', firstName: '', lastName: long, password: 'a' }],
  ])('%s : messages français explicites, traduits dans les trois autres langues', (_label, schema, value) => {
    const french = messagesOf(schema, value);
    expect(french.length).toBeGreaterThan(0);
    expect(french.join('\n')).not.toMatch(ZOD_DEFAULT);
    for (const locale of ['en', 'es', 'ar'] as const) {
      const translated = messagesOf(schema, value, locale);
      expect(translated).toHaveLength(french.length);
      translated.forEach((message, index) => expect(message).not.toBe(french[index]));
    }
  });

  it('adresse refusée : le message dit quoi corriger', () => {
    expect(messagesOf(inviteTenantAdminSchema, { email: 'a@b.c' })[0]).toContain('sans caractère accentué avant le @');
  });

  it('ouverture : les espaces en trop du nom sont réunis, comme à la modification', () => {
    expect(createTenantSchema.parse({ ...OPENING, name: '  Acme   SA ' }).name).toBe('Acme SA');
  });
});
