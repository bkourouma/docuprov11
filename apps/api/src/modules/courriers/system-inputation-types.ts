/**
 * Types d'imputation « système » résolus par CODE STABLE (et non par identifiant figé).
 *
 * `mail_inputation_type` est un référentiel PROPRE À CHAQUE TENANT, administrable ; ses identifiants
 * sont des SERIAL globaux, donc un seul tenant peut posséder les identifiants 5/10/14/17. Chaque
 * type système porte un `systemCode` (5, 10, 14, 17), unique par tenant ; on retrouve son
 * identifiant réel dans le tenant courant via ce code.
 *
 * Les constantes `MailInputationTypeId` de @archivage/types (ValidationDG 5, PourSuivi 10,
 * ValidationDirection 14, EnCopie 17) désignent désormais ces CODES système, plus des identifiants.
 *
 * AMORÇAGE : `ensureSystemInputationTypes(prisma)` est idempotente et crée les types système
 * manquants du tenant courant. À appeler dans `runAsTenant(nouveauTenant, ...)` à la création du
 * tenant. Un tenant non amorcé n'a aucun type système : les filtres « hors En Copie » s'ignorent,
 * les écritures qui exigent le type échouent (« Type d'imputation introuvable »).
 */
import { Injectable } from '@nestjs/common';
import { currentTenantId } from '@archivage/db';
import { PrismaService } from '../prisma/prisma.service';

export interface SystemInputationTypeDef {
  readonly code: 5 | 10 | 14 | 17;
  readonly label: string;
  readonly suivi: boolean;
}

/** Définition des types système (libellés alignés sur packages/db/prisma/seed.ts). */
export const SYSTEM_INPUTATION_TYPES: readonly SystemInputationTypeDef[] = [
  { code: 5, label: 'Validation DG', suivi: false },
  { code: 10, label: 'Pour Suivi', suivi: true },
  { code: 14, label: 'Validation Direction', suivi: false },
  { code: 17, label: 'En Copie', suivi: false },
];

export type SystemInputationCode = SystemInputationTypeDef['code'];

/** Durée de validité d'une entrée du cache (par tenant). */
const CACHE_TTL_MS = 60_000;
/** Nombre maximal de tenants conservés dans le cache d'une instance. */
const CACHE_MAX_ENTRIES = 200;

/** Incrémenté par `ensureSystemInputationTypes` : invalide les caches des instances existantes. */
let cacheGeneration = 0;

interface CacheEntry {
  ids: Record<SystemInputationCode, number | null>;
  expiresAt: number;
  generation: number;
}

/**
 * Résout l'identifiant réel de chaque type système DANS LE TENANT COURANT (client Prisma étendu).
 * Petit cache par tenant (60 s, 200 entrées), invalidable.
 */
@Injectable()
export class MailInputationSystemTypes {
  private readonly cache = new Map<number, CacheEntry>();

  constructor(private readonly prisma: PrismaService) {}

  /** Identifiant du type système `code` dans le tenant courant, ou null s'il n'est pas amorcé. */
  async idOf(code: SystemInputationCode): Promise<number | null> {
    return (await this.idsOf())[code];
  }

  /** Identifiants de tous les types système du tenant courant (null = absent). */
  async idsOf(): Promise<Record<SystemInputationCode, number | null>> {
    const tenantId = currentTenantId();
    const now = Date.now();
    const hit = this.cache.get(tenantId);
    if (hit && hit.expiresAt > now && hit.generation === cacheGeneration) return { ...hit.ids };

    const ids: Record<SystemInputationCode, number | null> = {
      5: null,
      10: null,
      14: null,
      17: null,
    };
    for (const def of SYSTEM_INPUTATION_TYPES) {
      const row = await this.prisma.mailInputationType.findFirst({
        where: { systemCode: def.code },
        select: { mailInputationTypeId: true },
      });
      ids[def.code] = row?.mailInputationTypeId ?? null;
    }
    if (this.cache.size >= CACHE_MAX_ENTRIES && !this.cache.has(tenantId)) {
      // Borne : on retire l'entrée la plus ancienne (ordre d'insertion).
      const oldest = this.cache.keys().next();
      if (!oldest.done) this.cache.delete(oldest.value);
    }
    this.cache.set(tenantId, { ids, expiresAt: now + CACHE_TTL_MS, generation: cacheGeneration });
    return { ...ids };
  }

  /** Invalide le cache d'un tenant, ou de tous si aucun n'est précisé. */
  invalidate(tenantId?: number): void {
    if (tenantId === undefined) this.cache.clear();
    else this.cache.delete(tenantId);
  }
}

/**
 * Crée, dans le tenant courant, les types d'imputation système manquants (idempotent : un type
 * déjà présent n'est jamais modifié). À appeler dans `runAsTenant(nouveauTenant, ...)` à la
 * création du tenant. Retourne les identifiants par code.
 */
export async function ensureSystemInputationTypes(
  prisma: Pick<PrismaService, 'mailInputationType'>,
): Promise<Record<SystemInputationCode, number>> {
  const out = {} as Record<SystemInputationCode, number>;
  for (const def of SYSTEM_INPUTATION_TYPES) {
    const existing = await prisma.mailInputationType.findFirst({
      where: { systemCode: def.code },
      select: { mailInputationTypeId: true },
    });
    if (existing) {
      out[def.code] = existing.mailInputationTypeId;
      continue;
    }
    try {
      const created = await prisma.mailInputationType.create({
        data: { systemCode: def.code, label: def.label, suivi: def.suivi },
        select: { mailInputationTypeId: true },
      });
      out[def.code] = created.mailInputationTypeId;
    } catch (e) {
      // Conflit d'unicité : soit création concurrente (la ligne système existe alors), soit un type
      // actif de même libellé existe déjà (unicité des libellés actifs) : on le reconnaît comme type
      // système en lui posant son code, sans le dupliquer.
      if ((e as { code?: string }).code !== 'P2002') throw e;
      const winner = await prisma.mailInputationType.findFirst({
        where: { systemCode: def.code },
        select: { mailInputationTypeId: true },
      });
      if (winner) {
        out[def.code] = winner.mailInputationTypeId;
        continue;
      }
      const norm = (l: string) => l.replace(/\s+/g, '').toLowerCase();
      const sameLabel = (
        await prisma.mailInputationType.findMany({
          where: { isActive: true, systemCode: null },
          select: { mailInputationTypeId: true, label: true },
        })
      ).find((r) => norm(r.label) === norm(def.label));
      if (!sameLabel) throw e;
      await prisma.mailInputationType.update({
        where: { mailInputationTypeId: sameLabel.mailInputationTypeId },
        data: { systemCode: def.code },
      });
      out[def.code] = sameLabel.mailInputationTypeId;
    }
  }
  cacheGeneration += 1;
  return out;
}
