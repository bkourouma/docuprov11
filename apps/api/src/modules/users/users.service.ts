import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { runAsPlatform } from '@archivage/db';
import bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateUserDto, UpdateUserDto } from './users.dto';

/** Default super-admin account: created by the seed, cannot be disabled, demoted or deleted. */
const PROTECTED_ADMIN = 'admin';

/**
 * Réponse UNIQUE à tout conflit d'identifiant (FR-056) : l'identifiant de connexion est unique sur
 * toute la plateforme, et rien dans la réponse ne doit révéler si le conflit vient de ce tenant ou
 * d'un autre. Texte conservé tel quel (il est traduit par le catalogue de l'API).
 */
const IDENTIFIER_UNAVAILABLE = 'Cet identifiant est déjà utilisé';

/** Violation d'unicité Prisma (identifiant déjà pris, dans ce tenant ou ailleurs sur la plateforme). */
function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002';
}

/**
 * Violation de clé étrangère (le compte garde une appartenance ailleurs). Selon la forme de la
 * contrainte, Prisma la remonte en `P2003` ou en erreur inconnue portant le code PostgreSQL
 * `23001` (restrict_violation) / `23503` (foreign_key_violation) dans son message.
 */
function isForeignKeyViolation(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === 'P2003') return true;
  return /code: "(23001|23503)"/.test(e?.message ?? '');
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  listUsers() {
    return this.prisma.appUser.findMany({
      select: {
        userId: true,
        username: true,
        firstName: true,
        lastName: true,
        fullName: true,
        email: true,
        isAdmin: true,
        isDisabled: true,
        mustChangePwd: true,
        createdAt: true,
        roleId: true,
        role: { select: { roleId: true, name: true } },
        confidentialiteId: true,
        confidentialite: { select: { confidentialiteId: true, label: true, rank: true } },
      },
      orderBy: { username: 'asc' },
    });
  }

  async createUser(input: CreateUserDto) {
    const dup = await this.prisma.appUser.findFirst({ where: { username: input.username } });
    if (dup) throw new ConflictException(IDENTIFIER_UNAVAILABLE);

    let user;
    try {
      user = await this.prisma.appUser.create({
        data: {
          username: input.username,
          firstName: input.firstName,
          lastName: input.lastName,
          fullName: `${input.firstName} ${input.lastName}`,
          email: input.email ?? null,
          passwordHash: await bcrypt.hash(input.password, 12),
          isAdmin: input.isAdmin ?? false,
          roleId: input.roleId ?? null,
          confidentialiteId: input.confidentialiteId ?? null,
          mustChangePwd: true,
        },
      });
    } catch (error) {
      // Identifiant pris dans un autre tenant (login du compte) ou course locale : même réponse.
      if (isUniqueViolation(error)) throw new ConflictException(IDENTIFIER_UNAVAILABLE);
      throw error;
    }
    if (input.groupId != null) {
      await this.prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: input.groupId, isDefault: true },
      });
    }
    return { userId: user.userId, username: user.username };
  }

  async updateUser(userId: number, input: UpdateUserDto) {
    const target = await this.prisma.appUser.findUnique({
      where: { userId },
      select: { username: true, firstName: true, lastName: true, accountId: true },
    });
    if (!target) throw new NotFoundException('Utilisateur introuvable');
    if (target.username === PROTECTED_ADMIN) {
      throw new BadRequestException('Le compte administrateur par défaut ne peut pas être modifié.');
    }

    const renaming = input.username !== undefined && input.username !== target.username;
    if (renaming) {
      // Changement d'identifiant : vérification locale (réponse identique à un conflit ailleurs),
      // puis contrôle du compte (exploitant, compte partagé entre tenants).
      const dup = await this.prisma.appUser.findFirst({ where: { username: input.username } });
      if (dup) throw new ConflictException(IDENTIFIER_UNAVAILABLE);
      await this.assertIdentityEditable(target.accountId);
    }

    // full_name est recomposé dès que le prénom ou le nom change.
    const fullName =
      input.firstName !== undefined || input.lastName !== undefined
        ? `${input.firstName ?? target.firstName} ${input.lastName ?? target.lastName}`
        : undefined;
    const passwordHash = input.password ? await bcrypt.hash(input.password, 12) : undefined;

    const apply = (db: Pick<PrismaService, 'appUser' | 'account'>) =>
      db.appUser.update({
        where: { userId },
        data: {
          username: input.username,
          firstName: input.firstName,
          lastName: input.lastName,
          fullName,
          email: input.email,
          isDisabled: input.isDisabled,
          isAdmin: input.isAdmin,
          roleId: input.roleId,
          confidentialiteId: input.confidentialiteId,
          ...(passwordHash ? { passwordHash } : {}),
        },
        select: {
          userId: true,
          username: true,
          isDisabled: true,
          isAdmin: true,
          roleId: true,
          confidentialiteId: true,
        },
      });

    if (!renaming) {
      try {
        return await apply(this.prisma);
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictException(IDENTIFIER_UNAVAILABLE);
        throw error;
      }
    }

    // Renommage : la copie de l'appartenance et le login du compte changent dans la MÊME
    // transaction (jamais l'un sans l'autre).
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await apply(tx as unknown as PrismaService);
        await runAsPlatform(() =>
          tx.account.update({
            where: { accountId: target.accountId },
            data: { login: input.username },
          }),
        );
        return updated;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(IDENTIFIER_UNAVAILABLE);
      throw error;
    }
  }

  /**
   * L'administrateur d'un tenant ne modifie pas l'identité d'un compte exploitant ni d'un compte
   * rattaché à plusieurs tenants (FR-053). Les appartenances des autres tenants ne sont pas lisibles
   * depuis un tenant : le comptage passe par le contexte plateforme. Si le compte est introuvable,
   * on refuse (option prudente).
   */
  private async assertIdentityEditable(accountId: number): Promise<void> {
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({
        where: { accountId },
        select: { isOperator: true, _count: { select: { memberships: true } } },
      }),
    );
    if (!account || account.isOperator) {
      throw new ForbiddenException("L'identité de ce compte ne peut pas être modifiée ici.");
    }
    if (account._count.memberships > 1) {
      throw new ForbiddenException(
        "Ce compte est rattaché à plusieurs organisations : son identifiant ne peut pas être modifié ici.",
      );
    }
  }

  /**
   * Affecte (ou retire, avec `null`) un niveau de confidentialité à plusieurs utilisateurs d'un
   * coup — écran « Confidentialité des utilisateurs ». Le compte admin protégé est exclu par la
   * requête elle-même, comme `updateUser` le refuse une par une.
   */
  async setConfidentialite(userIds: number[], confidentialiteId: number | null) {
    const { count } = await this.prisma.appUser.updateMany({
      where: { userId: { in: userIds }, username: { not: PROTECTED_ADMIN } },
      data: { confidentialiteId },
    });
    return { updated: count };
  }

  /** Supprime un utilisateur, sauf le compte admin protégé. */
  async deleteUser(userId: number) {
    const target = await this.prisma.appUser.findUnique({
      where: { userId },
      select: { username: true, accountId: true },
    });
    if (!target) throw new NotFoundException('Utilisateur introuvable');
    if (target.username === PROTECTED_ADMIN) {
      throw new BadRequestException('Le compte administrateur par défaut ne peut pas être supprimé.');
    }
    try {
      await this.prisma.appUser.delete({ where: { userId } });
    } catch {
      // Contrainte FK : l'utilisateur a des données liées (documents, lots, audits…).
      throw new BadRequestException(
        'Suppression impossible : des données (documents, lots…) sont liées à cet utilisateur.',
      );
    }
    await this.deleteOrphanAccount(target.accountId);
    return { deleted: true };
  }

  /**
   * Supprime le compte SEULEMENT s'il n'a plus aucune appartenance (sinon la base refuse : clé
   * étrangère, on laisse le compte). Jamais un compte exploitant. Une recréation du même
   * identifiant ne trouve ainsi aucun login orphelin. Le nettoyage ne fait jamais échouer la
   * suppression de l'appartenance, déjà effective.
   */
  private async deleteOrphanAccount(accountId: number): Promise<void> {
    try {
      await runAsPlatform(() =>
        this.prisma.account.deleteMany({ where: { accountId, isOperator: false } }),
      );
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error;
    }
  }

  async resetPassword(userId: number, newPassword: string) {
    await this.prisma.appUser.update({
      where: { userId },
      data: { passwordHash: await bcrypt.hash(newPassword, 12), mustChangePwd: true },
    });
    return { reset: true };
  }

  async assignGroup(userId: number, groupId: number, isDefault: boolean) {
    await this.prisma.appUserGroup.upsert({
      where: { userId_groupId: { userId, groupId } },
      update: { isDefault },
      create: { userId, groupId, isDefault },
    });
    return { assigned: true };
  }

  listGroups() {
    return this.prisma.appGroup.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  }

  createGroup(name: string) {
    return this.prisma.appGroup.create({ data: { name } });
  }
}
