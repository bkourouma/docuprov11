// Extension posée sur le VRAI client Prisma généré, sans base : une seconde extension, appliquée
// APRÈS celle du cloisonnement, capture les arguments qui partiraient vers le moteur et
// interrompt la requête avant toute connexion.
import {
  createTenantExtension,
  Prisma,
  PrismaClient,
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  TenantViolationError,
} from '@archivage/db';

class Captured extends Error {
  constructor(
    readonly model: string | undefined,
    readonly operation: string,
    readonly args: unknown,
  ) {
    super('capturé');
  }
}

// Adresse jamais contactée : la capture interrompt chaque requête avant la connexion.
const base = new PrismaClient({ datasourceUrl: 'postgresql://nobody@127.0.0.1:1/none' });
const client = base.$extends(createTenantExtension()).$extends({
  query: {
    $allOperations({ model, operation, args }) {
      throw new Captured(model, operation, args);
    },
  },
});

async function captured(run: () => PromiseLike<unknown>): Promise<Captured> {
  try {
    await run();
  } catch (error) {
    if (error instanceof Captured) return error;
    throw error;
  }
  throw new Error('requête non interceptée');
}

afterAll(() => base.$disconnect());

describe('extension de cloisonnement sur le client généré', () => {
  it('modèle tenant : where et données cloisonnés avant le moteur', async () => {
    const read = await captured(() =>
      runAsTenant(4, () => client.document.findUnique({ where: { documentId: 10 } })),
    );
    expect(read).toMatchObject({ model: 'Document', operation: 'findUnique' });
    expect(read.args).toEqual({ where: { documentId: 10, tenantId: 4 } });

    const write = await captured(() =>
      runAsTenant(4, () =>
        client.fileType.create({ data: { extension: 'pdf', friendlyName: 'PDF' } }),
      ),
    );
    expect(write.args).toEqual({ data: { extension: 'pdf', friendlyName: 'PDF', tenantId: 4 } });
  });

  it('hors contexte : refus avant le moteur, y compris pour le SQL brut', async () => {
    await expect(client.document.findMany()).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(client.$queryRaw`SELECT 1`).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(client.$executeRawUnsafe('SELECT 1')).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    await expect(client.$queryRawUnsafe('SELECT 1')).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    await expect(client.$executeRaw(Prisma.sql`SELECT 1`)).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
  });

  it('SQL brut en contexte : transmis tel quel', async () => {
    const raw = await captured(() => runAsTenant(4, () => client.$queryRaw`SELECT 1`));
    expect(raw).toMatchObject({ model: undefined, operation: '$queryRaw' });
    const rawPlatform = await captured(() =>
      runAsPlatform(() => client.$executeRawUnsafe('SELECT 1')),
    );
    expect(rawPlatform.operation).toBe('$executeRawUnsafe');
  });

  it('contexte plateforme : modèle tenant refusé, modèle plateforme libre', async () => {
    await expect(runAsPlatform(() => client.document.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
    const tenants = await captured(() => runAsPlatform(() => client.tenant.findMany()));
    expect(tenants).toMatchObject({ model: 'Tenant', operation: 'findMany', args: {} });
  });

  it('contexte tenant : modèle plateforme refusé', async () => {
    await expect(runAsTenant(4, () => client.account.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
  });
});
