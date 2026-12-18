// Intégration de la couche plateforme (lot B) sur une base PostgreSQL JETABLE et MIGRÉE : services
// instanciés à la main avec le vrai client cloisonné, un faux canal d'envoi, et `runAsPlatform`
// pour l'exploitant. Prouve ce que les tests unitaires (faux clients) ne peuvent pas prouver :
// contraintes et déclencheurs réels, atomicité des transactions, verrous consultatifs, lectures
// étroites sur le vrai schéma.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont supprimées
// en fin de suite. À lancer en série (`--runInBand`).
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { HttpException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import {
  PrismaClient,
  readMembershipsForAuth,
  readTenantAdmins,
  readTenantUsageCounters,
  runAsPlatform,
  runAsTenant,
  TenantViolationError,
} from '@archivage/db';
import { AuditService } from '../audit/audit.service';
import { asAuthClient } from '../auth/auth-db';
import { AuthAccessService } from '../auth/auth-access.service';
import { invalidateAuthCache } from '../auth/auth-cache';
import type { AuthUser } from '../auth/auth.types';
import { hashScanAgentKey } from '../auth/scan-agent-key';
import { normalizeFolderRoot } from '../connector-roots/connector-root-path';
import { CONNECTOR_ROOT_REALPATH, ConnectorRootsService } from '../connector-roots/connector-roots.service';
import { hashSecureToken } from '../account/secure-token';
import { TenantAdminInvitationAdapter } from '../invitations/tenant-admin-invitation.adapter';
import type { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { ASSIGNABLE_MENU_KEYS } from '../roles/menu-catalog';
import { ScanAgentKeysService } from '../scan-agent-keys/scan-agent-keys.service';
import { updateOperatorAiSettingsSchema } from '../tenant-ai/tenant-ai-operator.dto';
import { TenantAiOperatorService } from '../tenant-ai/tenant-ai-operator.service';
import { updateTenantProfileSchema } from '../tenants/profile/tenant-profile.dto';
import { TenantProfileService } from '../tenants/profile/tenant-profile.service';
import { createTenantSchema } from '../tenants/provisioning/create-tenant.dto';
import { TenantProvisioningService } from '../tenants/provisioning/tenant-provisioning.service';
import { STARTER_ADMIN_ROLE_NAME, STARTER_FILE_TYPES } from '../tenants/provisioning/tenant-starter-pack';
import { TenantLifecycleService } from '../tenants/tenant-lifecycle.service';
import { TenantStateService } from '../tenants/tenant-state.service';
import { TenantsService } from '../tenants/tenants.service';
import type { TenantAdminInvitationPort } from '../tenants/tenants.contracts';
import { OperatorsService } from './operators.service';
import type { OperatorActor } from './platform-actor';
import { PlatformAuditService } from './platform-audit.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Couche plateforme — intégration PostgreSQL'
  : 'Couche plateforme — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `lotb-${Date.now().toString(36)}`;

/** Faux canal d'envoi : garde les messages en mémoire (le jeton en clair n'existe que dans le lien). */
class RecordingEmail {
  readonly sent: Array<{ to: string; link?: string }> = [];
  async send(input: { to: string; link?: string }): Promise<boolean> {
    this.sent.push({ to: input.to, link: input.link });
    return true;
  }
  /** Jeton en clair du dernier message envoyé à cette adresse. */
  tokenFor(to: string): string | undefined {
    const mail = this.sent.filter((m) => m.to === to).at(-1);
    return mail?.link ? new URL(mail.link, 'http://x.test').searchParams.get('token') ?? undefined : undefined;
  }
}

const config = (values: Record<string, string | undefined>): ConfigService =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

function responseOf(error: unknown): { code?: string; issues?: Array<{ field?: string; code?: string }> } {
  if (error instanceof HttpException) {
    const body = error.getResponse();
    return typeof body === 'object' && body !== null ? (body as { code?: string; issues?: [] }) : {};
  }
  return {};
}

/** JSON lisible des lignes (les identifiants BigInt du journal deviennent des textes). */
const json = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) => (typeof v === 'bigint' ? v.toString() : v));

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Un refus était attendu');
}

suite(title, () => {
  let prisma: PrismaService;
  let raw: PrismaClient;
  let mailer: RecordingEmail;
  let audit: PlatformAuditService;
  let adapter: TenantAdminInvitationAdapter;
  let provisioning: TenantProvisioningService;
  let lifecycle: TenantLifecycleService;
  let tenants: TenantsService;
  let operator: OperatorActor;
  let operatorAccountId: number;
  const disabledForTest: number[] = [];
  let counter = 0;

  const count = async (table: string): Promise<number> => {
    const rows = await raw.$queryRawUnsafe<Array<{ n: number }>>(`SELECT count(*)::int AS n FROM "${table}"`);
    return rows[0]!.n;
  };

  const countWhere = async (table: string, column: string, value: number): Promise<number> => {
    const rows = await raw.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM "${table}" WHERE "${column}" = $1`,
      value,
    );
    return rows[0]!.n;
  };

  /** Ouvre un tenant par le vrai service ; chaque appel porte des noms uniques. */
  const open = (mode: 'invitation' | 'direct', label: string, port?: TenantAdminInvitationPort) => {
    counter += 1;
    const slug = `${TAG}-${label}-${counter}`;
    const dto = createTenantSchema.parse({
      name: `${TAG} ${label} ${counter}`,
      slug,
      firstAdmin:
        mode === 'invitation'
          ? { mode, name: 'Premier Admin', email: `${slug}@exemple.test` }
          : { mode, login: `${slug}-admin`, firstName: 'Premier', lastName: 'Admin' },
    });
    const service = port ? new TenantProvisioningService(prisma, audit, port) : provisioning;
    return { dto, slug, create: () => service.create(dto, operator) };
  };

  const userOf = (tenantId: number, userId: number): AuthUser => ({
    userId,
    username: `u${userId}`,
    isAdmin: true,
    userGroupId: null,
    tenantId,
    tokenType: 'tenant',
  });

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = new PrismaService({ datasourceUrl: url });
    raw = new PrismaClient({ datasourceUrl: url });
    mailer = new RecordingEmail();
    audit = new PlatformAuditService(prisma);
    adapter = new TenantAdminInvitationAdapter(prisma, mailer as unknown as EmailService);
    provisioning = new TenantProvisioningService(prisma, audit, adapter);
    lifecycle = new TenantLifecycleService(prisma, audit);
    tenants = new TenantsService(prisma, audit);

    // Exploitant auteur des actions de la suite (compte créé directement : l'auteur d'une trace doit exister).
    const account = await runAsPlatform(() =>
      prisma.account.create({
        data: {
          login: `${TAG}-op0`,
          firstName: 'Exploitant',
          lastName: 'Zéro',
          passwordHash: fakeBcryptHash(),
          isOperator: true,
        },
        select: { accountId: true },
      }),
    );
    operatorAccountId = account.accountId;
    operator = { accountId: operatorAccountId, label: `${TAG}-op0` };
  });

  afterAll(async () => {
    if (!raw) return;
    try {
      const tenantRows = await raw.$queryRawUnsafe<Array<{ tenant_id: number }>>(
        `SELECT tenant_id FROM tenant WHERE slug LIKE $1`,
        `${TAG}%`,
      );
      const tenantIds = tenantRows.map((r) => r.tenant_id);
      const accountRows = await raw.$queryRawUnsafe<Array<{ account_id: number }>>(
        `SELECT account_id FROM account WHERE login LIKE $1`,
        `${TAG}%`,
      );
      const accountIds = accountRows.map((r) => r.account_id);
      const tables = await raw.$queryRawUnsafe<Array<{ table_name: string }>>(
        `SELECT table_name FROM information_schema.columns
          WHERE table_schema = 'public' AND column_name = 'tenant_id' AND table_name <> 'tenant'`,
      );
      await raw.$transaction(
        async (tx) => {
          // Suppression d'une base jetable : on suspend contraintes et déclencheurs (dont le journal en ajout seul).
          await tx.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`);
          for (const { table_name } of tables) {
            await tx.$executeRawUnsafe(`DELETE FROM "${table_name}" WHERE tenant_id = ANY($1::int[])`, tenantIds);
          }
          await tx.$executeRawUnsafe(
            `DELETE FROM platform_audit WHERE actor_account_id = ANY($1::int[])`,
            accountIds,
          );
          await tx.$executeRawUnsafe(`DELETE FROM account_token WHERE account_id = ANY($1::int[])`, accountIds);
          await tx.$executeRawUnsafe(`DELETE FROM account WHERE account_id = ANY($1::int[])`, accountIds);
          await tx.$executeRawUnsafe(`DELETE FROM tenant WHERE tenant_id = ANY($1::int[])`, tenantIds);
          if (disabledForTest.length > 0) {
            await tx.$executeRawUnsafe(
              `UPDATE account SET is_disabled = false WHERE account_id = ANY($1::int[])`,
              disabledForTest,
            );
          }
        },
        { timeout: 60_000 },
      );
    } finally {
      await raw.$disconnect();
      await prisma.$disconnect();
    }
  });

  // --- 1. Ouverture d'un tenant (invitation) -----------------------------------------------------

  it('1. ouvre un tenant en mode invitation : jeu de départ complet, invitation à empreinte seule, trace, aucune démo', async () => {
    mailer.sent.length = 0;
    const { create, slug } = open('invitation', 'inv');
    const result = await create();

    expect(result.replayed).toBe(false);
    expect(result.status).toBe('active');
    expect(result.firstAdmin).toMatchObject({ mode: 'invitation', deliveryStatus: 'sent' });
    const tenantId = result.tenantId;

    const row = await runAsPlatform(() => prisma.tenant.findUnique({ where: { tenantId } }));
    expect(row).toMatchObject({ slug, status: 'active' });

    const starter = await runAsTenant(tenantId, async () => {
      const role = await prisma.role.findFirstOrThrow({ where: { name: STARTER_ADMIN_ROLE_NAME } });
      return {
        role,
        menus: await prisma.roleMenuPermission.findMany({ where: { roleId: role.roleId }, select: { menuKey: true } }),
        groups: await prisma.appGroup.count(),
        fileTypes: await prisma.fileType.findMany({ select: { extension: true } }),
        inputation: await prisma.mailInputationType.count(),
        entityTypes: await prisma.externalEntityType.count(),
        destruction: await prisma.destructionMode.count(),
        fates: await prisma.finalFate.count(),
        motives: await prisma.lendingMotive.count(),
        ai: await prisma.gedAiSetting.findMany(),
        templates: await prisma.emailTemplateSetting.count(),
        budgets: await prisma.wfBudget.count(),
        documents: await prisma.document.count(),
        users: await prisma.appUser.count(),
        roles: await prisma.role.count(),
      };
    });
    expect(starter.role.isSystem).toBe(true);
    expect(starter.menus.map((m) => m.menuKey).sort()).toEqual([...ASSIGNABLE_MENU_KEYS].sort());
    expect(starter.groups).toBe(1);
    expect(starter.fileTypes.map((f) => f.extension).sort()).toEqual(STARTER_FILE_TYPES.map((f) => f.extension).sort());
    expect(starter.inputation).toBeGreaterThan(0);
    expect(starter.entityTypes).toBe(1);
    expect(starter.destruction).toBeGreaterThan(0);
    expect(starter.fates).toBeGreaterThan(0);
    expect(starter.motives).toBeGreaterThan(0);
    expect(starter.ai).toHaveLength(1);
    expect(starter.ai[0]).toMatchObject({ mode: 0, maskingEnabled: true });
    expect(starter.templates).toBe(1);
    expect(starter.budgets).toBe(1);
    // Aucune donnée de démonstration ni collaborateur : un seul rôle, aucun document, aucun compte.
    expect(starter.roles).toBe(1);
    expect(starter.documents).toBe(0);
    expect(starter.users).toBe(0);

    // Invitation : en attente, empreinte seule (celle du jeton envoyé), jamais le jeton lui-même.
    const invitations = await runAsPlatform(() => prisma.tenantInvitation.findMany({ where: { tenantId } }));
    expect(invitations).toHaveLength(1);
    const invitation = invitations[0]!;
    expect(invitation).toMatchObject({ status: 'pending', kind: 'member', isAdmin: true, roleId: starter.role.roleId });
    const sentToken = mailer.tokenFor(`${slug}@exemple.test`);
    expect(sentToken).toBeDefined();
    expect(invitation.tokenHash).toBe(hashSecureToken(sentToken!));
    expect(invitation.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(invitation)).not.toContain(sentToken!);

    // Trace dans le journal, sans jeton.
    const trail = await runAsPlatform(() =>
      prisma.platformAudit.findMany({ where: { tenantId, action: 'tenant.create' } }),
    );
    expect(trail).toHaveLength(1);
    expect(trail[0]).toMatchObject({ actorAccountId: operatorAccountId, objectType: 'tenant' });
    expect(JSON.stringify(trail[0]?.details)).not.toContain(sentToken!);
  });

  // --- 2. Atomicité, idempotence, conflits --------------------------------------------------------

  it('2a. une erreur après le jeu de départ ne laisse aucune ligne', async () => {
    const failing: TenantAdminInvitationPort = {
      prepare: async () => {
        throw new Error('échec forcé après le jeu de départ');
      },
      resend: async () => {
        throw new Error('non utilisé');
      },
      revoke: async () => {
        throw new Error('non utilisé');
      },
      createDirectAdmin: async () => {
        throw new Error('non utilisé');
      },
    };
    const tables = [
      'tenant',
      'role',
      'role_menu_permission',
      'app_group',
      'file_type',
      'ged_ai_setting',
      'email_template_setting',
      'wf_budget',
      'tenant_invitation',
      'platform_audit',
    ];
    const before: Record<string, number> = {};
    for (const table of tables) before[table] = await count(table);

    const attempt = open('invitation', 'rollback', failing);
    await expect(attempt.create()).rejects.toThrow('échec forcé');

    for (const table of tables) expect({ table, n: await count(table) }).toEqual({ table, n: before[table] });
    const left = await raw.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM tenant WHERE slug = $1`,
      attempt.slug,
    );
    expect(left[0]!.n).toBe(0);
  });

  it('2b. un rejeu identique ne crée qu’un tenant', async () => {
    const attempt = open('invitation', 'replay');
    const first = await attempt.create();
    const second = await attempt.create();
    expect(first.replayed).toBe(false);
    expect(second).toMatchObject({ replayed: true, tenantId: first.tenantId });
    expect(second.firstAdmin).toBeUndefined();
    const rows = await raw.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM tenant WHERE slug = $1`,
      attempt.slug,
    );
    expect(rows[0]!.n).toBe(1);
  });

  it('2c. deux créations simultanées identiques ne créent qu’un tenant', async () => {
    const attempt = open('invitation', 'race');
    const [a, b] = await Promise.all([attempt.create(), attempt.create()]);
    expect(a.tenantId).toBe(b.tenantId);
    expect([a.replayed, b.replayed].filter((r) => !r)).toHaveLength(1);
    const rows = await raw.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM tenant WHERE slug = $1`,
      attempt.slug,
    );
    expect(rows[0]!.n).toBe(1);
    expect(await countWhere('role', 'tenant_id', a.tenantId)).toBe(1);
    expect(await countWhere('tenant_invitation', 'tenant_id', a.tenantId)).toBe(1);
    expect(await countWhere('platform_audit', 'tenant_id', a.tenantId)).toBe(1);
  });

  it('2d. nom pris (casse différente) et identifiant court pris : refus avec la cause exacte', async () => {
    const base = open('invitation', 'taken');
    await base.create();

    const sameNameOtherCase = createTenantSchema.parse({
      name: base.dto.name.toUpperCase(),
      slug: `${base.slug}-bis`,
      firstAdmin: { mode: 'invitation', name: 'Autre', email: `${base.slug}-bis@exemple.test` },
    });
    const nameError = await failureOf(provisioning.create(sameNameOtherCase, operator));
    expect(responseOf(nameError).code).toBe('TENANT_NAME_TAKEN');
    expect(responseOf(nameError).issues).toEqual([{ field: 'name', code: 'TENANT_NAME_TAKEN' }]);

    const sameSlug = createTenantSchema.parse({
      name: `${base.dto.name} différent`,
      slug: base.slug,
      firstAdmin: { mode: 'invitation', name: 'Autre', email: `${base.slug}-ter@exemple.test` },
    });
    const slugError = await failureOf(provisioning.create(sameSlug, operator));
    expect(responseOf(slugError).code).toBe('TENANT_SLUG_TAKEN');
    expect(responseOf(slugError).issues).toEqual([{ field: 'slug', code: 'TENANT_SLUG_TAKEN' }]);
  });

  // --- 3. Mode direct ----------------------------------------------------------------------------

  it('3. mode direct : compte, appartenance et groupe créés, déclencheurs satisfaits, mot de passe provisoire valable', async () => {
    const { create, slug } = open('direct', 'dir');
    const result = await create();
    if (result.firstAdmin?.mode !== 'direct') throw new Error('mode direct attendu');
    const { provisionalPassword, login, userId } = result.firstAdmin;
    expect(login).toBe(`${slug}-admin`);

    const account = await runAsPlatform(() => prisma.account.findUniqueOrThrow({ where: { login } }));
    expect(account.mustChangePwd).toBe(true);
    expect(account.isOperator).toBe(false);
    expect(await bcrypt.compare(provisionalPassword, account.passwordHash ?? '')).toBe(true);

    const membership = await runAsTenant(result.tenantId, () =>
      prisma.appUser.findUniqueOrThrow({ where: { userId } }),
    );
    expect(membership).toMatchObject({ accountId: account.accountId, isAdmin: true, mustChangePwd: true });
    expect(membership.roleId).not.toBeNull();
    const groups = await runAsTenant(result.tenantId, () => prisma.appUserGroup.findMany({ where: { userId } }));
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ isDefault: true });

    // Chemin d'authentification : l'appartenance se retrouve depuis le compte (connexion possible).
    const memberships = await runAsPlatform(() => readMembershipsForAuth(asAuthClient(prisma), account.accountId));
    expect(memberships.map((m) => m.userId)).toEqual([userId]);

    // Aucune trace ne contient le mot de passe provisoire.
    const trail = await runAsPlatform(() =>
      prisma.platformAudit.findMany({ where: { tenantId: result.tenantId } }),
    );
    expect(json(trail)).not.toContain(provisionalPassword);
    const dump = await raw.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM app_user WHERE password_hash = $1`,
      provisionalPassword,
    );
    expect(dump[0]!.n).toBe(0);

    // Un identifiant déjà pris est refusé avec sa cause.
    const clash = createTenantSchema.parse({
      name: `${TAG} dir clash`,
      slug: `${slug}-clash`,
      firstAdmin: { mode: 'direct', login, firstName: 'Autre', lastName: 'Personne' },
    });
    expect(responseOf(await failureOf(provisioning.create(clash, operator))).code).toBe('ADMIN_LOGIN_TAKEN');
  });

  // --- 4. Cycle de vie ---------------------------------------------------------------------------

  it('4. suspension, réactivation, double suspension simultanée, tenants actifs', async () => {
    const created = await open('invitation', 'life').create();
    const { tenantId } = created;
    const events: string[] = [];
    lifecycle.registerListener({
      onSuspended: (e) => void (e.tenantId === tenantId && events.push('suspended')),
      onReactivated: (e) => void (e.tenantId === tenantId && events.push('reactivated')),
    });
    const state = new TenantStateService(prisma);

    const suspended = await lifecycle.suspend(tenantId, 'impayé', operator);
    expect(suspended).toMatchObject({ status: 'suspended', changed: true });
    expect((await runAsPlatform(() => prisma.tenant.findUniqueOrThrow({ where: { tenantId } }))).status).toBe('suspended');
    expect(await state.listActiveTenantIds()).not.toContain(tenantId);
    expect(await state.isActive(tenantId)).toBe(false);

    const reactivated = await lifecycle.reactivate(tenantId, 'régularisé', operator);
    expect(reactivated).toMatchObject({ status: 'active', changed: true });
    expect(await state.listActiveTenantIds()).toContain(tenantId);
    expect(events).toEqual(['suspended', 'reactivated']);

    // Deux suspensions simultanées : une seule ligne d'historique, deux traces.
    const [x, y] = await Promise.all([
      lifecycle.suspend(tenantId, 'doublon un', operator),
      lifecycle.suspend(tenantId, 'doublon deux', operator),
    ]);
    expect([x.changed, y.changed].sort()).toEqual([false, true]);
    const history = await runAsPlatform(() =>
      prisma.tenantSuspension.findMany({ where: { tenantId }, orderBy: { tenantSuspensionId: 'asc' } }),
    );
    expect(history.map((h) => h.action)).toEqual(['suspend', 'reactivate', 'suspend']);
    const traces = await runAsPlatform(() =>
      prisma.platformAudit.findMany({ where: { tenantId, action: 'tenant.suspend' } }),
    );
    expect(traces).toHaveLength(3); // une suspension initiale + les deux demandes simultanées
    expect(await state.listActiveTenantIds()).not.toContain(tenantId);
    await expect(state.assertActive(tenantId)).rejects.toBeInstanceOf(HttpException);
  });

  // --- 5. Journal en ajout seul -----------------------------------------------------------------

  it('5. le journal de la plateforme refuse modification, suppression et vidage', async () => {
    await audit.record({ actorAccountId: operatorAccountId, action: 'test.append_only', objectType: 'test' });
    const row = await runAsPlatform(() =>
      prisma.platformAudit.findFirstOrThrow({ where: { action: 'test.append_only' }, orderBy: { auditId: 'desc' } }),
    );
    const id = row.auditId;
    await expect(raw.$executeRawUnsafe(`UPDATE platform_audit SET action = 'x' WHERE audit_id = $1`, id)).rejects.toThrow();
    await expect(raw.$executeRawUnsafe(`DELETE FROM platform_audit WHERE audit_id = $1`, id)).rejects.toThrow();
    await expect(raw.$executeRawUnsafe(`TRUNCATE platform_audit`)).rejects.toThrow();
    // L'extension refuse aussi, avant la base.
    await expect(
      runAsPlatform(() => prisma.platformAudit.update({ where: { auditId: id }, data: { action: 'x' } })),
    ).rejects.toBeInstanceOf(TenantViolationError);
    await expect(runAsPlatform(() => prisma.platformAudit.deleteMany({ where: { auditId: id } }))).rejects.toBeInstanceOf(
      TenantViolationError,
    );
    const still = await runAsPlatform(() => prisma.platformAudit.findUniqueOrThrow({ where: { auditId: id } }));
    expect(still.action).toBe('test.append_only');
  });

  // --- 6. Lectures étroites ---------------------------------------------------------------------

  it('6. compteurs et administrateurs : colonnes réelles, jamais les valeurs d’un autre tenant', async () => {
    const a = await open('direct', 'cnt-a').create();
    const b = await open('direct', 'cnt-b').create();
    const loginA = a.firstAdmin?.mode === 'direct' ? a.firstAdmin.login : '';
    const loginB = b.firstAdmin?.mode === 'direct' ? b.firstAdmin.login : '';

    const addContent = async (tenantId: number, documents: number, fileSizes: bigint[]) =>
      runAsTenant(tenantId, async () => {
        const type = await prisma.fileType.findFirstOrThrow({ select: { fileTypeId: true } });
        let first: number | undefined;
        for (let i = 0; i < documents; i += 1) {
          const doc = await prisma.document.create({ data: { label: `Doc ${TAG} ${i}` }, select: { documentId: true } });
          first ??= doc.documentId;
        }
        const version = await prisma.documentVersion.create({ data: { documentId: first! }, select: { documentVersionId: true } });
        for (const size of fileSizes) {
          await prisma.documentFile.create({
            data: { documentVersionId: version.documentVersionId, fileTypeId: type.fileTypeId, fileExtension: '.pdf', byteLength: size },
          });
        }
      });
    await addContent(a.tenantId, 2, [1000n]);
    await addContent(b.tenantId, 3, [500n, 700n]);

    const counters = await runAsPlatform(() => readTenantUsageCounters(prisma, [a.tenantId, b.tenantId]));
    expect(counters.get(a.tenantId)).toMatchObject({ activeMembers: 1, totalMembers: 1, documents: 2, files: 1, fileBytes: 1000 });
    expect(counters.get(b.tenantId)).toMatchObject({ activeMembers: 1, totalMembers: 1, documents: 3, files: 2, fileBytes: 1200 });
    const onlyA = await runAsPlatform(() => readTenantUsageCounters(prisma, [a.tenantId]));
    expect([...onlyA.keys()]).toEqual([a.tenantId]);

    const adminsA = await runAsPlatform(() => readTenantAdmins(prisma, a.tenantId));
    expect(adminsA).toHaveLength(1);
    expect(adminsA[0]).toMatchObject({ login: loginA, membershipDisabled: false, accountDisabled: false });
    expect(JSON.stringify(adminsA)).not.toContain(loginB);
    const adminsB = await runAsPlatform(() => readTenantAdmins(prisma, b.tenantId));
    expect(JSON.stringify(adminsB)).not.toContain(loginA);

    // Fiche complète de A.
    const fiche = await tenants.get(a.tenantId);
    expect(fiche).toMatchObject({
      tenantId: a.tenantId,
      status: 'active',
      counters: { activeMembers: 1, totalMembers: 1, documents: 2, files: 1, fileBytes: 1000 },
      pendingInvitations: [],
      suspensions: [],
      attention: { noLoginableAdmin: false, neverUsed: false },
    });
    expect(fiche.admins.map((x) => x.login)).toEqual([loginA]);
    expect(JSON.stringify(fiche)).not.toContain(loginB);

    // Fiche d'un tenant en invitation : l'invitation s'affiche sans empreinte, personne ne peut encore se connecter.
    const inv = await open('invitation', 'cnt-i').create();
    const ficheInv = await tenants.get(inv.tenantId);
    expect(ficheInv.pendingInvitations).toHaveLength(1);
    expect(Object.keys(ficheInv.pendingInvitations[0]!)).not.toContain('tokenHash');
    expect(ficheInv.attention).toEqual({ noLoginableAdmin: true, neverUsed: true });

    // Liste : filtre sur l'étiquette.
    const list = await runAsPlatform(() => tenants.list({ search: TAG, page: 1, pageSize: 100 }));
    expect(list.items.map((i) => i.tenantId)).toEqual(expect.arrayContaining([a.tenantId, b.tenantId, inv.tenantId]));
    await expect(tenants.get(2_000_000_000)).rejects.toBeInstanceOf(NotFoundException);
  });

  // --- 7. Exploitant sans accès au contenu -------------------------------------------------------

  it('7. en contexte plateforme, les modèles de contenu d’un tenant sont refusés', async () => {
    const reads: Array<[string, () => Promise<unknown>]> = [
      ['document', () => prisma.document.findMany()],
      ['appUser', () => prisma.appUser.findMany()],
      ['role', () => prisma.role.findMany()],
      ['fileType', () => prisma.fileType.findMany()],
      ['appGroup', () => prisma.appGroup.findMany()],
      ['gedAiSetting', () => prisma.gedAiSetting.findMany()],
      ['dataChangeAudit', () => prisma.dataChangeAudit.findMany()],
      ['documentFile', () => prisma.documentFile.count()],
    ];
    for (const [model, read] of reads) {
      const error = await failureOf(runAsPlatform(read));
      expect({ model, refused: error instanceof TenantViolationError }).toEqual({ model, refused: true });
    }
    // Les deux modèles que le socle permet à l'exploitant restent lisibles.
    await expect(runAsPlatform(() => prisma.scanAgentKey.count())).resolves.toEqual(expect.any(Number));
    await expect(runAsPlatform(() => prisma.connectorRoot.count())).resolves.toEqual(expect.any(Number));
  });

  // --- 8. Clés d'agent ---------------------------------------------------------------------------

  it('8. clés d’agent : empreinte seule, isolation, plafond, renouvellement atomique, authentification', async () => {
    const a = await open('direct', 'key-a').create();
    const b = await open('direct', 'key-b').create();
    const userA = userOf(a.tenantId, a.firstAdmin?.mode === 'direct' ? a.firstAdmin.userId : 0);
    const userB = userOf(b.tenantId, b.firstAdmin?.mode === 'direct' ? b.firstAdmin.userId : 0);
    const legacyKey = `legacy-${TAG}-valeur-de-test`;
    const settings = config({ SCAN_AGENT_API_KEY: undefined });
    const service = new ScanAgentKeysService(prisma, settings, new AuditService(prisma));
    const access = new AuthAccessService(prisma, {} as JwtService, settings);

    // Émission : la ligne ne contient que l'empreinte.
    const issued = await runAsTenant(a.tenantId, () => service.create(userA, 'Agent A'));
    const stored = await raw.$queryRawUnsafe<Array<Record<string, unknown>>>(
      `SELECT * FROM scan_agent_key WHERE scan_agent_key_id = $1`,
      issued.id,
    );
    expect(stored).toHaveLength(1);
    expect(stored[0]!.key_hash).toBe(hashScanAgentKey(issued.key));
    expect(json(stored[0])).not.toContain(issued.key);
    expect(issued.keyPrefix).toBe(String(stored[0]!.key_prefix));

    // Isolation : B ne voit, ne renouvelle ni ne révoque la clé de A ; même réponse qu'un identifiant inexistant.
    const listB = await runAsTenant(b.tenantId, () => service.list(userB));
    expect(listB.items).toHaveLength(0);
    const crossRenew = await failureOf(runAsTenant(b.tenantId, () => service.renew(userB, issued.id)));
    const missingRenew = await failureOf(runAsTenant(b.tenantId, () => service.renew(userB, 2_000_000_000)));
    expect(crossRenew).toBeInstanceOf(NotFoundException);
    expect((crossRenew as NotFoundException).message).toBe((missingRenew as NotFoundException).message);
    await expect(runAsTenant(b.tenantId, () => service.revoke(userB, issued.id))).rejects.toBeInstanceOf(NotFoundException);
    expect((await runAsTenant(a.tenantId, () => service.list(userA))).items[0]?.revokedAt).toBeNull();

    // La clé s'authentifie, dans le tenant de A.
    invalidateAuthCache();
    expect(await access.resolveApiKey(issued.key)).toMatchObject({ state: 'ok', source: 'api_key', tenantId: a.tenantId });

    // Renouvellement concurrent : une seule requête aboutit, une seule clé reste active.
    const settled = await Promise.allSettled([
      runAsTenant(a.tenantId, () => service.renew(userA, issued.id)),
      runAsTenant(a.tenantId, () => service.renew(userA, issued.id)),
    ]);
    expect(settled.filter((s) => s.status === 'fulfilled')).toHaveLength(1);
    const winner = settled.find((s): s is PromiseFulfilledResult<Awaited<ReturnType<typeof service.renew>>> => s.status === 'fulfilled')!;
    const afterRenew = await runAsTenant(a.tenantId, () => service.list(userA));
    expect(afterRenew.items.filter((i) => i.revokedAt === null).map((i) => i.id)).toEqual([winner.value.id]);
    invalidateAuthCache();
    expect(await access.resolveApiKey(issued.key)).toMatchObject({ state: 'none' });
    expect(await access.resolveApiKey(winner.value.key)).toMatchObject({ state: 'ok', tenantId: a.tenantId });

    // Révocation : la clé cesse de valoir (le service vide le cache d'authentification).
    await runAsTenant(a.tenantId, () => service.revoke(userA, winner.value.id));
    expect(await access.resolveApiKey(winner.value.key)).toMatchObject({ state: 'none' });

    // Plafond : 49 clés actives déjà là, la 50e passe, la 51e est refusée.
    const c = await open('direct', 'key-c').create();
    const userC = userOf(c.tenantId, c.firstAdmin?.mode === 'direct' ? c.firstAdmin.userId : 0);
    await runAsTenant(c.tenantId, () =>
      prisma.scanAgentKey.createMany({
        data: Array.from({ length: 49 }, (_v, i) => ({
          name: `bulk ${i}`,
          keyPrefix: `sak_b${i}`,
          keyHash: createHash('sha256').update(`${TAG}-bulk-${i}`).digest('hex'),
        })),
      }),
    );
    await expect(runAsTenant(c.tenantId, () => service.create(userC, 'cinquantième'))).resolves.toMatchObject({ id: expect.any(Number) });
    const limit = await failureOf(runAsTenant(c.tenantId, () => service.create(userC, 'cinquante et unième')));
    expect(responseOf(limit).code).toBe('SCAN_AGENT_KEY_LIMIT');

    // Clé historique : valable tant que le tenant n'a pas de clé propre, plus après.
    const d = await open('direct', 'key-d').create();
    const userD = userOf(d.tenantId, d.firstAdmin?.mode === 'direct' ? d.firstAdmin.userId : 0);
    const legacySettings = config({ SCAN_AGENT_API_KEY: legacyKey, SCAN_AGENT_TENANT_ID: String(d.tenantId) });
    const legacyAccess = new AuthAccessService(prisma, {} as JwtService, legacySettings);
    const legacyService = new ScanAgentKeysService(prisma, legacySettings, new AuditService(prisma));
    invalidateAuthCache();
    expect(await legacyAccess.resolveApiKey(legacyKey)).toMatchObject({ state: 'ok', tenantId: d.tenantId });
    expect((await runAsTenant(d.tenantId, () => legacyService.list(userD))).legacyKey.active).toBe(true);
    const own = await runAsTenant(d.tenantId, () => legacyService.create(userD, 'Première clé'));
    expect(own.replacesLegacyKey).toBe(true);
    expect(await legacyAccess.resolveApiKey(legacyKey)).toMatchObject({ state: 'none' });
    expect(await legacyAccess.resolveApiKey(own.key)).toMatchObject({ state: 'ok', tenantId: d.tenantId });
  });

  // --- 9. Racines de connecteurs -----------------------------------------------------------------

  it('9. racines : unicité globale, recouvrement refusé, coffre refusé, créations concurrentes sérialisées', async () => {
    const a = await open('invitation', 'root-a').create();
    const b = await open('invitation', 'root-b').create();
    const vault = path.resolve(`lotb-vault-${TAG}`);
    const vaultNormalized = normalizeFolderRoot(vault);
    const roots = new ConnectorRootsService(prisma, config({ ARCHIVES_PATH: vault }), audit, (value: string) => value);
    expect(CONNECTOR_ROOT_REALPATH).toBeDefined();
    const base = `/lotb/${TAG}`;
    const make = (tenantId: number, kind: 'folder' | 'host', value: string) =>
      roots.create({ tenantId, kind, value }, operator);

    const first = await make(a.tenantId, 'folder', `${base}/p`);
    expect(first).toMatchObject({ tenantId: a.tenantId, kind: 'folder', value: `${base}/p` });

    // Même valeur pour un autre tenant : attribuée ; la casse n'y change rien (refus par recouvrement).
    expect(responseOf(await failureOf(make(b.tenantId, 'folder', `${base}/p`))).code).toBe('CONNECTOR_ROOT_TAKEN');
    expect(responseOf(await failureOf(make(b.tenantId, 'folder', `${base}/P`))).code).toBe('CONNECTOR_ROOT_OVERLAP');
    // Sous-dossier ou dossier parent d'une racine d'un autre tenant : recouvrement.
    expect(responseOf(await failureOf(make(b.tenantId, 'folder', `${base}/p/q`))).code).toBe('CONNECTOR_ROOT_OVERLAP');
    expect(responseOf(await failureOf(make(b.tenantId, 'folder', base))).code).toBe('CONNECTOR_ROOT_OVERLAP');
    // Coffre des archives : refusé, lui-même ou un sous-dossier.
    expect(responseOf(await failureOf(make(b.tenantId, 'folder', vaultNormalized))).code).toBe('CONNECTOR_ROOT_ARCHIVE_VAULT');
    expect(responseOf(await failureOf(make(b.tenantId, 'folder', `${vaultNormalized}/sous`))).code).toBe('CONNECTOR_ROOT_ARCHIVE_VAULT');
    // Dossier distinct : accepté ; le même tenant peut recouvrir ses propres racines.
    await expect(make(b.tenantId, 'folder', `${base}/autre`)).resolves.toMatchObject({ tenantId: b.tenantId });
    await expect(make(a.tenantId, 'folder', `${base}/p/interne`)).resolves.toMatchObject({ tenantId: a.tenantId });

    // Hôtes : unicité globale.
    await make(a.tenantId, 'host', `lotb-${TAG}.interne.test`);
    expect(responseOf(await failureOf(make(b.tenantId, 'host', `LOTB-${TAG}.interne.test`))).code).toBe('CONNECTOR_ROOT_TAKEN');

    // Deux créations simultanées qui se recoupent : une seule réussit (verrou consultatif).
    const outcomes = await Promise.allSettled([
      make(a.tenantId, 'folder', `${base}/c`),
      make(b.tenantId, 'folder', `${base}/c/d`),
    ]);
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    const lost = outcomes.find((o): o is PromiseRejectedResult => o.status === 'rejected')!;
    expect(responseOf(lost.reason).code).toBe('CONNECTOR_ROOT_OVERLAP');

    // Consultation dans le contexte d'un tenant : jamais les racines d'un autre.
    expect(await runAsTenant(a.tenantId, () => roots.isFolderAllowed(`${base}/p/doc`))).toBe(true);
    expect(await runAsTenant(b.tenantId, () => roots.isFolderAllowed(`${base}/p/doc`))).toBe(false);
    expect(await runAsTenant(a.tenantId, () => roots.isHostAllowed(`lotb-${TAG}.interne.test`))).toBe(true);
    expect(await runAsTenant(b.tenantId, () => roots.isHostAllowed(`lotb-${TAG}.interne.test`))).toBe(false);

    // Suppression : tracée.
    await roots.remove(first.connectorRootId, operator);
    expect((await roots.list(a.tenantId)).map((r) => r.connectorRootId)).not.toContain(first.connectorRootId);
    const trail = await runAsPlatform(() =>
      prisma.platformAudit.count({ where: { tenantId: a.tenantId, action: 'connector_root.delete' } }),
    );
    expect(trail).toBe(1);
  });

  // --- 10. Exploitants ---------------------------------------------------------------------------

  it('10. le dernier exploitant actif ne se désactive pas, même en simultané', async () => {
    const operators = new OperatorsService(prisma, audit);
    // Base jetable : les autres exploitants actifs éventuels sont écartés le temps du test.
    const others = await raw.$queryRawUnsafe<Array<{ account_id: number }>>(
      `UPDATE account SET is_disabled = true
        WHERE is_operator AND NOT is_disabled AND login NOT LIKE $1 RETURNING account_id`,
      `${TAG}%`,
    );
    disabledForTest.push(...others.map((r) => r.account_id));

    const op1 = await operators.create(
      { login: `${TAG}-op1`, firstName: 'Exploitant', lastName: 'Un', password: 'mot-de-passe-de-test-1' },
      operator,
    );
    expect(op1).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(await operators.list())).not.toContain('passwordHash');

    // Deux actifs : en retirer un passe, retirer l'autre est refusé.
    await expect(operators.deactivate(op1.accountId, operator)).resolves.toMatchObject({ isOperator: false });
    expect(responseOf(await failureOf(operators.deactivate(operatorAccountId, operator))).code).toBe('LAST_OPERATOR');
    await operators.reactivate(op1.accountId, operator);

    // Deux désactivations simultanées des deux seuls exploitants : une seule réussit.
    const settled = await Promise.allSettled([
      operators.deactivate(op1.accountId, operator),
      operators.deactivate(operatorAccountId, operator),
    ]);
    expect(settled.filter((s) => s.status === 'fulfilled')).toHaveLength(1);
    const refused = settled.find((s): s is PromiseRejectedResult => s.status === 'rejected')!;
    expect(responseOf(refused.reason).code).toBe('LAST_OPERATOR');
    const active = await raw.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT count(*)::int AS n FROM account WHERE is_operator AND NOT is_disabled AND login LIKE $1`,
      `${TAG}%`,
    );
    expect(active[0]!.n).toBe(1);
    // Rend la qualité aux deux comptes (le suivant n'en dépend pas, mais la suite garde un exploitant).
    await operators.reactivate(op1.accountId, operator);
    await operators.reactivate(operatorAccountId, operator);
  });

  // --- 11. Réglages d'IA par l'exploitant --------------------------------------------------------

  it('11. réglages d’IA : une ligne par tenant, mode et masquage intacts, CHECK de la base respectés', async () => {
    const a = await open('invitation', 'ai-a').create();
    const b = await open('invitation', 'ai-b').create();
    const service = new TenantAiOperatorService(prisma, audit);

    // L'administrateur de A a déjà choisi : local, masquage coupé.
    await runAsTenant(a.tenantId, () =>
      prisma.gedAiSetting.update({
        where: { tenantId: a.tenantId },
        data: { mode: 1, maskingEnabled: false, endpoint: 'http://127.0.0.1:11434' },
      }),
    );
    const beforeB = await runAsTenant(b.tenantId, () => prisma.gedAiSetting.findUniqueOrThrow({ where: { tenantId: b.tenantId } }));

    const dto = updateOperatorAiSettingsSchema.parse({
      provider: 'ollama',
      model: 'modele-test',
      embeddingModel: 'embed-test',
      autoApplyThreshold: 0.85,
      timeoutSeconds: 90,
    });
    const view = await service.update(a.tenantId, dto, operator);
    expect(view).toMatchObject({ tenantId: a.tenantId, mode: 1, maskingEnabled: false, provider: 'ollama', timeoutSeconds: 90 });
    expect(view.autoApplyThreshold).toBeCloseTo(0.85);

    const rowA = await runAsTenant(a.tenantId, () => prisma.gedAiSetting.findMany());
    expect(rowA).toHaveLength(1);
    expect(rowA[0]).toMatchObject({ mode: 1, maskingEnabled: false, endpoint: 'http://127.0.0.1:11434' });
    const afterB = await runAsTenant(b.tenantId, () => prisma.gedAiSetting.findUniqueOrThrow({ where: { tenantId: b.tenantId } }));
    expect(afterB).toEqual(beforeB);

    // Création de la ligne d'un tenant qui n'en a pas : valeurs de départ (désactivée, masquage actif).
    await runAsTenant(b.tenantId, () => prisma.gedAiSetting.deleteMany({}));
    const created = await service.update(b.tenantId, updateOperatorAiSettingsSchema.parse({ provider: 'openai' }), operator);
    expect(created).toMatchObject({ tenantId: b.tenantId, mode: 0, maskingEnabled: true, provider: 'openai' });
    expect(await runAsTenant(b.tenantId, () => prisma.gedAiSetting.count())).toBe(1);
    // Un tenant inconnu ne se distingue pas d'un tenant sans réglage visible.
    await expect(service.get(2_000_000_000)).rejects.toBeInstanceOf(NotFoundException);

    // Trace : noms de champs seulement.
    const trail = await runAsPlatform(() =>
      prisma.platformAudit.findMany({ where: { tenantId: a.tenantId, action: 'tenant.ai_settings.update' } }),
    );
    expect(trail).toHaveLength(1);
    expect(JSON.stringify(trail[0]?.details)).not.toContain('modele-test');

    // Contraintes de la base : seuil hors bornes, cloud sans masquage.
    await expect(
      runAsTenant(a.tenantId, () => prisma.gedAiSetting.update({ where: { tenantId: a.tenantId }, data: { autoApplyThreshold: 5 } })),
    ).rejects.toThrow();
    await expect(
      runAsTenant(a.tenantId, () => prisma.gedAiSetting.update({ where: { tenantId: a.tenantId }, data: { mode: 2, maskingEnabled: false } })),
    ).rejects.toThrow();
  });

  // --- 12. Profil de l'organisation (administrateur du tenant) -----------------------------------

  it('12. profil : lecture, champs permis, nom indisponible indiscernable, jamais un autre tenant, trace du tenant', async () => {
    const openA = open('invitation', 'prof-a');
    const a = await openA.create();
    const openB = open('invitation', 'prof-b');
    const b = await openB.create();
    const openC = open('invitation', 'prof-c');
    const c = await openC.create();
    const service = new TenantProfileService(prisma, new AuditService(prisma));
    const actorA = { userGroupId: null, actorFullName: 'Admin A' };
    const asTenant = <T,>(tenantId: number, fn: () => Promise<T>) => runAsTenant(tenantId, fn);

    // Lecture : le profil du tenant courant, sans champ interne.
    const before = await asTenant(a.tenantId, () => service.get(a.tenantId));
    expect(before).toMatchObject({ slug: openA.slug, status: 'active' });
    expect(Object.keys(before).sort()).toEqual(
      ['address', 'contactEmail', 'contactPhone', 'country', 'legalName', 'locale', 'logoFileName', 'name', 'slug', 'status', 'timeZone'],
    );
    await expect(asTenant(a.tenantId, () => service.get(2_000_000_000))).rejects.toBeInstanceOf(NotFoundException);

    const profileB = await asTenant(b.tenantId, () => service.get(b.tenantId));

    // Modification des champs permis ; le reste (identifiant court, statut) ne bouge pas.
    const dto = updateTenantProfileSchema.parse({
      name: `${TAG}  profil   renommé`,
      legalName: 'Raison Sociale SA',
      contactEmail: `${openA.slug}-contact@exemple.test`,
      address: '1 rue du Test',
    });
    const updated = await asTenant(a.tenantId, () => service.update(a.tenantId, dto, actorA));
    expect(updated).toMatchObject({
      name: `${TAG} profil renommé`,
      legalName: 'Raison Sociale SA',
      contactEmail: `${openA.slug}-contact@exemple.test`,
      address: '1 rue du Test',
      slug: openA.slug,
      status: 'active',
    });
    expect(await asTenant(a.tenantId, () => service.get(a.tenantId))).toEqual(updated);

    // Le tenantId vient de l'identité : modifier « son » tenant ne touche jamais B.
    expect(await asTenant(b.tenantId, () => service.get(b.tenantId))).toEqual(profileB);

    // Nom pris par un autre tenant (casse différente) : même réponse que pour toute autre cause de refus.
    const takenOtherCase = await failureOf(
      asTenant(a.tenantId, () =>
        service.update(a.tenantId, updateTenantProfileSchema.parse({ name: openB.dto.name.toUpperCase() }), actorA),
      ),
    );
    const takenSameCase = await failureOf(
      asTenant(a.tenantId, () =>
        service.update(a.tenantId, updateTenantProfileSchema.parse({ name: openB.dto.name }), actorA),
      ),
    );
    await lifecycle.suspend(c.tenantId, 'motif de test', operator);
    const takenBySuspended = await failureOf(
      asTenant(a.tenantId, () =>
        service.update(a.tenantId, updateTenantProfileSchema.parse({ name: `  ${openC.dto.name.toLowerCase()} ` }), actorA),
      ),
    );
    const responseBody = (error: unknown) => (error as HttpException).getResponse();
    expect(takenOtherCase).toBeInstanceOf(HttpException);
    expect((takenOtherCase as HttpException).getStatus()).toBe(409);
    expect(responseOf(takenOtherCase).code).toBe('NAME_UNAVAILABLE');
    expect(responseBody(takenSameCase)).toEqual(responseBody(takenOtherCase));
    expect(responseBody(takenBySuspended)).toEqual(responseBody(takenOtherCase));
    expect(responseOf(takenOtherCase).issues).toBeUndefined();
    expect(JSON.stringify(responseBody(takenOtherCase))).not.toContain(openB.dto.name);

    // Deux renommages simultanés vers un même nom libre : un seul aboutit, l'autre reçoit la même réponse.
    const contested = `${TAG} nom disputé`;
    const settled = await Promise.allSettled([
      asTenant(b.tenantId, () =>
        service.update(b.tenantId, updateTenantProfileSchema.parse({ name: contested }), actorA),
      ),
      asTenant(c.tenantId, () =>
        service.update(c.tenantId, updateTenantProfileSchema.parse({ name: contested }), actorA),
      ),
    ]);
    expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const lost = settled.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(responseBody(lost.reason)).toEqual(responseBody(takenOtherCase));

    // Sans changement : aucune trace de plus. Avec changement : une trace dans le journal du tenant, pas chez B.
    await asTenant(a.tenantId, () => service.update(a.tenantId, dto, actorA));
    const trailA = await asTenant(a.tenantId, () => prisma.dataChangeAudit.findMany({ where: { objectRef: `tenant:${a.tenantId}` } }));
    expect(trailA).toHaveLength(1);
    expect(trailA[0]).toMatchObject({ actorFullName: 'Admin A', newValue: 'profil modifié' });
    const trailBSeesA = await asTenant(b.tenantId, () => prisma.dataChangeAudit.findMany({ where: { objectRef: `tenant:${a.tenantId}` } }));
    expect(trailBSeesA).toHaveLength(0);
  });
});

/** Empreinte bcrypt factice : la connexion n'est pas exercée pour ce compte. */
function fakeBcryptHash(): string {
  return `$2b$04$${'x'.repeat(53)}`;
}
