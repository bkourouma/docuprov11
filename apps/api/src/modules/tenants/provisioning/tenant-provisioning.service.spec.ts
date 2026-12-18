import { ConflictException } from '@nestjs/common';
import { getTenantContext, isPlatformContext } from '@archivage/db';
import { PlatformAuditService } from '../../platform/platform-audit.service';
import type { OperatorActor } from '../../platform/platform-actor';
import type { PreparedInvitation, SystemInputationTypesPort, TenantAdminInvitationPort } from '../tenants.contracts';
import { createTenantSchema, type CreateTenantDto } from './create-tenant.dto';
import { deriveCreationKey, TenantProvisioningService } from './tenant-provisioning.service';

type Row = Record<string, unknown>;

const actor: OperatorActor = { accountId: 9, label: 'Exploitant' };
const INVITATION_TOKEN = 'jeton-secret-invitation-123';
const PROVISIONAL_PASSWORD = 'mot-de-passe-provisoire-456';

const TENANT_MODELS = [
  'role', 'roleMenuPermission', 'appGroup', 'fileType', 'mailInputationType', 'externalEntityType',
  'destructionMode', 'finalFate', 'lendingMotive', 'gedAiSetting', 'emailTemplateSetting', 'wfBudget',
] as const;
const ID_KEYS: Record<string, string> = { role: 'roleId', appGroup: 'groupId' };

interface TenantWrite {
  model: string;
  tenantId: number | null;
  platform: boolean;
}

/** Faux Prisma à état, transactionnel : une erreur dans `$transaction` restaure l'état d'avant. */
function setup(inputationTypes?: SystemInputationTypesPort) {
  const state = {
    tenants: [] as Row[],
    accounts: [] as Row[],
    audits: [] as Row[],
    invitations: [] as Row[],
    tenantRows: Object.fromEntries(TENANT_MODELS.map((m) => [m, [] as Row[]])) as Record<string, Row[]>,
  };
  const tenantWrites: TenantWrite[] = [];
  /** Lignes validées par une transaction concurrente : elles survivent à l'annulation de la nôtre. */
  const external: Row[] = [];
  let seq = 0;
  const next = () => ++seq;

  const tenant = {
    findUnique: jest.fn(({ where }: { where: { creationKey?: string; slug?: string } }) =>
      Promise.resolve(
        state.tenants.find((t) => (where.creationKey !== undefined ? t.creationKey === where.creationKey : t.slug === where.slug)) ??
          null,
      ),
    ),
    findFirst: jest.fn(({ where }: { where: { name: { equals: string } } }) =>
      Promise.resolve(state.tenants.find((t) => String(t.name).trim().toLowerCase() === where.name.equals.trim().toLowerCase()) ?? null),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { tenantId: next(), ...data };
      state.tenants.push(row);
      return Promise.resolve(row);
    }),
  };
  const account = {
    findFirst: jest.fn(({ where }: { where: { login: { equals: string } } }) =>
      Promise.resolve(state.accounts.find((a) => String(a.login).toLowerCase() === where.login.equals.toLowerCase()) ?? null),
    ),
  };
  const platformAudit = {
    create: jest.fn(({ data }: { data: Row }) => {
      state.audits.push({ ...data });
      return Promise.resolve({ auditId: BigInt(state.audits.length) });
    }),
  };
  const tenantModel = (name: string) => {
    const record = () =>
      tenantWrites.push({ model: name, tenantId: getTenantContext()?.tenantId ?? null, platform: isPlatformContext() });
    return {
      create: jest.fn(({ data }: { data: Row }) => {
        record();
        const row = { [ID_KEYS[name] ?? 'id']: next(), ...data };
        state.tenantRows[name]!.push(row);
        return Promise.resolve(row);
      }),
      createMany: jest.fn(({ data }: { data: Row[] }) => {
        record();
        state.tenantRows[name]!.push(...data);
        return Promise.resolve({ count: data.length });
      }),
    };
  };

  const client: Record<string, unknown> = {
    tenant,
    account,
    platformAudit,
    ...Object.fromEntries(TENANT_MODELS.map((m) => [m, tenantModel(m)])),
  };
  const snapshot = () =>
    structuredClone({ tenants: state.tenants, accounts: state.accounts, audits: state.audits, invitations: state.invitations, tenantRows: state.tenantRows });
  client.$transaction = jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
    const before = snapshot();
    try {
      return await fn(client);
    } catch (err) {
      Object.assign(state, before);
      state.tenants.push(...external.splice(0));
      throw err;
    }
  });

  const deliver = jest.fn(() => Promise.resolve(true));
  const port = {
    prepare: jest.fn(({ email, tenantId }: { email: string; tenantId: number }) => {
      const invitationId = next();
      state.invitations.push({ invitationId, tenantId, email, tokenHash: `h(${INVITATION_TOKEN})` });
      const prepared: PreparedInvitation = { invitationId, expiresAt: new Date('2027-01-01T00:00:00Z'), deliver };
      return Promise.resolve(prepared);
    }),
    createDirectAdmin: jest.fn(({ login, tenantId }: { login: string; tenantId: number }) => {
      const accountId = next();
      state.accounts.push({ accountId, login, tenantId });
      return Promise.resolve({ accountId, userId: next(), login, provisionalPassword: PROVISIONAL_PASSWORD });
    }),
    resend: jest.fn(),
    revoke: jest.fn(),
  };

  const prisma = client as never;
  const audit = new PlatformAuditService(prisma);
  const service = new TenantProvisioningService(
    prisma,
    audit,
    port as unknown as TenantAdminInvitationPort,
    inputationTypes,
  );
  return { service, state, client, tenant, port, deliver, tenantWrites, external };
}

function dto(overrides: Record<string, unknown> = {}): CreateTenantDto {
  return createTenantSchema.parse({
    name: 'Ministère des Archives',
    slug: 'archives',
    firstAdmin: { mode: 'invitation', name: 'Awa Diallo', email: 'Awa@Exemple.test' },
    ...overrides,
  });
}
const direct = (login = 'admin.archives') => ({ firstAdmin: { mode: 'direct', login, firstName: 'Awa', lastName: 'Diallo' } });

async function refusal(promise: Promise<unknown>): Promise<ConflictException> {
  const err: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ConflictException);
  return err as ConflictException;
}
const bodyOf = (e: ConflictException) => e.getResponse() as { code: string; issues: Array<{ field: string; code: string }> };

describe('TenantProvisioningService.create', () => {
  it('ouvre un tenant avec invitation du premier administrateur', async () => {
    const { service, state, port, deliver } = setup();
    const result = await service.create(dto(), actor);

    expect(result).toMatchObject({ slug: 'archives', name: 'Ministère des Archives', status: 'active', replayed: false });
    expect(result.firstAdmin).toEqual({
      mode: 'invitation',
      invitationId: expect.any(Number),
      expiresAt: new Date('2027-01-01T00:00:00Z'),
      deliveryStatus: 'sent',
    });
    expect(state.tenants).toEqual([expect.objectContaining({ status: 'active', locale: 'fr' })]);
    expect(state.tenantRows.role).toHaveLength(1);
    expect(state.tenantRows.gedAiSetting).toEqual([expect.objectContaining({ mode: 0, maskingEnabled: true })]);

    const [input, db] = port.prepare.mock.calls[0] as unknown as [Record<string, unknown>, unknown];
    expect(input).toMatchObject({
      tenantId: result.tenantId,
      email: 'awa@exemple.test',
      kind: 'member',
      invitedByAccountId: 9,
      roleId: (state.tenantRows.role![0] as Row).roleId,
    });
    expect(db).toBeDefined();
    expect(deliver).toHaveBeenCalledTimes(1);

    expect(state.audits).toEqual([
      expect.objectContaining({
        actorAccountId: 9,
        action: 'tenant.create',
        objectType: 'tenant',
        objectId: String(result.tenantId),
        tenantId: result.tenantId,
        details: { slug: 'archives', name: 'Ministère des Archives', firstAdminMode: 'invitation' },
      }),
    ]);
  });

  it('ouvre un tenant avec un compte direct et montre le mot de passe provisoire une fois', async () => {
    const { service, state, port } = setup();
    const result = await service.create(dto(direct()), actor);

    expect(result.firstAdmin).toEqual({
      mode: 'direct',
      userId: expect.any(Number),
      login: 'admin.archives',
      provisionalPassword: PROVISIONAL_PASSWORD,
    });
    expect(port.prepare).not.toHaveBeenCalled();
    expect(port.createDirectAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: result.tenantId,
        login: 'admin.archives',
        roleId: (state.tenantRows.role![0] as Row).roleId,
        groupId: (state.tenantRows.appGroup![0] as Row).groupId,
        createdByAccountId: 9,
      }),
      expect.anything(),
    );
    expect((state.audits[0]!.details as Row).firstAdminMode).toBe('direct');
  });

  describe('refus à cause exacte', () => {
    it('nom déjà pris (sans tenir compte de la casse ni des espaces de bord)', async () => {
      const { service, state } = setup();
      await service.create(dto(), actor);
      const err = await refusal(service.create(dto({ name: '  ministère des archives ', slug: 'autre' }), actor));
      expect(bodyOf(err)).toMatchObject({ code: 'TENANT_NAME_TAKEN', issues: [{ field: 'name', code: 'TENANT_NAME_TAKEN' }] });
      expect(state.tenants).toHaveLength(1);
    });

    it('identifiant court déjà pris', async () => {
      const { service, state } = setup();
      await service.create(dto(), actor);
      const err = await refusal(service.create(dto({ name: 'Autre nom' }), actor));
      expect(bodyOf(err)).toMatchObject({ code: 'TENANT_SLUG_TAKEN', issues: [{ field: 'slug', code: 'TENANT_SLUG_TAKEN' }] });
      expect(state.tenants).toHaveLength(1);
    });

    it('identifiant de compte direct déjà pris', async () => {
      const { service, state } = setup();
      state.accounts.push({ accountId: 500, login: 'Admin.Archives' });
      const err = await refusal(service.create(dto(direct()), actor));
      expect(bodyOf(err)).toMatchObject({
        code: 'ADMIN_LOGIN_TAKEN',
        issues: [{ field: 'firstAdmin.login', code: 'ADMIN_LOGIN_TAKEN' }],
      });
      expect(state.tenants).toHaveLength(0);
    });

    it('signale toutes les causes à la fois', async () => {
      const { service, state } = setup();
      await service.create(dto(), actor);
      state.accounts.push({ accountId: 500, login: 'admin.archives' });
      const err = await refusal(service.create(dto({ ...direct() }), actor));
      expect(bodyOf(err).issues.map((i) => i.code)).toEqual(['TENANT_NAME_TAKEN', 'TENANT_SLUG_TAKEN', 'ADMIN_LOGIN_TAKEN']);
    });

    it('traduit une violation d\'unicité de la base (nom, identifiant court)', async () => {
      for (const [target, code] of [
        [['name'], 'TENANT_NAME_TAKEN'],
        [['slug'], 'TENANT_SLUG_TAKEN'],
        ['ux_tenant_name_ci', 'TENANT_NAME_TAKEN'],
        ['tenant_slug_key', 'TENANT_SLUG_TAKEN'],
      ] as const) {
        const { service, tenant } = setup();
        tenant.create.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002', meta: { target } }));
        const err = await refusal(service.create(dto(), actor));
        expect(bodyOf(err).code).toBe(code);
      }
    });

    it('un échec du port pour identifiant pris donne ADMIN_LOGIN_TAKEN et annule tout', async () => {
      const { service, state, port } = setup();
      port.createDirectAdmin.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002', meta: { target: ['login'] } }));
      const err = await refusal(service.create(dto(direct()), actor));
      expect(bodyOf(err).code).toBe('ADMIN_LOGIN_TAKEN');
      expect(state.tenants).toHaveLength(0);
      expect(state.tenantRows.role).toHaveLength(0);
      expect(state.audits).toHaveLength(0);
    });
  });

  describe('idempotence', () => {
    it('rejoue une demande identique sans rien créer ni inviter, sans premier administrateur', async () => {
      const { service, state, port, deliver } = setup();
      const first = await service.create(dto({ creationKey: 'cle-ouverture-1' }), actor);
      const again = await service.create(dto({ creationKey: 'cle-ouverture-1' }), actor);

      expect(again).toEqual({ tenantId: first.tenantId, slug: 'archives', name: 'Ministère des Archives', status: 'active', replayed: true });
      expect(again).not.toHaveProperty('firstAdmin');
      expect(state.tenants).toHaveLength(1);
      expect(state.audits).toHaveLength(1);
      expect(port.prepare).toHaveBeenCalledTimes(1);
      expect(deliver).toHaveBeenCalledTimes(1);
    });

    it('dérive une clé du contenu quand aucune n\'est fournie', async () => {
      const { service, state, port } = setup();
      const first = await service.create(dto(), actor);
      const again = await service.create(dto(), actor);
      expect(again.replayed).toBe(true);
      expect(again.tenantId).toBe(first.tenantId);
      expect(state.tenants).toHaveLength(1);
      expect(port.prepare).toHaveBeenCalledTimes(1);
      expect(String(state.tenants[0]!.creationKey)).toMatch(/^auto:[0-9a-f]{64}$/);
    });

    it('la clé dérivée change avec le contenu et ignore la casse de l\'identifiant court', () => {
      const base = deriveCreationKey(dto());
      expect(deriveCreationKey(dto({ slug: 'ARCHIVES' }))).toBe(base);
      expect(deriveCreationKey(dto({ locale: 'en' }))).not.toBe(base);
      expect(deriveCreationKey(dto({ firstAdmin: { mode: 'invitation', name: 'X Y', email: 'autre@exemple.test' } }))).not.toBe(base);
    });

    it('refuse une clé réutilisée avec un contenu différent', async () => {
      const { service, state } = setup();
      await service.create(dto({ creationKey: 'cle-ouverture-1' }), actor);
      const err = await refusal(service.create(dto({ creationKey: 'cle-ouverture-1', name: 'Un autre nom', slug: 'autre' }), actor));
      expect(bodyOf(err)).toMatchObject({ code: 'CREATION_KEY_REUSED' });
      expect(state.tenants).toHaveLength(1);
    });

    it('course : la demande perdante relit le tenant par sa clé et rejoue', async () => {
      const { service, external, tenant, port } = setup();
      // Entre le contrôle préalable et l'insertion, la demande jumelle a validé.
      tenant.create.mockImplementationOnce(() => {
        external.push({ tenantId: 77, name: 'Ministère des Archives', slug: 'archives', creationKey: 'cle-course-001' });
        return Promise.reject(Object.assign(new Error('unique'), { code: 'P2002', meta: { target: ['creation_key'] } }));
      });
      const result = await service.create(dto({ creationKey: 'cle-course-001' }), actor);
      expect(result).toEqual({ tenantId: 77, slug: 'archives', name: 'Ministère des Archives', status: 'active', replayed: true });
      expect(port.prepare).not.toHaveBeenCalled();
    });

    it('course attrapée par l\'index du nom : même rejeu', async () => {
      const { service, external, tenant } = setup();
      tenant.create.mockImplementationOnce(() => {
        external.push({ tenantId: 78, name: 'Ministère des Archives', slug: 'archives', creationKey: 'cle-course-002' });
        return Promise.reject(Object.assign(new Error('unique'), { code: 'P2002', meta: { target: 'ux_tenant_name_ci' } }));
      });
      const result = await service.create(dto({ creationKey: 'cle-course-002' }), actor);
      expect(result).toMatchObject({ tenantId: 78, replayed: true });
    });
  });

  describe('atomicité', () => {
    it('annule tout quand le port lève après la création du tenant', async () => {
      const { service, state, port } = setup();
      port.prepare.mockRejectedValueOnce(new Error('panne du port'));
      await expect(service.create(dto(), actor)).rejects.toThrow('panne du port');

      expect(state.tenants).toEqual([]);
      expect(state.audits).toEqual([]);
      expect(state.invitations).toEqual([]);
      for (const model of Object.keys(state.tenantRows)) expect(state.tenantRows[model]).toEqual([]);
    });

    it('annule tout quand la trace du journal échoue', async () => {
      const { service, state, client } = setup();
      (client.platformAudit as { create: jest.Mock }).create.mockRejectedValueOnce(new Error('journal indisponible'));
      await expect(service.create(dto(), actor)).rejects.toThrow('journal indisponible');
      expect(state.tenants).toEqual([]);
      expect(state.invitations).toEqual([]);
    });

    it('ouvre une seule transaction avec le délai prévu', async () => {
      const { service, client } = setup();
      await service.create(dto(), actor);
      const $transaction = client.$transaction as jest.Mock;
      expect($transaction).toHaveBeenCalledTimes(1);
      expect($transaction.mock.calls[0]![1]).toEqual({ timeout: 30000 });
    });
  });

  describe('envoi du message', () => {
    it('un envoi qui échoue ne défait rien : deliveryStatus not_sent', async () => {
      const { service, state, deliver } = setup();
      deliver.mockRejectedValueOnce(new Error(`SMTP refusé pour ${INVITATION_TOKEN}`));
      const result = await service.create(dto(), actor);
      expect(result.firstAdmin).toMatchObject({ mode: 'invitation', deliveryStatus: 'not_sent' });
      expect(state.tenants).toHaveLength(1);
      expect(state.invitations).toHaveLength(1);
    });

    it('un envoi refusé sans erreur (false) donne aussi not_sent', async () => {
      const { service, deliver } = setup();
      deliver.mockResolvedValueOnce(false);
      const result = await service.create(dto(), actor);
      expect(result.firstAdmin).toMatchObject({ deliveryStatus: 'not_sent' });
    });

    it('n\'envoie qu\'après la validation de la transaction', async () => {
      const { service, state, deliver } = setup();
      let tenantsAtDelivery = -1;
      deliver.mockImplementationOnce(() => {
        tenantsAtDelivery = state.tenants.length;
        return Promise.resolve(true);
      });
      await service.create(dto(), actor);
      expect(tenantsAtDelivery).toBe(1);
    });
  });

  describe('secrets', () => {
    it('ni le jeton ni le mot de passe provisoire n\'entrent dans le journal ; le jeton n\'est pas dans la réponse', async () => {
      const a = setup();
      const invited = await a.service.create(dto(), actor);
      const b = setup();
      const direct1 = await b.service.create(dto(direct()), actor);

      expect(JSON.stringify(a.state.audits)).not.toContain(INVITATION_TOKEN);
      expect(JSON.stringify(invited)).not.toContain(INVITATION_TOKEN);
      expect(JSON.stringify(b.state.audits)).not.toContain(PROVISIONAL_PASSWORD);
      // Le mot de passe provisoire n'est montré que dans la réponse de création.
      expect(JSON.stringify(direct1)).toContain(PROVISIONAL_PASSWORD);
      expect(JSON.stringify(await b.service.create(dto(direct()), actor))).not.toContain(PROVISIONAL_PASSWORD);
    });
  });

  describe('cloisonnement', () => {
    it('n\'écrit un modèle tenant que dans le contexte du tenant créé, jamais en contexte plateforme', async () => {
      const { service, tenantWrites } = setup();
      const result = await service.create(dto(), actor);
      expect(tenantWrites.length).toBeGreaterThan(0);
      expect(tenantWrites.every((w) => w.tenantId === result.tenantId && !w.platform)).toBe(true);
      expect(new Set(tenantWrites.map((w) => w.model))).toEqual(new Set(TENANT_MODELS));
    });

    it('deux ouvertures successives ne partagent aucune ligne tenant', async () => {
      const { service, tenantWrites } = setup();
      const a = await service.create(dto(), actor);
      const b = await service.create(dto({ name: 'Autre ministère', slug: 'autre' }), actor);
      expect(a.tenantId).not.toBe(b.tenantId);
      expect(new Set(tenantWrites.map((w) => w.tenantId))).toEqual(new Set([a.tenantId, b.tenantId]));
    });
  });
});
