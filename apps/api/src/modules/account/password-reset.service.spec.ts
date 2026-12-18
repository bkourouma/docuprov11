import { BadRequestException, GoneException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { generateSecureToken } from './secure-token';
import { passwordResetConfirmSchema } from './account.dto';
import type { EmailService } from '../notifications/email.service';
import type { PrismaService } from '../prisma/prisma.service';
import { hashSecureToken } from './secure-token';
import { PasswordResetService } from './password-reset.service';

function build(account: Record<string, unknown> | null, sendResult = true) {
  const tx = {
    accountToken: { updateMany: jest.fn().mockResolvedValue({ count: 1 }), create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    account: { findUnique: jest.fn().mockResolvedValue(account) },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const email = { send: jest.fn().mockResolvedValue(sendResult) };
  const service = new PasswordResetService(prisma as unknown as PrismaService, email as unknown as EmailService);
  return { service, prisma, tx, email };
}

describe('PasswordResetService.sendLink', () => {
  const account = { accountId: 7, email: 'awa@exemple.test', firstName: 'Awa', lastName: 'Diallo' };

  it('refuse un compte sans adresse prouvée, sans jeton ni e-mail', async () => {
    const { service, tx, email } = build({ ...account, email: null });
    await expect(service.sendLink({ accountId: 7, tenantName: 'Org', locale: 'fr' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(tx.accountToken.create).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
  });

  it('invalide les anciens jetons, ne stocke que l’empreinte et cite l’organisation', async () => {
    const { service, tx, email } = build(account);
    await expect(service.sendLink({ accountId: 7, tenantName: 'Mon Org', locale: 'en' })).resolves.toEqual({
      sent: true,
    });
    expect(tx.accountToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { accountId: 7, purpose: 'password_reset', usedAt: null } }),
    );
    const mail = email.send.mock.calls[0][0] as { to: string; link: string; body: string; locale: string };
    const token = new URL(mail.link, 'http://x.test').searchParams.get('token')!;
    expect(mail.link.startsWith('/reset-password?token=')).toBe(true);
    expect(mail.to).toBe('awa@exemple.test');
    expect(mail.body).toContain('Mon Org');
    expect(mail.locale).toBe('en');
    const data = (tx.accountToken.create.mock.calls[0][0] as { data: Record<string, unknown> }).data;
    expect(data).toMatchObject({ purpose: 'password_reset', targetEmail: 'awa@exemple.test', tokenHash: hashSecureToken(token) });
    expect(JSON.stringify(data)).not.toContain(token);
    const ttl = (data.expiresAt as Date).getTime() - Date.now();
    expect(ttl).toBeGreaterThan(23.9 * 3600_000);
    expect(ttl).toBeLessThanOrEqual(24 * 3600_000);
  });

  it('rend sent=false quand l’envoi échoue (le jeton reste émis)', async () => {
    const { service } = build(account, false);
    await expect(service.sendLink({ accountId: 7, tenantName: 'Org', locale: 'fr' })).resolves.toEqual({
      sent: false,
    });
  });
});

describe('PasswordResetService.confirm', () => {
  it('un lien inutilisable est refusé AVANT tout calcul de hachage', async () => {
    const hash = jest.spyOn(bcrypt, 'hash');
    const prisma = {
      accountToken: { findFirst: jest.fn().mockResolvedValue(null), updateMany: jest.fn() },
      $transaction: jest.fn(),
    };
    const service = new PasswordResetService(prisma as unknown as PrismaService, {} as unknown as EmailService);
    await expect(service.confirm(generateSecureToken().token, 'un-mot-de-passe-1')).rejects.toBeInstanceOf(GoneException);
    expect(hash).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    hash.mockRestore();
  });
});

describe('passwordResetConfirmSchema', () => {
  const token = 'a'.repeat(43);
  it('borne le mot de passe à 128 caractères', () => {
    expect(passwordResetConfirmSchema.safeParse({ token, newPassword: 'x'.repeat(128) }).success).toBe(true);
    expect(passwordResetConfirmSchema.safeParse({ token, newPassword: 'x'.repeat(129) }).success).toBe(false);
  });
});
