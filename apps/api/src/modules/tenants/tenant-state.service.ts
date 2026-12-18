import { ForbiddenException, Injectable } from '@nestjs/common';
import { runAsPlatform } from '@archivage/db';
import { AUTH_ERROR, TENANT_SUSPENDED_MESSAGE } from '../auth/auth-errors';
import { PrismaService } from '../prisma/prisma.service';

/**
 * État des tenants pour les balayages et les traitements de fond : rien d'automatique ne tourne pour
 * un tenant suspendu (FR-062). Lecture directe, sans cache : un balayage voit une suspension aussitôt.
 */
@Injectable()
export class TenantStateService {
  constructor(private readonly prisma: PrismaService) {}

  async listActiveTenantIds(): Promise<number[]> {
    const rows = await runAsPlatform(() =>
      this.prisma.tenant.findMany({
        where: { status: 'active' },
        select: { tenantId: true },
        orderBy: { tenantId: 'asc' },
      }),
    );
    return rows.map((row) => row.tenantId);
  }

  /** Un tenant inconnu n'est jamais actif. */
  async isActive(tenantId: number): Promise<boolean> {
    if (!Number.isSafeInteger(tenantId) || tenantId <= 0) return false;
    const row = await runAsPlatform(() =>
      this.prisma.tenant.findUnique({ where: { tenantId }, select: { status: true } }),
    );
    return row?.status === 'active';
  }

  async assertActive(tenantId: number): Promise<void> {
    if (!(await this.isActive(tenantId))) {
      throw new ForbiddenException({ code: AUTH_ERROR.TENANT_SUSPENDED, message: TENANT_SUSPENDED_MESSAGE });
    }
  }
}
