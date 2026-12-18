import { TenantContextMissingError } from '@archivage/db';
import { PRISMA_CLIENT_OPTIONS, PrismaService } from './prisma.service';

describe('PrismaService (client étendu)', () => {
  // URL factice : aucune connexion ne doit être tentée par ces tests.
  const service = new PrismaService({ datasourceUrl: 'postgresql://u:p@127.0.0.1:1/factice' });

  it('expose le cycle de vie et les méthodes du client', () => {
    expect(typeof service.$connect).toBe('function');
    expect(typeof service.$disconnect).toBe('function');
    expect(typeof service.$transaction).toBe('function');
    expect(typeof service.$queryRaw).toBe('function');
    expect(typeof service.onModuleInit).toBe('function');
    expect(typeof service.onModuleDestroy).toBe('function');
  });

  it('refuse une requête sur un modèle tenant sans contexte, avant toute connexion', async () => {
    await expect(service.document.findMany()).rejects.toBeInstanceOf(TenantContextMissingError);
  });

  it('refuse le SQL brut sans contexte', async () => {
    await expect(service.$queryRawUnsafe('SELECT 1')).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
  });
});

describe('PrismaService injecté par Nest', () => {
  it('est résolu par la classe et garde ses crochets de cycle de vie', async () => {
    const { Test } = await import('@nestjs/testing');
    const moduleRef = await Test.createTestingModule({
      providers: [
        PrismaService,
        {
          provide: PRISMA_CLIENT_OPTIONS,
          useValue: { datasourceUrl: 'postgresql://u:p@127.0.0.1:1/x' },
        },
      ],
    }).compile();
    const injected = moduleRef.get(PrismaService);
    expect(typeof injected.onModuleInit).toBe('function');
    expect(typeof injected.$transaction).toBe('function');
    await expect(injected.document.count()).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});
