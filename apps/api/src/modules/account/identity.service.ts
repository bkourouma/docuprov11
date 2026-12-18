import { readMembershipsForAuth, runAsPlatform, runAsTenant } from '@archivage/db';
import { Injectable } from '@nestjs/common';
import { invalidateAuthCache } from '../auth/auth-cache';
import { asAuthClient } from '../auth/auth-db';
import { PrismaService } from '../prisma/prisma.service';

/** Identité de la personne (nom), modifiable par elle seule (FR-053). */
@Injectable()
export class IdentityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Écrit le nom sur le compte (source de vérité), puis recopie prénom, nom et nom complet sur les
   * copies de compatibilité de TOUTES ses appartenances (désactivées comprises), dans une seule
   * transaction. Le compte visé est celui du jeton.
   */
  async updateName(
    accountId: number,
    input: { firstName: string; lastName: string },
  ): Promise<{ firstName: string; lastName: string; fullName: string }> {
    const { firstName, lastName } = input;
    const fullName = `${firstName} ${lastName}`;
    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.account.update({
          where: { accountId },
          data: { firstName, lastName },
          select: { accountId: true },
        });
        const memberships = await readMembershipsForAuth(asAuthClient(tx), accountId, {
          includeDisabled: true,
        });
        for (const m of memberships) {
          await runAsTenant(m.tenantId, () =>
            tx.appUser.update({
              where: { userId: m.userId },
              data: { firstName, lastName, fullName },
              select: { userId: true },
            }),
          );
        }
      }),
    );
    invalidateAuthCache();
    return { firstName, lastName, fullName };
  }
}
