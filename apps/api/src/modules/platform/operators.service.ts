import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Prisma, runAsPlatform } from '@archivage/db';
import { t } from '../../i18n';
import { invalidateAuthCache } from '../auth/auth-cache';
import { PrismaService } from '../prisma/prisma.service';
import type { OperatorActor } from './platform-actor';
import { PlatformAuditService } from './platform-audit.service';
import type { ChangeOperatorPasswordDto, CreateOperatorDto } from './operators.dto';

/** Coût bcrypt des mots de passe écrits par l'application (identique à celui de la connexion). */
const BCRYPT_ROUNDS = 12;
/** Clé du verrou consultatif qui sérialise les changements de la liste des exploitants. */
export const OPERATORS_LOCK_KEY = 7_340_011;
const MAX_REMEMBERED = 200;

export interface OperatorItem {
  accountId: number;
  login: string;
  name: string;
  isOperator: boolean;
  isDisabled: boolean;
  createdAt: Date;
}

/** Colonnes lues : jamais l'empreinte du mot de passe. */
const OPERATOR_SELECT = {
  accountId: true,
  login: true,
  firstName: true,
  lastName: true,
  isOperator: true,
  isDisabled: true,
  createdAt: true,
} as const;

interface OperatorRow {
  accountId: number;
  login: string;
  firstName: string;
  lastName: string;
  isOperator: boolean;
  isDisabled: boolean;
  createdAt: Date;
}

const toItem = (row: OperatorRow): OperatorItem => ({
  accountId: row.accountId,
  login: row.login,
  name: `${row.firstName} ${row.lastName}`.trim(),
  isOperator: row.isOperator,
  isDisabled: row.isDisabled,
  createdAt: row.createdAt,
});

const notFound = () => new NotFoundException(t('Compte introuvable'));

const loginTaken = () =>
  new ConflictException({
    code: 'OPERATOR_LOGIN_TAKEN',
    message: t('Cet identifiant est déjà utilisé'),
    issues: [{ field: 'login', code: 'OPERATOR_LOGIN_TAKEN' }],
  });

const lastOperator = () =>
  new ConflictException({
    code: 'LAST_OPERATOR',
    message: t("Impossible : il ne resterait aucun exploitant actif"),
  });

const notReactivable = () =>
  new ConflictException({
    code: 'OPERATOR_NOT_REACTIVABLE',
    message: t('Ce compte ne peut pas être réactivé comme exploitant'),
  });

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

/**
 * Comptes exploitants de la plateforme. Un exploitant est un compte (`isOperator`) : y toucher ne
 * modifie jamais une appartenance à un tenant et ne donne aucun droit dans un tenant (FR-040, FR-066).
 * « Actif » = exploitant et non désactivé ; il en reste toujours au moins un (FR-043).
 */
@Injectable()
export class OperatorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAuditService,
  ) {}

  /**
   * Exploitants en poste, plus ceux dont la qualité a été retirée par la console (pour pouvoir la
   * rendre). Jamais d'empreinte de mot de passe.
   */
  async list(): Promise<OperatorItem[]> {
    const rows = await runAsPlatform(async () => {
      const removed = await this.prisma.platformAudit.findMany({
        where: { action: 'operator.deactivate', objectType: 'account' },
        select: { objectId: true },
        orderBy: { auditId: 'desc' },
        take: MAX_REMEMBERED,
      });
      const removedIds = [
        ...new Set(removed.map((r) => Number(r.objectId)).filter((id) => Number.isSafeInteger(id) && id > 0)),
      ];
      return this.prisma.account.findMany({
        where: { OR: [{ isOperator: true }, ...(removedIds.length ? [{ accountId: { in: removedIds } }] : [])] },
        select: OPERATOR_SELECT,
        orderBy: [{ accountId: 'asc' }],
      });
    });
    return rows.map(toItem);
  }

  /** Ajoute un exploitant ; le mot de passe n'est ni renvoyé ni journalisé. */
  async create(dto: CreateOperatorDto, actor: OperatorActor): Promise<OperatorItem> {
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      const created = await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          const clash = await tx.account.findFirst({
            where: { login: { equals: dto.login, mode: 'insensitive' } },
            select: { accountId: true },
          });
          if (clash) throw loginTaken();
          const row = await tx.account.create({
            data: {
              login: dto.login,
              firstName: dto.firstName,
              lastName: dto.lastName,
              passwordHash,
              isOperator: true,
              mustChangePwd: true,
            },
            select: OPERATOR_SELECT,
          });
          await this.audit.record(
            {
              actorAccountId: actor.accountId,
              action: 'operator.create',
              objectType: 'account',
              objectId: row.accountId,
              details: { login: row.login },
            },
            tx,
          );
          return row;
        }),
      );
      return toItem(created);
    } catch (error) {
      // Deux créations simultanées du même identifiant : la contrainte d'unicité tranche.
      if (isUniqueViolation(error)) throw loginTaken();
      throw error;
    }
  }

  /**
   * Changement de mot de passe de l'exploitant connecté : il faut connaître le mot de passe actuel ;
   * l'obligation de changer disparaît. `sessionEpoch` ne bouge pas : la session courante et les
   * autres sessions du compte restent ouvertes (décision : un changement de mot de passe ne ferme
   * pas les sessions). Ni le mot de passe ni son empreinte ne sont renvoyés ou journalisés.
   */
  async changeOwnPassword(dto: ChangeOperatorPasswordDto, actor: OperatorActor): Promise<{ changed: true }> {
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({
        where: { accountId: actor.accountId },
        select: { passwordHash: true, isOperator: true, isDisabled: true },
      }),
    );
    if (!account || !account.isOperator || account.isDisabled || !account.passwordHash) {
      throw new UnauthorizedException({
        code: 'SESSION_REVOKED',
        message: t('Session expirée, veuillez vous reconnecter.'),
      });
    }
    if (!(await bcrypt.compare(dto.currentPassword, account.passwordHash))) {
      throw new BadRequestException(t('Mot de passe actuel incorrect'));
    }
    // Règle commune à l'écran et à l'API : l'obligation de changer se lève avec un mot de passe différent.
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(t('Le nouveau mot de passe doit être différent de l’actuel.'));
    }
    const passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.account.update({
          where: { accountId: actor.accountId },
          data: { passwordHash, mustChangePwd: false },
          select: { accountId: true },
        });
        await this.audit.record(
          {
            actorAccountId: actor.accountId,
            action: 'operator.password_change',
            objectType: 'account',
            objectId: actor.accountId,
          },
          tx,
        );
      }),
    );
    invalidateAuthCache();
    return { changed: true };
  }

  /**
   * Retire la qualité d'exploitant et ferme les sessions du compte. `isDisabled` et les appartenances
   * à des tenants ne changent pas. Refuse si plus aucun exploitant actif ne resterait.
   */
  async deactivate(accountId: number, actor: OperatorActor): Promise<OperatorItem> {
    const result = await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        // Le verrou précède le comptage : deux désactivations simultanées passent l'une après l'autre.
        // $executeRaw : pg_advisory_xact_lock() renvoie `void`, que $queryRaw ne sait pas désérialiser.
        await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(${OPERATORS_LOCK_KEY}::bigint)`);
        const account = await tx.account.findUnique({ where: { accountId }, select: OPERATOR_SELECT });
        if (!account) throw notFound();
        if (!account.isOperator) return { row: account, changed: false };

        if (!account.isDisabled) {
          const active = await tx.account.count({ where: { isOperator: true, isDisabled: false } });
          if (active <= 1) throw lastOperator();
        }
        const row = await tx.account.update({
          where: { accountId },
          data: { isOperator: false, sessionEpoch: { increment: 1 } },
          select: OPERATOR_SELECT,
        });
        await this.audit.record(
          { actorAccountId: actor.accountId, action: 'operator.deactivate', objectType: 'account', objectId: accountId },
          tx,
        );
        return { row, changed: true };
      }),
    );
    if (result.changed) invalidateAuthCache();
    return toItem(result.row);
  }

  /** Rend la qualité d'exploitant à un compte. */
  async reactivate(accountId: number, actor: OperatorActor): Promise<OperatorItem> {
    const result = await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(${OPERATORS_LOCK_KEY}::bigint)`);
        const account = await tx.account.findUnique({ where: { accountId }, select: OPERATOR_SELECT });
        if (!account) throw notFound();
        if (account.isOperator) return { row: account, changed: false };
        // Seul un compte dont la console a retiré la qualité peut la retrouver : jamais un compte
        // quelconque, ni un compte désactivé, ni un compte qui n'a jamais été exploitant.
        if (account.isDisabled) throw notReactivable();
        const last = await tx.platformAudit.findFirst({
          where: { objectType: 'account', objectId: String(accountId), action: { startsWith: 'operator.' } },
          select: { action: true },
          orderBy: { auditId: 'desc' },
        });
        if (last?.action !== 'operator.deactivate') throw notReactivable();
        const row = await tx.account.update({
          where: { accountId },
          data: { isOperator: true },
          select: OPERATOR_SELECT,
        });
        await this.audit.record(
          { actorAccountId: actor.accountId, action: 'operator.reactivate', objectType: 'account', objectId: accountId },
          tx,
        );
        return { row, changed: true };
      }),
    );
    if (result.changed) invalidateAuthCache();
    return toItem(result.row);
  }
}
