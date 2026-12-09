import type { PrismaService } from '../modules/prisma/prisma.service';
import { UserLocaleService } from './user-locale.service';

function setup(impl: () => Promise<unknown>) {
  const findUnique = jest.fn(impl);
  const service = new UserLocaleService({ appUser: { findUnique } } as unknown as PrismaService);
  return { service, findUnique };
}

describe('UserLocaleService.localeOfUser', () => {
  it('id numerique : lit app_user.locale', async () => {
    const { service, findUnique } = setup(async () => ({ locale: 'es' }));
    await expect(service.localeOfUser(42)).resolves.toBe('es');
    expect(findUnique).toHaveBeenCalledWith({ where: { userId: 42 }, select: { locale: true } });
  });

  it('objet avec locale : aucune requete', async () => {
    const { service, findUnique } = setup(async () => ({ locale: 'en' }));
    await expect(service.localeOfUser({ userId: 1, locale: 'ar' })).resolves.toBe('ar');
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('objet avec userId sans locale : lecture', async () => {
    const { service, findUnique } = setup(async () => ({ locale: 'en' }));
    await expect(service.localeOfUser({ userId: 5 })).resolves.toBe('en');
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it('inconnu, null, undefined, objet vide -> fr', async () => {
    const { service } = setup(async () => null);
    await expect(service.localeOfUser(404)).resolves.toBe('fr');
    await expect(service.localeOfUser(null)).resolves.toBe('fr');
    await expect(service.localeOfUser(undefined)).resolves.toBe('fr');
    await expect(service.localeOfUser({})).resolves.toBe('fr');
  });

  it('valeur invalide (objet ou base) -> fr', async () => {
    await expect(setup(async () => ({ locale: 'zz' })).service.localeOfUser(1)).resolves.toBe('fr');
    await expect(setup(async () => ({})).service.localeOfUser({ locale: 'xx' })).resolves.toBe('fr');
    await expect(setup(async () => ({})).service.localeOfUser({ locale: null })).resolves.toBe('fr');
  });

  it('echec Prisma -> fr', async () => {
    const { service } = setup(async () => {
      throw new Error('db down');
    });
    await expect(service.localeOfUser(1)).resolves.toBe('fr');
  });
});
