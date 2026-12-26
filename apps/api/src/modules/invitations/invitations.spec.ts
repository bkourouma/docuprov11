import { runAsTenant } from '@archivage/db';
import { ConflictException, ForbiddenException, GoneException, UnauthorizedException } from '@nestjs/common';
import { generateSecureToken, hashSecureToken } from '../account/secure-token';
import type { AuthUser } from '../auth/auth.types';
import { InvitationAcceptanceService } from './invitation-acceptance.service';
import {
  ACCEPT_INVITATION_PATH,
  buildInvitationEmail,
  formatExpiry,
  invitationLink,
} from './invitation-email';
import {
  displayStatus,
  INVITATION_VALIDITY_DAYS,
  invitationExpiry,
  isAcceptable,
  normalizeInvitationEmail,
  provenAddressMatches,
} from './invitation-rules';
import { acceptInvitationSchema, createInvitationSchema } from './invitations.dto';
import { TenantAdminInvitationAdapter } from './tenant-admin-invitation.adapter';
import { InvitationsService } from './invitations.service';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-18T10:00:00Z');

describe('règles des invitations', () => {
  it('adresse normalisée en minuscules, espaces retirés', () => {
    expect(normalizeInvitationEmail('  Awa.Traore@Exemple.TEST ')).toBe('awa.traore@exemple.test');
  });

  it('échéance à 7 jours', () => {
    expect(INVITATION_VALIDITY_DAYS).toBe(7);
    expect(invitationExpiry(NOW).getTime() - NOW.getTime()).toBe(7 * DAY);
  });

  it('statut présenté : pending échue devient expired, les autres restent tels quels', () => {
    const future = new Date(NOW.getTime() + DAY);
    const past = new Date(NOW.getTime() - DAY);
    expect(displayStatus({ status: 'pending', expiresAt: future }, NOW)).toBe('pending');
    expect(displayStatus({ status: 'pending', expiresAt: past }, NOW)).toBe('expired');
    // L'échéance est exclusive : à l'instant exact, l'invitation est échue.
    expect(displayStatus({ status: 'pending', expiresAt: NOW }, NOW)).toBe('expired');
    for (const status of ['accepted', 'revoked', 'expired']) {
      expect(displayStatus({ status, expiresAt: future }, NOW)).toBe(status);
    }
  });

  it('seule une invitation en attente et non échue est acceptable', () => {
    const future = new Date(NOW.getTime() + DAY);
    const past = new Date(NOW.getTime() - DAY);
    expect(isAcceptable({ status: 'pending', expiresAt: future }, NOW)).toBe(true);
    expect(isAcceptable({ status: 'pending', expiresAt: past }, NOW)).toBe(false);
    for (const status of ['accepted', 'revoked', 'expired']) {
      expect(isAcceptable({ status, expiresAt: future }, NOW)).toBe(false);
    }
  });

  it('seule l’adresse PROUVÉE identique (sans égard à la casse) correspond', () => {
    expect(provenAddressMatches('Awa@Exemple.test', 'awa@exemple.test')).toBe(true);
    expect(provenAddressMatches('autre@exemple.test', 'awa@exemple.test')).toBe(false);
    expect(provenAddressMatches(null, 'awa@exemple.test')).toBe(false);
    expect(provenAddressMatches(undefined, 'awa@exemple.test')).toBe(false);
  });
});

describe('jetons', () => {
  it('chaque jeton est neuf, à usage de lien ; seule l’empreinte SHA-256 sert de clé', () => {
    const a = generateSecureToken();
    const b = generateSecureToken();
    expect(a.token).not.toBe(b.token);
    expect(a.tokenHash).toBe(hashSecureToken(a.token));
    expect(a.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.tokenHash).not.toContain(a.token);
  });
});

describe('schémas', () => {
  it('l’adresse invitée est normalisée en minuscules et doit être valide', () => {
    expect(createInvitationSchema.parse({ email: ' Awa@Exemple.TEST ' }).email).toBe('awa@exemple.test');
    expect(createInvitationSchema.safeParse({ email: 'pas-une-adresse' }).success).toBe(false);
    expect(createInvitationSchema.safeParse({ email: 'a@b.test', roleId: 0 }).success).toBe(false);
  });

  it('l’acceptation exige nom, prénom et un mot de passe de longueur minimale', () => {
    const ok = { token: 't', firstName: 'Awa', lastName: 'Traoré', password: 'secret-long' };
    expect(acceptInvitationSchema.safeParse(ok).success).toBe(true);
    expect(acceptInvitationSchema.safeParse({ ...ok, password: '123' }).success).toBe(false);
    expect(acceptInvitationSchema.safeParse({ ...ok, firstName: '  ' }).success).toBe(false);
  });
});

describe('e-mail d’invitation', () => {
  const base = {
    to: 'awa@exemple.test',
    token: generateSecureToken().token,
    expiresAt: new Date('2026-12-25T10:00:00Z'),
    tenantName: 'Mairie de Bouaké',
    timeZone: 'Africa/Abidjan',
  };

  it('le lien est relatif et porte le jeton ; le nom du tenant est dans le titre et le corps', () => {
    const mail = buildInvitationEmail({ ...base, locale: 'fr' });
    expect(mail.link).toBe(`${ACCEPT_INVITATION_PATH}?token=${base.token}`);
    expect(invitationLink(base.token)).toBe(mail.link);
    expect(mail.title).toContain('Mairie de Bouaké');
    expect(mail.body).toContain('Mairie de Bouaké');
    expect(mail.to).toBe(base.to);
    // Aucun lien absolu : le mailer préfixe APP_BASE_URL.
    expect(mail.actionUrl).toBeUndefined();
  });

  it('le texte suit la langue par défaut du tenant', () => {
    expect(buildInvitationEmail({ ...base, locale: 'en' }).title).toBe('Invitation to join Mairie de Bouaké');
    expect(buildInvitationEmail({ ...base, locale: 'es' }).actionLabel).toBe('Aceptar la invitación');
    const ar = buildInvitationEmail({ ...base, locale: 'ar' });
    expect(ar.locale).toBe('ar');
    expect(ar.title).toContain('Mairie de Bouaké');
  });

  it('l’échéance est exprimée au fuseau du tenant ; un fuseau inconnu retombe sur UTC', () => {
    const zoned = formatExpiry(base.expiresAt, 'en', 'Asia/Tokyo');
    const utc = formatExpiry(base.expiresAt, 'en', 'UTC');
    expect(zoned).not.toBe(utc);
    expect(formatExpiry(base.expiresAt, 'en', 'Pas/Un_Fuseau')).toBe(utc);
  });

  it('le texte est le même pour toute adresse : il ne dépend que du tenant', () => {
    const a = buildInvitationEmail({ ...base, locale: 'fr', to: 'a@exemple.test', token: 'x'.repeat(43) });
    const b = buildInvitationEmail({ ...base, locale: 'fr', to: 'b@exemple.test', token: 'y'.repeat(43) });
    const strip = ({ to: _to, link: _link, ...rest }: typeof a) => rest;
    expect(strip(a)).toEqual(strip(b));
  });
});

describe('services (sans base)', () => {
  const user = (over: Partial<AuthUser> = {}): AuthUser => ({
    userId: 1,
    username: 'admin',
    isAdmin: true,
    userGroupId: null,
    accountId: 10,
    tenantId: 1,
    tokenType: 'tenant',
    ...over,
  });

  /** Client dont tout accès est un échec : prouve qu'une validation précoce n'ouvre aucune requête. */
  const untouchable = new Proxy(
    {},
    {
      get(_t, prop) {
        throw new Error(`accès base inattendu : ${String(prop)}`);
      },
    },
  ) as never;

  it('inviter un administrateur sans l’être : refus avant toute requête', async () => {
    const service = new InvitationsService(untouchable, untouchable, untouchable);
    const error = await runAsTenant(1, () =>
      service.invite(user({ isAdmin: false }), { email: 'a@exemple.test', isAdmin: true }),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
  });

  it('compte direct : un identifiant déjà pris avec une autre casse est refusé', async () => {
    const account = { findFirst: jest.fn().mockResolvedValue({ accountId: 2 }), create: jest.fn() };
    const adapter = new TenantAdminInvitationAdapter({ account } as never, untouchable);
    const error = await adapter
      .createDirectAdmin({ tenantId: 1, login: 'Admin', firstName: 'A', lastName: 'B', roleId: 1, groupId: 1, createdByAccountId: 9 })
      .catch((e: unknown) => e);
    expect((error as ConflictException).getResponse()).toMatchObject({ code: 'ADMIN_LOGIN_TAKEN' });
    expect(account.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { login: { equals: 'Admin', mode: 'insensitive' } } }),
    );
    expect(account.create).not.toHaveBeenCalled();
  });

  it('un jeton mal formé donne 410 sans interroger la base', async () => {
    const acceptance = new InvitationAcceptanceService(untouchable, untouchable, untouchable);
    for (const token of ['', 'abc', 'x'.repeat(44), '!'.repeat(43)]) {
      await expect(acceptance.inspect({ token })).rejects.toBeInstanceOf(GoneException);
      await expect(
        acceptance.acceptNewAccount({ token, firstName: 'A', lastName: 'B', password: 'secret-long' }),
      ).rejects.toBeInstanceOf(GoneException);
      await expect(acceptance.acceptAuthenticated(user(), { token })).rejects.toBeInstanceOf(GoneException);
    }
  });

  it('l’acceptation authentifiée refuse un jeton de plateforme et une identité sans compte', async () => {
    const acceptance = new InvitationAcceptanceService(untouchable, untouchable, untouchable);
    const token = generateSecureToken().token;
    await expect(
      acceptance.acceptAuthenticated(user({ tokenType: 'platform' }), { token }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      acceptance.acceptAuthenticated(user({ accountId: undefined }), { token }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
