import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { runAsPlatform } from '@archivage/db';
import { t } from '../../../i18n';
import { AuditService } from '../../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeTenantName } from '../tenants.service';
import type { UpdateTenantProfileDto } from './tenant-profile.dto';

export interface TenantProfile {
  name: string;
  slug: string;
  legalName: string | null;
  logoFileName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  country: string | null;
  locale: string;
  timeZone: string;
  status: string;
}

/** Auteur de la modification, lu sur l'identité de la requête (pour le journal du tenant). */
export interface ProfileActor {
  userGroupId: number | null;
  actorFullName: string;
}

const PROFILE_SELECT = {
  name: true,
  slug: true,
  legalName: true,
  logoFileName: true,
  contactEmail: true,
  contactPhone: true,
  address: true,
  country: true,
  locale: true,
  timeZone: true,
  status: true,
} as const;

/** Champs que l'administrateur peut modifier (jamais le slug, le statut, la langue, le fuseau, le logo). */
const EDITABLE_FIELDS = ['name', 'legalName', 'contactEmail', 'contactPhone', 'address', 'country'] as const;

const notFound = () => new NotFoundException(t('Organisation introuvable'));

/**
 * Réponse unique pour tout nom refusé : ni champ, ni détail, ni indication de la cause. Elle ne permet
 * pas de savoir si le nom appartient à une autre organisation (FR-056).
 */
const nameUnavailable = () =>
  new ConflictException({ code: 'NAME_UNAVAILABLE', message: t('Nom indisponible') });

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

/**
 * Profil de l'organisation, par son administrateur (FR-009). Le tenant est un modèle de la plateforme,
 * lu et écrit en contexte plateforme ; son identifiant vient TOUJOURS de l'identité de la requête, jamais
 * du corps ni de l'URL. Le téléversement du logo relève d'un autre lot.
 */
@Injectable()
export class TenantProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(tenantId: number): Promise<TenantProfile> {
    const row = await runAsPlatform(() =>
      this.prisma.tenant.findUnique({ where: { tenantId }, select: PROFILE_SELECT }),
    );
    if (!row) throw notFound();
    return row;
  }

  async update(tenantId: number, dto: UpdateTenantProfileDto, actor: ProfileActor): Promise<TenantProfile> {
    let result: { profile: TenantProfile; changed: boolean };
    try {
      result = await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          const current = await tx.tenant.findUnique({ where: { tenantId }, select: PROFILE_SELECT });
          if (!current) throw notFound();

          const data: Record<string, string | null> = {};
          for (const field of EDITABLE_FIELDS) {
            const raw = dto[field];
            if (raw === undefined) continue;
            const next = field === 'name' && raw !== null ? normalizeTenantName(raw) : raw;
            if (next !== current[field]) data[field] = next;
          }
          if (Object.keys(data).length === 0) return { profile: current, changed: false };

          if (data.name) {
            const clash = await tx.tenant.findFirst({
              where: { tenantId: { not: tenantId }, name: { equals: data.name, mode: 'insensitive' } },
              select: { tenantId: true },
            });
            if (clash) throw nameUnavailable();
          }
          const profile = await tx.tenant.update({ where: { tenantId }, data, select: PROFILE_SELECT });
          return { profile, changed: true };
        }),
      );
    } catch (error) {
      // Deux modifications simultanées du même nom : la contrainte d'unicité tranche, même réponse.
      if (isUniqueViolation(error)) throw nameUnavailable();
      throw error;
    }

    // Journal du tenant : écrit hors contexte plateforme, dans celui de la requête.
    if (result.changed) {
      await this.audit.dataChange({
        userGroupId: actor.userGroupId,
        actorFullName: actor.actorFullName,
        objectRef: `tenant:${tenantId}`,
        newValue: 'profil modifié',
      });
    }
    return result.profile;
  }
}
