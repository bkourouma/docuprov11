import { ConflictException, ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';

// Le contexte plateforme n'a pas de sens sans base : on exécute directement la fonction.
jest.mock('@archivage/db', () => ({ runAsPlatform: <T>(fn: () => T) => fn() }));

const uniqueError = () => Object.assign(new Error('unique'), { code: 'P2002' });
const fkError = () => Object.assign(new Error('fk'), { code: 'P2003' });

interface Mocks {
  appUser: Record<string, jest.Mock>;
  account: Record<string, jest.Mock>;
  appUserGroup: Record<string, jest.Mock>;
  $transaction: jest.Mock;
}

function build(): { service: UsersService; prisma: Mocks } {
  const prisma: Mocks = {
    appUser: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({ userId: 7, username: 'nouveau' }),
      delete: jest.fn().mockResolvedValue({}),
    },
    account: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    appUserGroup: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
  const service = new UsersService(prisma as never);
  return { service, prisma };
}

const target = { username: 'ancien', firstName: 'A', lastName: 'B', accountId: 42 };
const createInput = {
  username: 'jean',
  firstName: 'Jean',
  lastName: 'Dupont',
  email: 'jean@exemple.test',
  password: 'un-mot-de-passe-long-1',
};

describe('UsersService — création (FR-056)', () => {
  it('conflit local et conflit ailleurs sur la plateforme : exactement la même réponse 409', async () => {
    const local = build();
    local.prisma.appUser.findFirst.mockResolvedValue({ userId: 1 });
    const localError = await local.service.createUser(createInput).catch((e: unknown) => e);

    const ailleurs = build();
    ailleurs.prisma.appUser.create.mockRejectedValue(uniqueError());
    const remoteError = await ailleurs.service.createUser(createInput).catch((e: unknown) => e);

    expect(localError).toBeInstanceOf(ConflictException);
    expect(remoteError).toBeInstanceOf(ConflictException);
    expect((remoteError as ConflictException).getResponse()).toEqual(
      (localError as ConflictException).getResponse(),
    );
  });

  it('une autre erreur de base n’est pas transformée en conflit', async () => {
    const { service, prisma } = build();
    prisma.appUser.create.mockRejectedValue(new Error('panne'));
    await expect(service.createUser(createInput)).rejects.toThrow('panne');
  });
});

describe('UsersService — changement d’identifiant', () => {
  it('propage le login du compte dans la même transaction', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(target);
    prisma.account.findUnique.mockResolvedValue({ isOperator: false, _count: { memberships: 1 } });

    await service.updateUser(7, { username: 'nouveau' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.appUser.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ username: 'nouveau' }) }),
    );
    expect(prisma.account.update).toHaveBeenCalledWith({
      where: { accountId: 42 },
      data: { login: 'nouveau' },
    });
  });

  it('refuse un compte rattaché à plusieurs tenants, sans rien écrire', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(target);
    prisma.account.findUnique.mockResolvedValue({ isOperator: false, _count: { memberships: 2 } });

    await expect(service.updateUser(7, { username: 'nouveau' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('refuse un compte exploitant', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(target);
    prisma.account.findUnique.mockResolvedValue({ isOperator: true, _count: { memberships: 1 } });

    await expect(service.updateUser(7, { username: 'nouveau' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('refuse si le compte est introuvable (comptage impossible)', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(target);
    prisma.account.findUnique.mockResolvedValue(null);

    await expect(service.updateUser(7, { username: 'nouveau' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('conflit local et conflit sur le login du compte : même réponse 409', async () => {
    const local = build();
    local.prisma.appUser.findUnique.mockResolvedValue(target);
    local.prisma.appUser.findFirst.mockResolvedValue({ userId: 3 });
    const localError = await local.service
      .updateUser(7, { username: 'pris' })
      .catch((e: unknown) => e);

    const ailleurs = build();
    ailleurs.prisma.appUser.findUnique.mockResolvedValue(target);
    ailleurs.prisma.account.findUnique.mockResolvedValue({
      isOperator: false,
      _count: { memberships: 1 },
    });
    ailleurs.prisma.account.update.mockRejectedValue(uniqueError());
    const remoteError = await ailleurs.service
      .updateUser(7, { username: 'pris' })
      .catch((e: unknown) => e);

    expect(localError).toBeInstanceOf(ConflictException);
    expect(remoteError).toBeInstanceOf(ConflictException);
    expect((remoteError as ConflictException).getResponse()).toEqual(
      (localError as ConflictException).getResponse(),
    );
  });

  it('sans changement d’identifiant : ni lecture du compte ni transaction', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(target);

    await service.updateUser(7, { firstName: 'Z' });

    expect(prisma.account.findUnique).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.appUser.update).toHaveBeenCalledTimes(1);
  });
});

describe('UsersService — suppression', () => {
  it('supprime le compte devenu orphelin, jamais un compte exploitant', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue({ username: 'jean', accountId: 42 });

    await expect(service.deleteUser(7)).resolves.toEqual({ deleted: true });
    expect(prisma.account.deleteMany).toHaveBeenCalledWith({
      where: { accountId: 42, isOperator: false },
    });
  });

  it('ignore la violation de clé étrangère (appartenance restante ailleurs)', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue({ username: 'jean', accountId: 42 });
    prisma.account.deleteMany.mockRejectedValue(fkError());

    await expect(service.deleteUser(7)).resolves.toEqual({ deleted: true });
  });

  it('ignore aussi la violation restrict_violation (23001) remontée en erreur inconnue', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue({ username: 'jean', accountId: 42 });
    prisma.account.deleteMany.mockRejectedValue(
      new Error('ConnectorError { PostgresError { code: "23001", message: "restrict" } }'),
    );

    await expect(service.deleteUser(7)).resolves.toEqual({ deleted: true });
  });

  it('remonte une autre erreur du nettoyage du compte', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue({ username: 'jean', accountId: 42 });
    prisma.account.deleteMany.mockRejectedValue(new Error('panne'));

    await expect(service.deleteUser(7)).rejects.toThrow('panne');
  });
});
