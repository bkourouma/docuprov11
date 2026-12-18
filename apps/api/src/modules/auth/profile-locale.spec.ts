import 'reflect-metadata';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { PrismaService } from '../prisma/prisma.service';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth.types';
import { updateLocaleSchema } from './login.dto';

const baseRow = {
  userId: 7,
  username: 'jdoe',
  firstName: 'J',
  lastName: 'Doe',
  fullName: 'J Doe',
  email: null,
  phone: null,
  matricule: null,
  isAdmin: false,
  isDisabled: false,
  mustChangePwd: false,
  createdAt: new Date(0),
  role: null,
  confidentialite: null,
  userGroups: [],
};

function setup(row: Record<string, unknown> | null) {
  const findUnique = jest.fn(async () => row);
  const update = jest.fn(async (args: { where?: unknown; data: { locale: string } }) => ({ locale: args.data.locale }));
  const prisma = { appUser: { findUnique, update } } as unknown as PrismaService;
  const auth = new AuthService(prisma, {} as JwtService);
  const controller = new AuthController(auth, prisma);
  return { findUnique, update, auth, controller };
}

const user = { userId: 7, userGroupId: null } as unknown as AuthUser;

describe('locale dans /auth/profile et /auth/me', () => {
  it('getProfile expose la langue et la demande au select', async () => {
    const { auth, findUnique } = setup({ ...baseRow, locale: 'ar' });
    const out = await auth.getProfile(7);
    expect(out.locale).toBe('ar');
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ select: expect.objectContaining({ locale: true, username: true }) }),
    );
  });

  it('getProfile : valeur inattendue -> fr', async () => {
    const { auth } = setup({ ...baseRow, locale: 'zz' });
    expect((await auth.getProfile(7)).locale).toBe('fr');
  });

  it('me expose la langue, repli fr', async () => {
    const ok = setup({ ...baseRow, locale: 'es' });
    expect(((await ok.controller.me(user)) as { locale: string }).locale).toBe('es');
    const bad = setup({ ...baseRow, locale: null });
    expect(((await bad.controller.me(user)) as { locale: string }).locale).toBe('fr');
  });
});

describe('PATCH /auth/profile/locale', () => {
  const pipe = new ZodValidationPipe(updateLocaleSchema);

  it.each(['fr', 'en', 'es', 'ar'])('accepte %s', async (locale) => {
    const { controller, update } = setup(baseRow);
    const body = pipe.transform({ locale });
    await expect(controller.updateLocale(body, user)).resolves.toEqual({ locale });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 7 }, data: { locale } }),
    );
  });

  it.each([{ locale: 'de' }, { locale: '' }, { locale: 1 }, {}, null])('refuse %j (400)', (body) => {
    expect(() => pipe.transform(body)).toThrow(BadRequestException);
  });

  it('ne modifie que le compte du jeton, un userId du corps est ignore', async () => {
    const { controller, update } = setup(baseRow);
    const body = pipe.transform({ locale: 'en', userId: 99 });
    await controller.updateLocale(body, user);
    expect(update).toHaveBeenCalledTimes(1);
    expect(update.mock.calls[0]![0].where).toEqual({ userId: 7 });
  });

  it('compte introuvable -> 401', async () => {
    const { auth, update } = setup(baseRow);
    update.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'P2025' }));
    await expect(auth.updateLocale(7, 'en')).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
