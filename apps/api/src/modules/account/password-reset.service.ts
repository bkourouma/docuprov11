import { runAsPlatform, syncIdentityToMemberships } from '@archivage/db';
import { BadRequestException, GoneException, Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { type Locale, tFor } from '../../i18n';
import { invalidateAuthCache } from '../auth/auth-cache';
import { asAuthClient } from '../auth/auth-db';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACCOUNT_TOKEN_TTL_MS,
  BCRYPT_ROUNDS,
  PASSWORD_RESET_LINK_PATH,
  PASSWORD_RESET_PURPOSE,
  tokenLink,
} from './account-tokens';
import { generateSecureToken, hashSecureToken, isWellFormedToken } from './secure-token';

export interface SendPasswordResetLinkInput {
  /** Compte à adresse PROUVÉE visé (jamais une adresse de contact non prouvée, FR-054). */
  accountId: number;
  /** Nom de l'organisation qui a déclenché la réinitialisation (cité dans le message, FR-028). */
  tenantName: string;
  /** Langue du message (langue par défaut du tenant, sinon celle du compte). */
  locale: Locale;
}

/**
 * Lien de réinitialisation du mot de passe (FR-036, FR-053).
 *
 * Le jeton n'existe que dans l'e-mail : en base, son empreinte seule.
 */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  /**
   * Émet un jeton de réinitialisation (empreinte seule en base, usage unique, durée limitée), invalide
   * les précédents jetons de même nature du compte et envoie le lien PAR E-MAIL à l'adresse prouvée.
   * N'altère ni le mot de passe ni les sessions. `sent` vaut `false` si le canal e-mail est inactif
   * ou en échec (l'appelant le signale à l'administrateur, qui peut passer par un mot de passe
   * provisoire pour un compte à identifiant libre). Refuse (`BadRequestException`) un compte sans
   * adresse prouvée.
   */
  async sendLink(input: SendPasswordResetLinkInput): Promise<{ sent: boolean }> {
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({
        where: { accountId: input.accountId },
        select: { accountId: true, email: true, firstName: true, lastName: true },
      }),
    );
    if (!account?.email) {
      throw new BadRequestException(
        tFor(input.locale, 'Ce compte n’a pas d’adresse e-mail confirmée : aucun lien ne peut être envoyé.'),
      );
    }

    const { token, tokenHash } = generateSecureToken();
    const now = new Date();
    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.accountToken.updateMany({
          where: { accountId: account.accountId, purpose: PASSWORD_RESET_PURPOSE, usedAt: null },
          data: { usedAt: now },
        });
        await tx.accountToken.create({
          data: {
            accountId: account.accountId,
            purpose: PASSWORD_RESET_PURPOSE,
            targetEmail: account.email,
            tokenHash,
            expiresAt: new Date(now.getTime() + ACCOUNT_TOKEN_TTL_MS),
          },
        });
      }),
    );

    const title = tFor(input.locale, 'Réinitialisation de votre mot de passe');
    const sent = await this.email.send({
      to: account.email,
      subject: title,
      title,
      body: tFor(
        input.locale,
        'L’organisation {organisation} a demandé la réinitialisation de votre mot de passe. Ouvrez le lien ci-dessous pour en choisir un nouveau. Il est valable 24 heures.',
        { organisation: input.tenantName },
      ),
      recipientName: `${account.firstName} ${account.lastName}`,
      link: tokenLink(PASSWORD_RESET_LINK_PATH, token),
      actionLabel: tFor(input.locale, 'Choisir un nouveau mot de passe'),
      footerNote: tFor(
        input.locale,
        'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.',
      ),
      locale: input.locale,
    });
    return { sent };
  }

  /** Le lien est-il encore utilisable ? Réponse uniforme : mal formé, inconnu, expiré, utilisé ou compte désactivé = `false`. */
  async inspect(token: string): Promise<{ valid: boolean }> {
    if (!isWellFormedToken(token)) return { valid: false };
    return { valid: await this.isUsable(hashSecureToken(token)) };
  }

  private async isUsable(tokenHash: string): Promise<boolean> {
    const row = await runAsPlatform(() =>
      this.prisma.accountToken.findFirst({
        where: {
          tokenHash,
          purpose: PASSWORD_RESET_PURPOSE,
          usedAt: null,
          expiresAt: { gt: new Date() },
          account: { isDisabled: false },
        },
        select: { accountTokenId: true },
      }),
    );
    return row !== null;
  }

  /**
   * Consomme le jeton (atomique, usage unique) et pose le nouveau mot de passe choisi par la
   * personne : compte, copies sur ses appartenances et fermeture des sessions du compte, dans une
   * seule transaction. Toute cause d'échec donne la même réponse 410.
   */
  async confirm(token: string, newPassword: string): Promise<{ reset: true }> {
    if (!isWellFormedToken(token)) throw this.gone();
    const tokenHash = hashSecureToken(token);
    // Contrôle peu coûteux AVANT le hachage : un lien invalide ne fait pas calculer de bcrypt. La
    // consommation atomique ci-dessous reste la vérification qui fait foi.
    if (!(await this.isUsable(tokenHash))) throw this.gone();
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        const now = new Date();
        const consumed = await tx.accountToken.updateMany({
          where: { tokenHash, purpose: PASSWORD_RESET_PURPOSE, usedAt: null, expiresAt: { gt: now } },
          data: { usedAt: now },
        });
        if (consumed.count !== 1) throw this.gone();
        const row = await tx.accountToken.findUnique({
          where: { tokenHash },
          select: { accountId: true, account: { select: { isDisabled: true } } },
        });
        if (!row || row.account.isDisabled) throw this.gone();

        await tx.account.update({
          where: { accountId: row.accountId },
          data: { passwordHash, mustChangePwd: false, sessionEpoch: { increment: 1 } },
          select: { accountId: true },
        });
        await syncIdentityToMemberships(asAuthClient(tx), row.accountId, {
          passwordHash,
          mustChangePwd: false,
        });
      }),
    );
    invalidateAuthCache();
    return { reset: true };
  }

  private gone(): GoneException {
    return new GoneException('Lien invalide ou expiré.');
  }
}
