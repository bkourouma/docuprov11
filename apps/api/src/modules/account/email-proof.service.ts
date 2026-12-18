import { Prisma, readMembershipsForAuth, runAsPlatform, runAsTenant } from '@archivage/db';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { normalizeLocale, t, tFor } from '../../i18n';
import { invalidateAuthCache } from '../auth/auth-cache';
import { asAuthClient } from '../auth/auth-db';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ACCOUNT_TOKEN_TTL_MS,
  EMAIL_PROOF_LINK_PATH,
  EMAIL_PROOF_PURPOSE,
  tokenLink,
} from './account-tokens';
import { FailureLimiter } from './failure-limiter';
import { generateSecureToken, hashSecureToken, isWellFormedToken } from './secure-token';

/** Mots de passe actuels erronés tolérés par compte et par fenêtre, avant un refus 429. */
export const EMAIL_PROOF_MAX_FAILURES = 5;
export const EMAIL_PROOF_FAILURE_WINDOW_MS = 15 * 60 * 1000;

/**
 * Conversion d'un identifiant libre en adresse prouvée (FR-055) : demande, puis confirmation par
 * le lien reçu à l'adresse. La demande répond toujours de la même manière, que l'adresse soit
 * libre ou déjà prise (FR-056).
 */
@Injectable()
export class EmailProofService {
  private readonly logger = new Logger(EmailProofService.name);
  private readonly failures = new FailureLimiter(EMAIL_PROOF_MAX_FAILURES, EMAIL_PROOF_FAILURE_WINDOW_MS);
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  /** Attend la fin des envois lancés en arrière-plan (tests, arrêt propre). */
  async whenIdle(): Promise<void> {
    await Promise.all([...this.pending]);
  }

  /**
   * Demande de conversion. L'identité du demandeur vient de son jeton (`accountId`), jamais du
   * corps. La création du jeton et l'envoi se font à part de la réponse, pour que la durée de la
   * réponse ne dise pas si l'adresse était libre.
   */
  async request(
    accountId: number,
    input: { email: string; currentPassword: string },
  ): Promise<{ requested: true }> {
    const key = String(accountId);
    if (this.failures.isBlocked(key)) {
      throw new HttpException(t('Trop d’essais. Réessayez plus tard.'), HttpStatus.TOO_MANY_REQUESTS);
    }

    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({
        where: { accountId },
        select: { accountId: true, email: true, passwordHash: true, locale: true, firstName: true, lastName: true },
      }),
    );
    const passwordOk = account?.passwordHash
      ? await bcrypt.compare(input.currentPassword, account.passwordHash)
      : false;
    if (!account || !passwordOk) {
      this.failures.recordFailure(key);
      throw new BadRequestException(t('Mot de passe actuel incorrect'));
    }
    this.failures.reset(key);
    if (account.email !== null) {
      throw new BadRequestException(t('Ce compte a déjà une adresse e-mail confirmée.'));
    }

    const target = input.email.trim().toLowerCase();
    const taken = await runAsPlatform(() =>
      this.prisma.account.findFirst({
        where: {
          accountId: { not: accountId },
          OR: [{ email: target }, { login: { equals: target, mode: 'insensitive' } }],
        },
        select: { accountId: true },
      }),
    );
    if (!taken) {
      const task = this.issueAndSend(account, target)
        .catch((e: unknown) => {
          this.logger.warn(`Envoi du lien de preuve d'adresse en échec : ${e instanceof Error ? e.name : 'erreur'}`);
        })
        .finally(() => this.pending.delete(task));
      this.pending.add(task);
    }
    return { requested: true };
  }

  private async issueAndSend(
    account: { accountId: number; locale: string; firstName: string; lastName: string },
    target: string,
  ): Promise<void> {
    const { token, tokenHash } = generateSecureToken();
    const now = new Date();
    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.accountToken.updateMany({
          where: { accountId: account.accountId, purpose: EMAIL_PROOF_PURPOSE, usedAt: null },
          data: { usedAt: now },
        });
        await tx.accountToken.create({
          data: {
            accountId: account.accountId,
            purpose: EMAIL_PROOF_PURPOSE,
            targetEmail: target,
            tokenHash,
            expiresAt: new Date(now.getTime() + ACCOUNT_TOKEN_TTL_MS),
          },
        });
      }),
    );
    const locale = normalizeLocale(account.locale);
    const title = tFor(locale, 'Confirmation de votre adresse e-mail');
    await this.email.send({
      to: target,
      subject: title,
      title,
      body: tFor(
        locale,
        'Vous avez demandé à utiliser cette adresse comme identifiant de connexion. Ouvrez le lien ci-dessous pour la confirmer. Il est valable 24 heures.',
      ),
      recipientName: `${account.firstName} ${account.lastName}`,
      link: tokenLink(EMAIL_PROOF_LINK_PATH, token),
      actionLabel: tFor(locale, 'Confirmer mon adresse'),
      footerNote: tFor(
        locale,
        'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : rien ne sera modifié.',
      ),
      locale,
    });
  }

  /**
   * Confirmation par le lien. Le jeton est consommé même quand l'adresse n'est plus disponible
   * (refus 409 générique, sans fusion). Jeton invalide, expiré ou déjà utilisé : 410 uniforme.
   */
  async confirm(token: string): Promise<{ confirmed: true }> {
    if (!isWellFormedToken(token)) throw this.gone();
    const tokenHash = hashSecureToken(token);

    let outcome: 'ok' | 'unavailable';
    try {
      outcome = await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          const now = new Date();
          const consumed = await tx.accountToken.updateMany({
            where: { tokenHash, purpose: EMAIL_PROOF_PURPOSE, usedAt: null, expiresAt: { gt: now } },
            data: { usedAt: now },
          });
          if (consumed.count !== 1) throw this.gone();
          const row = await tx.accountToken.findUnique({
            where: { tokenHash },
            select: { accountId: true, targetEmail: true },
          });
          const target = row?.targetEmail ?? null;
          if (!row || target === null) throw this.gone();

          const account = await tx.account.findUnique({
            where: { accountId: row.accountId },
            select: { email: true, isDisabled: true },
          });
          if (!account || account.isDisabled) throw this.gone();
          // Le compte a déjà une adresse prouvée, ou l'adresse a été prise entre-temps : refus,
          // jeton consommé, aucune fusion.
          if (account.email !== null) return 'unavailable' as const;
          const taken = await tx.account.findFirst({
            where: {
              accountId: { not: row.accountId },
              OR: [{ email: target }, { login: { equals: target, mode: 'insensitive' } }],
            },
            select: { accountId: true },
          });
          if (taken) return 'unavailable' as const;

          // Les CHECK `ck_account_email_login` et `ck_account_email_verified` exigent login = email
          // et une date de preuve ; un compte repris dont le login a déjà cette forme est un cas normal.
          await tx.account.update({
            where: { accountId: row.accountId },
            data: { login: target, email: target, emailVerifiedAt: now },
            select: { accountId: true },
          });
          const memberships = await readMembershipsForAuth(asAuthClient(tx), row.accountId, {
            includeDisabled: true,
          });
          for (const m of memberships) {
            await runAsTenant(m.tenantId, () =>
              tx.appUser.update({
                where: { userId: m.userId },
                data: { username: target },
                select: { userId: true },
              }),
            );
          }
          return 'ok' as const;
        }),
      );
    } catch (error) {
      if (error instanceof GoneException) throw error;
      if (isUniqueViolation(error)) {
        // Adresse prise entre la vérification et l'écriture : la transaction est annulée, le jeton
        // est donc consommé à part.
        await this.consume(tokenHash);
        throw this.unavailable();
      }
      throw error;
    }
    invalidateAuthCache();
    if (outcome === 'unavailable') throw this.unavailable();
    return { confirmed: true };
  }

  private async consume(tokenHash: string): Promise<void> {
    const now = new Date();
    await runAsPlatform(() =>
      this.prisma.accountToken.updateMany({
        where: { tokenHash, usedAt: null },
        data: { usedAt: now },
      }),
    );
  }

  private gone(): GoneException {
    return new GoneException('Lien invalide ou expiré.');
  }

  private unavailable(): ConflictException {
    return new ConflictException('Adresse e-mail indisponible.');
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}
