// Docu-Flow, socle multi-tenant : briques communes aux planificateurs de workflow (minuteries et balayages) ; l'état
// d'un tenant (`isTenantActive`, `lockActiveTenant`) sert aussi aux rappels de courrier.
//
//  - cadrage d'un tick : un job porte `tenantId` (traité pour CE tenant seulement) ou n'en porte pas (tick global :
//    chaque tenant ACTIF est traité séquentiellement dans son propre contexte, la liste étant relue à chaque tick et
//    l'état de chaque tenant relu quand vient son tour) ;
//  - suspension : un tenant suspendu n'est jamais traité ; les périodes de suspension passées sont relues dans
//    l'historique de la plateforme pour repérer ce qui est arrivé à terme PENDANT la suspension ;
//  - notification groupée des responsables (administrateurs du tenant).
// Journalisation : identifiants et compteurs uniquement, jamais de donnée métier.
import { currentTenantId, runAsPlatform, runAsTenant, sqlTenantFilter } from '@archivage/db';
import { createMailTranslator } from '@archivage/mailer';
import { Prisma, type PrismaClient } from '@prisma/client';
import { normalizeMailLocale } from '../i18n';
import { WF_SUSPENSION_MESSAGES, WF_SUSPENSION_NOTICE_KEY } from './workflow-suspension.messages';

export interface TickLog {
  info(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

/** Job refusé : la donnée du job nomme un tenant invalide. */
export class TenantJobRefusedError extends Error {
  readonly code = 'TENANT_JOB_REFUSED';
  constructor() {
    super('Job refusé : tenantId invalide (entier strictement positif attendu).');
    this.name = 'TenantJobRefusedError';
  }
}

/**
 * `undefined` = tick global (aucun tenant dans la donnée du job) ; sinon le tenant ciblé.
 * Toute valeur présente mais invalide (0, négatif, texte, null...) est REFUSÉE : jamais de repli sur le global.
 */
export function parseTickTenantId(data: unknown): number | undefined {
  if (data === undefined || data === null) return undefined;
  if (typeof data !== 'object' || Array.isArray(data)) throw new TenantJobRefusedError();
  const raw = (data as { tenantId?: unknown }).tenantId;
  if (raw === undefined) return undefined;
  if (typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw <= 0) {
    throw new TenantJobRefusedError();
  }
  return raw;
}

/** Tenants ACTIFS (non suspendus), relus à chaque appel. */
export async function listActiveTenantIds(prisma: PrismaClient): Promise<number[]> {
  const rows = await runAsPlatform(() =>
    prisma.tenant.findMany({
      where: { status: 'active' },
      select: { tenantId: true },
      orderBy: { tenantId: 'asc' },
    }),
  );
  return rows.map((r) => r.tenantId);
}

export async function isTenantActive(prisma: PrismaClient, tenantId: number): Promise<boolean> {
  const row = await runAsPlatform(() =>
    prisma.tenant.findFirst({ where: { tenantId, status: 'active' }, select: { tenantId: true } }),
  );
  return row !== null;
}

/**
 * Verrouille le tenant courant jusqu'à la fin de la transaction et dit s'il est actif. `FOR SHARE` s'oppose au
 * `FOR UPDATE` de la suspension et de la réactivation (api), pas aux autres traitements du tenant.
 */
export async function lockActiveTenant(tx: Pick<Prisma.TransactionClient, '$queryRaw'>): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ status: string }>>(Prisma.sql`
    SELECT "status" FROM "tenant" WHERE ${sqlTenantFilter()} FOR SHARE
  `);
  return rows[0]?.status === 'active';
}

export interface TenantTickSummary {
  /** Tenants traités avec succès. */
  tenants: number;
  /** Tenants ignorés (non actifs, ou suspendus avant que vienne leur tour). */
  skipped: number;
  /** Tenants en échec (tick global : l'échec n'arrête pas les autres). */
  failed: number;
}

/**
 * Cadre un tick. Avec `tenantId` dans la donnée : ce tenant seulement, relu (rien n'est fait s'il n'est plus actif,
 * y compris pour un job mis en attente avant la suspension) ; une erreur remonte au job. Sans : chaque tenant actif,
 * séquentiellement, dans son propre `runAsTenant`, avec un try/catch par tenant. Un passage peut durer plusieurs
 * secondes : l'état est relu juste avant de traiter chaque tenant. Cette relecture évite du travail inutile ; un
 * traitement irréversible vérifie en plus l'état sous verrou, dans sa propre transaction.
 */
export async function runTickForTenants<R>(
  prisma: PrismaClient,
  data: unknown,
  run: (tenantId: number) => Promise<R>,
  log: TickLog,
): Promise<{ results: R[]; summary: TenantTickSummary }> {
  const summary: TenantTickSummary = { tenants: 0, skipped: 0, failed: 0 };
  const results: R[] = [];
  const targeted = parseTickTenantId(data);
  if (targeted !== undefined) {
    if (!(await isTenantActive(prisma, targeted))) {
      summary.skipped = 1;
      return { results, summary };
    }
    results.push(await runAsTenant(targeted, () => run(targeted)));
    summary.tenants = 1;
    return { results, summary };
  }
  for (const tenantId of await listActiveTenantIds(prisma)) {
    try {
      if (!(await isTenantActive(prisma, tenantId))) {
        summary.skipped += 1;
        continue;
      }
      results.push(await runAsTenant(tenantId, () => run(tenantId)));
      summary.tenants += 1;
    } catch (err) {
      summary.failed += 1;
      log.error(
        { tenantId, err: err instanceof Error ? err.name : 'UnknownError' },
        'tick de workflow : tenant en échec (les autres tenants continuent)',
      );
    }
  }
  return { results, summary };
}

// ---------------------------------------------------------------------------
// Périodes de suspension
// ---------------------------------------------------------------------------

/** Période [from, to], bornes COMPRISES, pendant laquelle le tenant a pu être suspendu (voir `SUSPENSION_END_MARGIN_MS`). */
export interface SuspensionWindow {
  from: Date;
  to: Date;
}

/**
 * Marge ajoutée à la fin d'une période. L'historique et les échéances sont enregistrés à la seconde la plus proche, et
 * la réactivation prend effet un peu après la date qu'elle porte (validation de la transaction). Une échéance
 * enregistrée à la seconde qui suit la fin peut donc être tombée pendant la suspension : dans le doute, elle en fait partie.
 */
export const SUSPENSION_END_MARGIN_MS = 1000;

/**
 * Périodes de suspension TERMINÉES du tenant courant, lues dans `tenant_suspension` (`action` = `suspend` puis
 * `reactivate`). Une suspension encore ouverte n'en fait pas partie (le tenant n'est alors pas traité).
 * L'ordre est celui d'ÉCRITURE (les bascules d'un tenant sont sérialisées par son verrou) : les dates, arrondies et
 * posées par des serveurs différents, peuvent être égales ou inversées ; la période couvre alors les deux dates.
 */
export async function loadSuspensionWindows(
  prisma: Pick<PrismaClient, 'tenantSuspension'>,
): Promise<SuspensionWindow[]> {
  const tenantId = currentTenantId();
  const rows = await runAsPlatform(() =>
    prisma.tenantSuspension.findMany({
      where: { tenantId },
      orderBy: { tenantSuspensionId: 'asc' },
      select: { action: true, createdAt: true },
    }),
  );
  const windows: SuspensionWindow[] = [];
  let openedAt: Date | null = null;
  for (const row of rows) {
    if (row.action === 'suspend') {
      openedAt ??= row.createdAt;
    } else if (row.action === 'reactivate' && openedAt) {
      const [a, b] = [openedAt.getTime(), row.createdAt.getTime()];
      windows.push({ from: new Date(Math.min(a, b)), to: new Date(Math.max(a, b) + SUSPENSION_END_MARGIN_MS) });
      openedAt = null;
    }
  }
  return windows;
}

/** `from <= date <= to` pour l'une des périodes. */
export function dateInWindows(date: Date, windows: readonly SuspensionWindow[]): boolean {
  const t = date.getTime();
  return windows.some((w) => t >= w.from.getTime() && t <= w.to.getTime());
}

// ---------------------------------------------------------------------------
// Notification des responsables
// ---------------------------------------------------------------------------

const MAX_ADMIN_RECIPIENTS = 50;

/** Notification prête à écrire (même forme que les notifications de minuterie). */
export interface AdminNotificationRow {
  recipientUserGroupId: number;
  message: string;
  targetType: string;
  targetId: number | null;
}

/**
 * Notifications à écrire pour les administrateurs actifs du tenant courant : UNE par responsable (dans sa langue),
 * groupée pour tout le tenant. L'appelant l'écrit une seule fois, juste après le marquage.
 */
export async function adminNotificationRows(
  prisma: PrismaClient,
  count: number,
): Promise<AdminNotificationRow[]> {
  const admins = await prisma.appUserGroup.findMany({
    where: { user: { isAdmin: true, isDisabled: false } },
    select: { userGroupId: true, user: { select: { locale: true } } },
    distinct: ['userId'],
    orderBy: { userGroupId: 'asc' },
    take: MAX_ADMIN_RECIPIENTS,
  });
  return admins.map((a) => ({
    recipientUserGroupId: a.userGroupId,
    message: createMailTranslator(
      normalizeMailLocale(a.user.locale),
      WF_SUSPENSION_MESSAGES,
    )(WF_SUSPENSION_NOTICE_KEY, { count }),
    targetType: 'workflow_suspension_catchup',
    targetId: null,
  }));
}
