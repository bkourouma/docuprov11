import { currentTenantId, getTenantContext } from '@archivage/db';
import type { ConfigService } from '@nestjs/config';
import { DocumentState } from '@archivage/types';
import { sign, type SignOptions } from 'jsonwebtoken';
import type { AuthAccessService } from '../../auth/auth-access.service';
import type { AuthUser } from '../../auth/auth.types';
import type { TenantAccess } from '../../auth/tenant-access';
import type { DocumentsService } from '../../documents/documents.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { CollabAccessService, CollabAuthError } from './collab-access.service';

// Clé de TEST uniquement (aucun secret réel).
const SECRET = 'cle-de-test-collab-0123456789abcdef';

function token(payload: Record<string, unknown>, opts: SignOptions = { expiresIn: '1h' }) {
  return sign(payload, SECRET, opts);
}

const PAYLOAD = {
  sub: 7,
  userId: 7,
  accountId: 3,
  tenantId: 1,
  isOperator: false,
  username: 'alice',
  isAdmin: false,
  userGroupId: 70,
  fullName: 'Alice Martin',
  ep: 0,
  tep: 0,
  aep: 0,
  typ: 'tenant',
};
const ALICE: AuthUser = {
  userId: 7,
  username: 'alice',
  isAdmin: false,
  userGroupId: 70,
  fullName: 'Alice',
  tenantId: 1,
  accountId: 3,
  isOperator: false,
  tokenType: 'tenant',
};

interface FakeDoc {
  canAccess: boolean;
  level: number | null;
  isFrozen: boolean;
  documentState: number;
}

interface FakeAccount {
  isAdmin: boolean;
  isDisabled: boolean;
}

/**
 * Doublure à deux tenants : les documents sont rangés par (tenant, identifiant) et ne se lisent QUE
 * dans un contexte tenant ouvert (comme l'extension Prisma, qui refuse sans contexte et filtre).
 */
function setupTenants(
  byTenant: Record<number, Record<number, FakeDoc>>,
  access: Partial<TenantAccess> = {},
  account: FakeAccount | null = { isAdmin: false, isDisabled: false },
) {
  const calls: string[] = [];
  const seenTenants: number[] = [];
  const accountTenants: number[] = [];
  const docOf = (documentId: number): FakeDoc | undefined => {
    const tenantId = currentTenantId(); // jette hors contexte tenant
    seenTenants.push(tenantId);
    return byTenant[tenantId]?.[documentId];
  };
  const documents = {
    canAccess: jest.fn(async (documentId: number) => {
      calls.push('canAccess');
      return docOf(documentId)?.canAccess ?? false;
    }),
    getEffectivePermissionLevel: jest.fn(async (documentId: number) => {
      calls.push('level');
      const doc = docOf(documentId);
      return doc ? doc.level : null;
    }),
  };
  const prisma = {
    document: {
      findUnique: jest.fn(async ({ where }: { where: { documentId: number } }) => {
        const doc = docOf(where.documentId);
        return doc ? { isFrozen: doc.isFrozen, documentState: doc.documentState } : null;
      }),
    },
    appUser: {
      findUnique: jest.fn(async (_args: { where: { userId: number }; select: unknown }) => {
        accountTenants.push(currentTenantId()); // jette hors contexte tenant
        return account ? { ...account } : null;
      }),
    },
  };
  const authAccess = {
    resolveBearer: jest.fn(
      async (): Promise<TenantAccess> => ({
        state: 'ok',
        source: 'jwt',
        tokenType: 'tenant',
        tenantId: 1,
        userId: 7,
        accountId: 3,
        ...access,
      }),
    ),
  };
  const config = { getOrThrow: () => SECRET } as unknown as ConfigService;
  const service = new CollabAccessService(
    documents as unknown as DocumentsService,
    prisma as unknown as PrismaService,
    config,
    authAccess as unknown as AuthAccessService,
  );
  return { service, documents, prisma, calls, seenTenants, accountTenants, authAccess };
}

/** Un seul document (identifiant 5) dans le tenant 1. */
function setup(doc: FakeDoc | null, access: Partial<TenantAccess> = {}, account?: FakeAccount | null) {
  return setupTenants({ 1: doc ? { 5: doc } : {} }, access, account);
}

const base: FakeDoc = {
  canAccess: true,
  level: 3,
  isFrozen: false,
  documentState: DocumentState.Archive,
};

describe('CollabAccessService.verifyToken', () => {
  const { service } = setup(base);

  it('accepte un JWT de tenant valide et le projette comme JwtStrategy', async () => {
    const verified = service.verifyToken(token(PAYLOAD));
    expect(verified.user).toEqual({
      userId: 7,
      username: 'alice',
      isAdmin: false,
      userGroupId: 70,
      fullName: 'Alice Martin',
      tenantId: 1,
      accountId: 3,
      isOperator: false,
      tokenType: 'tenant',
    });
    expect(verified.expiresAt).toBeGreaterThan(Date.now());
    await expect(service.authenticate(token(PAYLOAD))).resolves.toMatchObject({ userId: 7, tenantId: 1 });
  });

  it('l’identifiant utilisateur est celui du jeton (userId), pas l’identifiant d’appartenance (sub)', () => {
    const verified = service.verifyToken(token({ ...PAYLOAD, sub: 99, userId: 7 }));
    expect(verified.user.userId).toBe(7);
  });

  it('ne pose jamais isScanAgent depuis un JWT', () => {
    const verified = service.verifyToken(token({ ...PAYLOAD, isScanAgent: true }));
    expect(verified.user.isScanAgent).toBeUndefined();
  });

  it.each([
    ['absent', ''],
    ['non chaîne', 42],
    ['malformé', 'pas.un.jwt'],
    ['trop long', 'a'.repeat(9000)],
    ['autre secret', sign(PAYLOAD, 'autre-cle-de-test-0123456789abcdef', { expiresIn: '1h' })],
    ['expiré', token({ ...PAYLOAD, exp: Math.floor(Date.now() / 1000) - 10 }, {})],
    ['sans exp', token(PAYLOAD, {})],
    ['algorithme HS512', sign(PAYLOAD, SECRET, { algorithm: 'HS512', expiresIn: '1h' })],
    ['algorithme none', sign(PAYLOAD, '', { algorithm: 'none', expiresIn: '1h' } as never)],
    ['userId manquant', token({ ...PAYLOAD, userId: undefined })],
    ['userId texte', token({ ...PAYLOAD, userId: '7' })],
    ['userGroupId texte', token({ ...PAYLOAD, userGroupId: '70' })],
    ['jeton de sélection', token({ sub: 0, accountId: 3, aep: 0, typ: 'select' })],
    ['jeton de plateforme', token({ ...PAYLOAD, sub: 0, userId: null, tenantId: null, isOperator: true, typ: 'platform' })],
    ['sans nature (jeton d’avant les tenants)', token({ ...PAYLOAD, typ: undefined })],
    ['sans tenant', token({ ...PAYLOAD, tenantId: null })],
    ['tenant non entier', token({ ...PAYLOAD, tenantId: 1.5 })],
    ['tenant nul', token({ ...PAYLOAD, tenantId: 0 })],
    ['sans compte', token({ ...PAYLOAD, accountId: undefined })],
  ])('refuse un jeton %s', async (_label, raw) => {
    expect(() => service.verifyToken(raw)).toThrow(CollabAuthError);
    await expect(service.authenticate(raw as string)).rejects.toBeInstanceOf(CollabAuthError);
  });

  it('ne divulgue aucun détail dans l’erreur', () => {
    try {
      service.verifyToken(token({ ...PAYLOAD, typ: 'platform' }));
      throw new Error('aurait dû échouer');
    } catch (error) {
      expect((error as Error).message).toBe('Jeton invalide');
    }
  });

  it('peekTenantId : tenant d’un jeton valide, null sinon (sans jeter)', () => {
    expect(service.peekTenantId(token(PAYLOAD))).toBe(1);
    expect(service.peekTenantId(token({ ...PAYLOAD, tenantId: 4 }))).toBe(4);
    expect(service.peekTenantId(token({ ...PAYLOAD, typ: 'select' }))).toBeNull();
    expect(service.peekTenantId('pas-un-jwt')).toBeNull();
    expect(service.peekTenantId(undefined)).toBeNull();
  });
});

describe('CollabAccessService : état d’accès du tenant et de l’appartenance', () => {
  it('session active : authentification acceptée', async () => {
    const { service, authAccess } = setup(base);
    await expect(service.authenticate(token(PAYLOAD))).resolves.toMatchObject({ tenantId: 1 });
    expect(authAccess.resolveBearer).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['tenant suspendu', { state: 'tenant_suspended' }],
    ['appartenance désactivée', { state: 'membership_disabled' }],
    ['compte désactivé', { state: 'account_disabled' }],
    ['session révoquée', { state: 'session_revoked' }],
    ['aucun accès', { state: 'none' }],
    ['jeton lu comme jeton de plateforme', { tokenType: 'platform' }],
    ['tenant différent de celui du jeton', { tenantId: 2 }],
    ['utilisateur différent', { userId: 8 }],
  ] as Array<[string, Partial<TenantAccess>]>)('refuse (muet) : %s', async (_label, access) => {
    const { service } = setup(base, access);
    await expect(service.authenticate(token(PAYLOAD))).rejects.toBeInstanceOf(CollabAuthError);
    await expect(service.checkSession(token(PAYLOAD), ALICE)).resolves.toBe(false);
  });

  it('une panne de la base remonte telle quelle (l’appelant décide de conserver la connexion)', async () => {
    const { service, authAccess } = setup(base);
    authAccess.resolveBearer.mockRejectedValueOnce(new Error('base indisponible'));
    await expect(service.checkSession(token(PAYLOAD), ALICE)).rejects.toThrow('base indisponible');
  });
});

describe('CollabAccessService : utilisateur relu en base', () => {
  it('compte actif : même projection que le jeton, lecture par userId dans le tenant du jeton', async () => {
    const { service, prisma, accountTenants } = setup(base);
    const raw = token(PAYLOAD);
    const verified = service.verifyToken(raw);
    await expect(service.confirmAccount(raw, verified)).resolves.toEqual(verified);
    expect(prisma.appUser.findUnique).toHaveBeenCalledWith({
      where: { userId: 7 },
      select: { isAdmin: true, isDisabled: true },
    });
    expect(accountTenants).toEqual([1]);
    expect(getTenantContext()).toBeUndefined();
  });

  it('jeton d’un autre tenant : lecture dans CE tenant', async () => {
    const { service, accountTenants } = setup(base, { tenantId: 4 });
    await expect(service.authenticate(token({ ...PAYLOAD, tenantId: 4 }))).resolves.toMatchObject({ tenantId: 4 });
    expect(accountTenants).toEqual([4]);
  });

  it.each([
    ['désactivé', { isAdmin: false, isDisabled: true }],
    ['administrateur désactivé', { isAdmin: true, isDisabled: true }],
    ['supprimé', null],
  ] as Array<[string, FakeAccount | null]>)('compte %s : refus muet', async (_label, account) => {
    const { service } = setup(base, {}, account);
    const error = await service.authenticate(token(PAYLOAD)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CollabAuthError);
    expect((error as Error).message).toBe('Jeton invalide');
  });

  it.each([
    [true, false],
    [false, true],
  ])('isAdmin : jeton %p, base %p => la base fait foi', async (inToken, inDb) => {
    const { service } = setup(base, {}, { isAdmin: inDb, isDisabled: false });
    await expect(service.authenticate(token({ ...PAYLOAD, isAdmin: inToken }))).resolves.toMatchObject({
      isAdmin: inDb,
    });
  });

  it('jeton invalide ou session inactive : refus sans lecture de l’utilisateur', async () => {
    const invalid = setup(base);
    await expect(invalid.service.authenticate('pas.un.jwt')).rejects.toBeInstanceOf(CollabAuthError);
    expect(invalid.prisma.appUser.findUnique).not.toHaveBeenCalled();
    const inactive = setup(base, { state: 'tenant_suspended' });
    await expect(inactive.service.authenticate(token(PAYLOAD))).rejects.toBeInstanceOf(CollabAuthError);
    expect(inactive.prisma.appUser.findUnique).not.toHaveBeenCalled();
  });

  it('panne de la base : l’erreur remonte telle quelle, distincte d’un refus', async () => {
    const { service, prisma } = setup(base);
    prisma.appUser.findUnique.mockRejectedValueOnce(new Error('base indisponible'));
    const error = await service.authenticate(token(PAYLOAD)).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(CollabAuthError);
    expect((error as Error).message).toBe('base indisponible');
  });
});

describe('CollabAccessService.resolveMode', () => {
  it('niveau >= 3 => écriture', async () => {
    const { service } = setup(base);
    await expect(service.resolveMode(5, ALICE)).resolves.toBe('write');
  });

  it('niveau 2 (Consultation) => lecture seule', async () => {
    const { service } = setup({ ...base, level: 2 });
    await expect(service.resolveMode(5, ALICE)).resolves.toBe('read');
  });

  it('document gelé => lecture seule même au niveau 5', async () => {
    const { service } = setup({ ...base, level: 5, isFrozen: true });
    await expect(service.resolveMode(5, ALICE)).resolves.toBe('read');
  });

  it('document épuré => lecture seule', async () => {
    const { service } = setup({ ...base, documentState: DocumentState.Epure });
    await expect(service.resolveMode(5, ALICE)).resolves.toBe('read');
  });

  it('canAccess faux => refus, et le niveau n’est même pas consulté (canAccess prioritaire)', async () => {
    const { service, calls } = setup({ ...base, canAccess: false, level: 5 });
    await expect(service.resolveMode(5, ALICE)).resolves.toBeNull();
    expect(calls).toEqual(['canAccess']);
  });

  it('document inconnu => refus', async () => {
    const { service } = setup(null);
    await expect(service.resolveMode(5, ALICE)).resolves.toBeNull();
  });

  it('niveau introuvable (document disparu entre-temps) => refus', async () => {
    const { service } = setup({ ...base, level: null });
    await expect(service.resolveMode(5, ALICE)).resolves.toBeNull();
  });

  it('identité machine (agent de numérisation) => refus', async () => {
    const { service, calls } = setup(base);
    await expect(service.resolveMode(5, { ...ALICE, isScanAgent: true })).resolves.toBeNull();
    expect(calls).toEqual([]);
  });

  it.each([0, -1, 1.5, Number.NaN, 2_147_483_648])('id %p invalide => refus sans requête', async (id) => {
    const { service, calls } = setup(base);
    await expect(service.resolveMode(id, ALICE)).resolves.toBeNull();
    expect(calls).toEqual([]);
  });

  it('identité sans tenant => refus sans requête', async () => {
    const { service, calls } = setup(base);
    await expect(service.resolveMode(5, { ...ALICE, tenantId: undefined })).resolves.toBeNull();
    expect(calls).toEqual([]);
  });
});

describe('CollabAccessService : cloisonnement à deux tenants', () => {
  const docA: FakeDoc = { ...base };
  const docB: FakeDoc = { ...base, level: 5 };

  it('les lectures se font dans le contexte du tenant de l’utilisateur de la connexion', async () => {
    const { service, seenTenants } = setupTenants({ 1: { 5: docA }, 2: { 5: docB } });
    expect(getTenantContext()).toBeUndefined(); // aucun contexte hérité à l’appel
    await expect(service.resolveMode(5, ALICE)).resolves.toBe('write');
    await expect(service.resolveMode(5, { ...ALICE, userId: 9, tenantId: 2 })).resolves.toBe('write');
    expect(seenTenants).toEqual([1, 1, 1, 2, 2, 2]);
  });

  it('un document du tenant B est introuvable depuis le tenant A (même refus que l’inexistant)', async () => {
    const { service } = setupTenants({ 1: {}, 2: { 77: docB } });
    const fromA = await service.resolveMode(77, ALICE); // existe chez B seulement
    const unknown = await service.resolveMode(78, ALICE); // n’existe nulle part
    expect(fromA).toBeNull();
    expect(unknown).toBeNull();
    expect(fromA).toEqual(unknown);
  });

  it('le même identifiant de document désigne deux documents distincts selon le tenant', async () => {
    const { service } = setupTenants({
      1: { 5: { ...base, level: 2 } },
      2: { 5: { ...base, level: 4 } },
    });
    await expect(service.resolveMode(5, ALICE)).resolves.toBe('read');
    await expect(service.resolveMode(5, { ...ALICE, tenantId: 2 })).resolves.toBe('write');
  });
});
