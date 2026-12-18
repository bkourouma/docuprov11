import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { sqlTenantFilter } from '@archivage/db';
import { DocumentState } from '@archivage/types';
import { PrismaService } from '../prisma/prisma.service';
import { expiryCutoff, toIsoDate } from './domain';
import type { ExpiredQueryDto, PurgedQueryDto } from './archives.dto';

/** Ligne des écrans « DUA Expirés » et « Documents Épurés ». */
export interface ComplianceRow {
  documentId: number;
  label: string;
  cote: string | null;
  documentDate: string | null;
  documentTypeName: string | null;
  dossierName: string | null;
  finalFateName: string | null;
  destructionModeName: string | null;
  /** Point de départ du décompte (date métier, à défaut date de création). */
  startDate: string | null;
  /** Échéance de DUA. `null` sur l'écran « Épurés » quand plus aucune règle ne s'applique. */
  usefulnessLifespan: string | null;
  complianceLifespan: string | null;
  documentState: number;
}

export interface ComplianceResult {
  total: number;
  page: number;
  pageSize: number;
  /** Date de coupure appliquée — l'écran l'affiche pour que le périmètre soit explicite. */
  cutoff: string;
  rows: ComplianceRow[];
}

/** Colonnes de tri autorisées (valeurs = SQL de confiance, clés validées par zod). */
const EXPIRED_SORT: Record<string, string> = {
  label: 'd.label',
  documentType: 'dt.label',
  usefulnessLifespan: 'usefulness_due',
  complianceLifespan: 'compliance_due',
  startDate: 'start_date',
};

const PURGED_SORT: Record<string, string> = {
  label: 'd.label',
  documentType: 'dt.label',
  documentDate: 'd.document_date',
};

/**
 * Écrans « DUA Expirés » et « Documents Épurés » (Docu-Archives §1 et §2).
 *
 * Le calcul d'échéance est fait EN SQL et non en TypeScript : sur une archive de plusieurs
 * centaines de milliers de documents, filtrer et paginer côté application supposerait de tout
 * charger. `make_interval(months => …)` reproduit exactement l'arithmétique de `addMonths()`
 * (domain/dua.ts), écrêtage de fin de mois compris — les deux sont testés sur les mêmes cas.
 *
 * Priorité des règles, comme dans le source : le cycle de vie propre au DOCUMENT
 * (`document_life_cycle`, saisi à la main) l'emporte sur la règle de son TYPE
 * (`document_type_life_cycle`). Un document dont ni l'un ni l'autre n'existe n'a pas d'échéance :
 * il n'apparaît pas — on ne va pas proposer d'épurer ce qu'aucune règle ne régit.
 */
@Injectable()
export class ArchivesComplianceService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Expression des échéances, partagée par le comptage et la page de résultats pour qu'ils ne
   * puissent pas diverger. `created_at` est ramené à une date civile dans le fuseau de la base
   * (`::date`), cohérent avec `lifeCycleStartDate()` qui fait de même côté TypeScript.
   */
  private dueSelect(): Prisma.Sql {
    return Prisma.sql`
    COALESCE(d.document_date, d.created_at::date) AS start_date,
    COALESCE(
      dlc.usefulness_lifespan,
      (COALESCE(d.document_date, d.created_at::date) + make_interval(months => dtlc.usefulness_lifespan))::date
    ) AS usefulness_due,
    COALESCE(
      dlc.compliance_lifespan,
      (COALESCE(d.document_date, d.created_at::date) + make_interval(months => dtlc.compliance_lifespan))::date
    ) AS compliance_due,
    COALESCE(ff_doc.label, ff_type.label) AS final_fate_name,
    COALESCE(dm_doc.label, dm_type.label) AS destruction_mode_name
  `;
  }

  /**
   * Jointures de lecture. Chaque table tenant reçoit sa condition de tenant, dans la jointure
   * elle-même : le filtre dépend du contexte d'exécution, ce fragment est donc reconstruit à
   * chaque requête et jamais mis en cache.
   */
  private joins(): Prisma.Sql {
    return Prisma.sql`
    FROM document d
    LEFT JOIN document_type dt ON dt.document_type_id = d.document_type_id AND ${sqlTenantFilter('dt')}
    LEFT JOIN dossier dos ON dos.dossier_id = d.dossier_id AND ${sqlTenantFilter('dos')}
    LEFT JOIN document_life_cycle dlc ON dlc.document_id = d.document_id AND ${sqlTenantFilter('dlc')}
    LEFT JOIN document_type_life_cycle dtlc ON dtlc.document_type_id = d.document_type_id AND ${sqlTenantFilter('dtlc')}
    LEFT JOIN final_fate ff_doc ON ff_doc.final_fate_id = dlc.final_fate_id AND ${sqlTenantFilter('ff_doc')}
    LEFT JOIN final_fate ff_type ON ff_type.final_fate_id = dtlc.final_fate_id AND ${sqlTenantFilter('ff_type')}
    LEFT JOIN destruction_mode dm_doc ON dm_doc.destruction_mode_id = dlc.destruction_mode_id AND ${sqlTenantFilter('dm_doc')}
    LEFT JOIN destruction_mode dm_type ON dm_type.destruction_mode_id = dtlc.destruction_mode_id AND ${sqlTenantFilter('dm_type')}
  `;
  }

  /** Recherche plein-texte simple sur le libellé, la cote et le type — comme le `search` du source. */
  private searchClause(search?: string): Prisma.Sql {
    if (!search?.trim()) return Prisma.empty;
    const like = `%${search.trim()}%`;
    return Prisma.sql`AND (d.label ILIKE ${like} OR d.cote ILIKE ${like} OR dt.label ILIKE ${like})`;
  }

  private orderBy(map: Record<string, string>, sorting: string, direction: 'asc' | 'desc'): Prisma.Sql {
    const column = map[sorting] ?? Object.values(map)[0];
    // `direction` vient d'un enum zod : les deux seules valeurs possibles sont sûres.
    return Prisma.raw(`ORDER BY ${column} ${direction === 'desc' ? 'DESC' : 'ASC'} NULLS LAST, d.document_id ASC`);
  }

  /**
   * Documents dont la DUA est arrivée à échéance et qui ne sont pas déjà épurés.
   * `monthsAhead` ouvre une fenêtre d'anticipation (0 = strictement échu).
   */
  async listExpired(query: ExpiredQueryDto): Promise<ComplianceResult> {
    const cutoff = toIsoDate(expiryCutoff(new Date(), query.monthsAhead));
    const where = Prisma.sql`
      WHERE ${sqlTenantFilter('d')}
        AND d.document_state <> ${DocumentState.Epure}
        AND (dlc.document_life_cycle_id IS NOT NULL OR dtlc.document_type_life_cycle_id IS NOT NULL)
        AND COALESCE(
              dlc.usefulness_lifespan,
              (COALESCE(d.document_date, d.created_at::date) + make_interval(months => dtlc.usefulness_lifespan))::date
            ) <= ${cutoff}::date
        ${this.searchClause(query.search)}
    `;
    return this.paginate(where, EXPIRED_SORT, query, cutoff);
  }

  /** Documents déjà épurés (état « Épuré »), pour consultation. */
  async listPurged(query: PurgedQueryDto): Promise<ComplianceResult> {
    const where = Prisma.sql`
      WHERE ${sqlTenantFilter('d')}
        AND d.document_state = ${DocumentState.Epure}
        ${this.searchClause(query.search)}
    `;
    return this.paginate(where, PURGED_SORT, query, toIsoDate(new Date()));
  }

  private async paginate(
    where: Prisma.Sql,
    sortMap: Record<string, string>,
    query: { page: number; pageSize: number; sorting: string; sortDirection: 'asc' | 'desc' },
    cutoff: string,
  ): Promise<ComplianceResult> {
    const [{ total }] = await this.prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total ${this.joins()} ${where}
    `);

    const rows = await this.prisma.$queryRaw<
      Array<{
        document_id: number;
        label: string;
        cote: string | null;
        document_date: Date | null;
        document_state: number;
        document_type_name: string | null;
        dossier_name: string | null;
        start_date: Date | null;
        usefulness_due: Date | null;
        compliance_due: Date | null;
        final_fate_name: string | null;
        destruction_mode_name: string | null;
      }>
    >(Prisma.sql`
      SELECT
        d.document_id, d.label, d.cote, d.document_date, d.document_state,
        dt.label AS document_type_name,
        dos.label AS dossier_name,
        ${this.dueSelect()}
      ${this.joins()}
      ${where}
      ${this.orderBy(sortMap, query.sorting, query.sortDirection)}
      LIMIT ${query.pageSize} OFFSET ${(query.page - 1) * query.pageSize}
    `);

    return {
      total: Number(total),
      page: query.page,
      pageSize: query.pageSize,
      cutoff,
      rows: rows.map((r) => ({
        documentId: r.document_id,
        label: r.label,
        cote: r.cote,
        documentDate: r.document_date ? toIsoDate(r.document_date) : null,
        documentTypeName: r.document_type_name,
        dossierName: r.dossier_name,
        finalFateName: r.final_fate_name,
        destructionModeName: r.destruction_mode_name,
        startDate: r.start_date ? toIsoDate(r.start_date) : null,
        usefulnessLifespan: r.usefulness_due ? toIsoDate(r.usefulness_due) : null,
        complianceLifespan: r.compliance_due ? toIsoDate(r.compliance_due) : null,
        documentState: r.document_state,
      })),
    };
  }

  /**
   * Épuration : bascule les documents sélectionnés à l'état « Épuré ».
   *
   * Écart assumé avec le source, qui posait l'état sans autre contrôle : un document ENCORE PRÊTÉ
   * n'est pas épuré. Le déclarer épuré pendant qu'un agent le détient rendrait les deux écrans
   * incohérents (« communiqué » d'un côté, « épuré » de l'autre) et ferait disparaître une
   * communication en cours. Les documents concernés sont renvoyés à l'écran, qui les signale.
   *
   * Le binaire disque n'est PAS supprimé : « épuré » est un état fonctionnel, la destruction
   * physique relève du mode de destruction et reste une opération séparée.
   */
  async purge(documentIds: number[]) {
    const stillLent = await this.prisma.lendingDocumentDetail.findMany({
      where: { documentId: { in: documentIds }, returnedDate: null },
      select: { documentId: true, document: { select: { label: true } } },
    });
    const blocked = new Map(stillLent.map((l) => [l.documentId, l.document.label]));
    const eligible = documentIds.filter((id) => !blocked.has(id));

    const { count } = eligible.length
      ? await this.prisma.document.updateMany({
          where: { documentId: { in: eligible }, documentState: { not: DocumentState.Epure } },
          data: { documentState: DocumentState.Epure },
        })
      : { count: 0 };

    return {
      purged: count,
      blocked: [...blocked.entries()].map(([documentId, label]) => ({ documentId, label })),
    };
  }
}
