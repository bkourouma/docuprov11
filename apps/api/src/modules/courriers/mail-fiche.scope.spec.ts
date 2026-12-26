import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MENU_SUIVI, MENU_SUIVI_DC } from '../roles/menu-catalog';
import { REQUIRE_MENU_KEY } from '../auth/require-menu.decorator';
import type { AuthUser } from '../auth/auth.types';
import { MailFicheService } from './mail-fiche.service';
import { MailsController } from './mails.controller';

// `@archivage/mailer` n'est pas compilé ici : le service de notifications est remplacé par un double.
jest.mock('../notifications/notifications.service', () => ({ NotificationsService: class {} }));

const user: AuthUser = { userId: 2, username: 'dc', isAdmin: false, userGroupId: 9 };
const now = new Date('2026-07-16T10:00:00.000Z');

describe('Fiche d’imputation — périmètre de suivi', () => {
  let prisma: { mail: { findFirst: jest.Mock } };
  let mails: { mailScope: jest.Mock };
  let service: MailFicheService;

  beforeEach(() => {
    prisma = { mail: { findFirst: jest.fn() } };
    mails = { mailScope: jest.fn().mockResolvedValue('imputed') };
    service = new MailFicheService(prisma as never, mails as never);
  });

  it.each(['renderPdf', 'renderDocx'] as const)(
    '%s : courrier non imputé à l’utilisateur => 403',
    async (methode) => {
      prisma.mail.findFirst.mockResolvedValue({ inputations: [] });
      await expect(service[methode](7, now, user)).rejects.toThrow(
        new ForbiddenException('Courrier hors de votre périmètre de suivi'),
      );
      expect(prisma.mail.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.mail.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { mailId: 7, isDeleted: false },
          select: expect.objectContaining({
            inputations: expect.objectContaining({ where: { userId: 9 } }),
          }),
        }),
      );
    },
  );

  it('courrier inexistant => 404 et non 403', async () => {
    prisma.mail.findFirst.mockResolvedValue(null);
    await expect(service.renderPdf(99, now, user)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('périmètre nul => 403', async () => {
    mails.mailScope.mockResolvedValue('none');
    prisma.mail.findFirst.mockResolvedValue({ inputations: [{ mailInputationId: 1 }] });
    await expect(service.renderPdf(7, now, user)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each([
    ['courrier imputé', 'imputed', [{ mailInputationId: 1 }]],
    ['suivi permanent', 'all', []],
  ])('%s : la fiche est préparée', async (_n, scope, inputations) => {
    mails.mailScope.mockResolvedValue(scope);
    prisma.mail.findFirst.mockResolvedValue({ inputations });
    const lecture = jest.spyOn(service, 'getFicheInputs').mockRejectedValue(new Error('rendu'));
    await expect(service.renderPdf(7, now, user)).rejects.toThrow('rendu');
    expect(lecture).toHaveBeenCalled();
  });

  it.each(['fichePdf', 'ficheDocx'] as const)('%s : ouverte aux deux menus de suivi', (handler) => {
    expect(Reflect.getMetadata(REQUIRE_MENU_KEY, MailsController.prototype[handler])).toEqual([
      MENU_SUIVI,
      MENU_SUIVI_DC,
    ]);
  });
});
