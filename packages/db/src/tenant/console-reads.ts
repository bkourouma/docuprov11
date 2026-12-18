// Lectures ÉTROITES réservées à la console de l'exploitant (FR-040, FR-041).
//
// L'exploitant n'a aucun accès général aux modèles tenant : ces fonctions sont les seules façons
// de lire, en contexte plateforme, des informations qui vivent dans des tables de tenant, et
// chacune a une forme fixe :
//  - des AGRÉGATS par tenant (nombre de collaborateurs actifs, de documents, de fichiers, volume
//    occupé), jamais une ligne de contenu ;
//  - la liste des ADMINISTRATEURS d'un tenant (nom, identifiant, état, dernière connexion), jamais
//    l'adresse de contact, le rôle détaillé ni les droits.
// Le SQL est constant et paramétré ; le contexte plateforme (non « sans filtre ») est exigé. Un test
// vérifie qu'aucune colonne de contenu n'y figure.
import { Prisma } from '@prisma/client';

import { getTenantScope, TenantContextMissingError } from './context';
import type { ExtendedPrismaClient } from './extension';

type RawClient = Pick<ExtendedPrismaClient, '$queryRaw'>;

/** Compteurs d'un tenant : de quoi alimenter la liste et la fiche de la console, sans contenu. */
export interface TenantUsageCounters {
  tenantId: number;
  /** Appartenances non désactivées dont le compte est actif. */
  activeMembers: number;
  /** Appartenances de tous états (0 : tenant jamais utilisé). */
  totalMembers: number;
  documents: number;
  files: number;
  /** Volume des fichiers, en octets. */
  fileBytes: number;
}

/** Administrateur d'un tenant, tel que l'exploitant peut le voir. */
export interface TenantAdminSummary {
  userId: number;
  accountId: number;
  login: string;
  fullName: string | null;
  /** Appartenance désactivée dans CE tenant. */
  membershipDisabled: boolean;
  /** Compte désactivé pour toute la plateforme. */
  accountDisabled: boolean;
  /** L'identifiant est une adresse e-mail prouvée. */
  addressProven: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

/** Agrégats : la forme exacte du SQL est figée ici (voir `console-reads` dans les tests). */
export const TENANT_COUNTERS_SQL = Prisma.sql`
  SELECT t.tenant_id AS "tenantId",
    (SELECT count(*) FROM app_user m JOIN account a ON a.account_id = m.account_id
      WHERE m.tenant_id = t.tenant_id AND NOT m.is_disabled AND NOT a.is_disabled) AS "activeMembers",
    (SELECT count(*) FROM app_user m WHERE m.tenant_id = t.tenant_id) AS "totalMembers",
    (SELECT count(*) FROM document d WHERE d.tenant_id = t.tenant_id) AS "documents",
    (SELECT count(*) FROM document_file f WHERE f.tenant_id = t.tenant_id) AS "files",
    (SELECT COALESCE(sum(f.byte_length), 0) FROM document_file f WHERE f.tenant_id = t.tenant_id) AS "fileBytes"
  FROM tenant t`;

function requirePlatformContext(): void {
  const scope = getTenantScope();
  if (scope?.kind !== 'platform') {
    throw new TenantContextMissingError('Lecture de console : contexte plateforme requis.');
  }
}

interface CounterRow {
  tenantId: number;
  activeMembers: bigint | number;
  totalMembers: bigint | number;
  documents: bigint | number;
  files: bigint | number;
  fileBytes: bigint | number | string;
}

const toNumber = (value: bigint | number | string): number => Number(value);

/**
 * Compteurs des tenants donnés (tous si `tenantIds` est absent), indexés par identifiant. À appeler
 * dans `runAsPlatform`. Un tenant sans ligne dans une table compte 0.
 */
export async function readTenantUsageCounters(
  prisma: RawClient,
  tenantIds?: readonly number[],
): Promise<Map<number, TenantUsageCounters>> {
  requirePlatformContext();
  if (tenantIds !== undefined && tenantIds.length === 0) return new Map();
  const where =
    tenantIds === undefined
      ? Prisma.empty
      : Prisma.sql`WHERE t.tenant_id = ANY(${tenantIds.map((id) => Math.trunc(id))}::int[])`;
  const rows = await prisma.$queryRaw<CounterRow[]>(Prisma.sql`${TENANT_COUNTERS_SQL} ${where}`);
  return new Map(
    rows.map((row) => [
      row.tenantId,
      {
        tenantId: row.tenantId,
        activeMembers: toNumber(row.activeMembers),
        totalMembers: toNumber(row.totalMembers),
        documents: toNumber(row.documents),
        files: toNumber(row.files),
        fileBytes: toNumber(row.fileBytes),
      },
    ]),
  );
}

interface AdminRow {
  userId: number;
  accountId: number;
  login: string;
  fullName: string | null;
  membershipDisabled: boolean;
  accountDisabled: boolean;
  addressProven: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

/** Administrateurs (appartenances `is_admin`) d'un tenant, du plus ancien au plus récent. */
export const TENANT_ADMINS_SQL = (tenantId: number): Prisma.Sql => Prisma.sql`
  SELECT m.user_id AS "userId", m.account_id AS "accountId", a.login AS "login", a.full_name AS "fullName",
    m.is_disabled AS "membershipDisabled", a.is_disabled AS "accountDisabled",
    (a.email_verified_at IS NOT NULL) AS "addressProven",
    m.last_login_at AS "lastLoginAt", m.created_at AS "createdAt"
  FROM app_user m JOIN account a ON a.account_id = m.account_id
  WHERE m.tenant_id = ${tenantId} AND m.is_admin
  ORDER BY m.user_id ASC`;

/** Administrateurs d'un tenant (voie dédiée et étroite : aucun autre champ d'appartenance n'est lu). */
export async function readTenantAdmins(
  prisma: RawClient,
  tenantId: number,
): Promise<TenantAdminSummary[]> {
  requirePlatformContext();
  if (!Number.isSafeInteger(tenantId) || tenantId <= 0) {
    throw new TypeError('Identifiant de tenant invalide : entier strictement positif attendu.');
  }
  return prisma.$queryRaw<AdminRow[]>(TENANT_ADMINS_SQL(tenantId));
}
