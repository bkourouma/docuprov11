import { Injectable } from '@nestjs/common';
import { Prisma, runAsPlatform } from '@archivage/db';
import { PrismaService } from '../prisma/prisma.service';

/** Valeur de `details` : JSON simple, borné, sans secret (voir `sanitizeAuditDetails`). */
export type AuditDetails = Record<string, unknown>;

export interface PlatformAuditEntry {
  /** Compte exploitant auteur ; `null` pour une trace du système (traitement automatique). */
  actorAccountId: number | null;
  /** Action nommée `objet.verbe` (ex. `tenant.create`, `tenant.suspend`). */
  action: string;
  objectType?: string;
  objectId?: string | number;
  tenantId?: number | null;
  /** Motif saisi, quand l'action en exige un. */
  reason?: string | null;
  details?: AuditDetails;
}

export interface PlatformAuditRow {
  auditId: string;
  actorAccountId: number | null;
  action: string;
  objectType: string | null;
  objectId: string | null;
  tenantId: number | null;
  reason: string | null;
  details: unknown;
  createdAt: Date;
}

export interface PlatformAuditQuery {
  tenantId?: number;
  actorAccountId?: number;
  action?: string;
  /** Page : entrées d'identifiant strictement inférieur. */
  before?: string;
  limit?: number;
}

/** Client accepté par `record` : le client de l'application ou celui d'une transaction interactive. */
export type PlatformAuditDb = Pick<PrismaService, 'platformAudit'>;

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const MAX_STRING = 500;
const MAX_DEPTH = 4;
const MAX_KEYS = 40;
/** Un nom de clé qui évoque un secret n'entre jamais dans le journal. */
const SECRET_KEY = /pass(word|wd)?|secret|token|api[-_]?key|authorization|credential|hash|cookie/i;

function sanitizeValue(value: unknown, depth: number): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  if (value instanceof Date) return value.toISOString();
  if (depth >= MAX_DEPTH) return null;
  if (Array.isArray(value)) return value.slice(0, MAX_KEYS).map((item) => sanitizeValue(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    let count = 0;
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      if (SECRET_KEY.test(key)) continue;
      if (count++ >= MAX_KEYS) break;
      const clean = sanitizeValue(item, depth + 1);
      if (clean !== undefined) out[key] = clean;
    }
    return out;
  }
  return undefined; // fonction, symbole : ignorés
}

/**
 * Détails d'une trace : copie JSON bornée (profondeur, clés, longueur des textes), sans aucune clé
 * dont le nom évoque un secret (mot de passe, jeton, clé, empreinte). Une valeur qui n'est pas un
 * objet donne `undefined` (la colonne exige un objet JSON).
 */
export function sanitizeAuditDetails(details: unknown): AuditDetails | undefined {
  if (details === null || typeof details !== 'object' || Array.isArray(details)) return undefined;
  return sanitizeValue(details, 0) as AuditDetails;
}

/**
 * Journal de la plateforme (FR-044) : toute action de l'exploitant y est inscrite (auteur, date,
 * objet, motif). La table est en AJOUT SEUL : des déclencheurs refusent toute modification et toute
 * suppression, et l'extension Prisma n'autorise que `create`. Ce service n'expose donc ni mise à
 * jour ni suppression. Les tenants ne le lisent jamais : tout passe par le contexte plateforme.
 */
@Injectable()
export class PlatformAuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Inscrit une trace. Passer `db` (client de transaction) pour la rendre atomique avec l'action
   * qu'elle trace : si l'action est annulée, la trace l'est aussi.
   */
  async record(entry: PlatformAuditEntry, db?: PlatformAuditDb): Promise<void> {
    const client = db ?? this.prisma;
    const details = sanitizeAuditDetails(entry.details);
    await runAsPlatform(() =>
      client.platformAudit.create({
        data: {
          actorAccountId: entry.actorAccountId,
          action: entry.action,
          objectType: entry.objectType ?? null,
          objectId: entry.objectId === undefined ? null : String(entry.objectId),
          tenantId: entry.tenantId ?? null,
          reason: entry.reason ?? null,
          ...(details ? { details: details as Prisma.InputJsonObject } : {}),
        },
        select: { auditId: true },
      }),
    );
  }

  /** Trace du système (traitement automatique, ex. message entrant perdu pendant une suspension). */
  recordSystem(entry: Omit<PlatformAuditEntry, 'actorAccountId'>, db?: PlatformAuditDb): Promise<void> {
    return this.record({ ...entry, actorAccountId: null }, db);
  }

  /** Consultation du journal (console), de la plus récente à la plus ancienne. */
  async list(query: PlatformAuditQuery = {}): Promise<{ items: PlatformAuditRow[]; nextBefore: string | null }> {
    const limit = Math.min(Math.max(Math.trunc(query.limit ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
    const rows = await runAsPlatform(() =>
      this.prisma.platformAudit.findMany({
        where: {
          ...(query.tenantId !== undefined ? { tenantId: query.tenantId } : {}),
          ...(query.actorAccountId !== undefined ? { actorAccountId: query.actorAccountId } : {}),
          ...(query.action !== undefined ? { action: query.action } : {}),
          ...(query.before !== undefined ? { auditId: { lt: BigInt(query.before) } } : {}),
        },
        orderBy: { auditId: 'desc' },
        take: limit + 1,
      }),
    );
    const page = rows.slice(0, limit);
    const items = page.map((row) => ({
      auditId: row.auditId.toString(),
      actorAccountId: row.actorAccountId,
      action: row.action,
      objectType: row.objectType,
      objectId: row.objectId,
      tenantId: row.tenantId,
      reason: row.reason,
      details: row.details,
      createdAt: row.createdAt,
    }));
    return {
      items,
      nextBefore: rows.length > limit && page.length > 0 ? page[page.length - 1]!.auditId.toString() : null,
    };
  }
}
