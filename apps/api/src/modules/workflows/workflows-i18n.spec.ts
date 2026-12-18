// `@archivage/mailer` (dépendance d'EmailService) n'est pas compilé dans cet espace de travail : double minimal.
jest.mock('../notifications/notifications.service', () => ({ NotificationsService: class {} }));

import type { ArgumentsHost } from '@nestjs/common';
import { NotFoundException } from '@nestjs/common';
import { AllExceptionsFilter } from '../../common/all-exceptions.filter';
import { type Locale, runWithLocale } from '../../i18n';
import type { NotificationsService } from '../notifications/notifications.service';
import type { PrismaService } from '../prisma/prisma.service';
import { WfEngineError } from './engine/engine.types';
import { WorkflowEventsPublisher } from './extension/workflow-events';
import { WorkflowNotificationsListener } from './extension/workflow-notifications.listener';
import { inTenant } from './tenant-test-kit';
import { toHttpException } from './workflow-errors';

/** Réponse JSON produite par le filtre global pour `err`, dans la langue `locale`. */
function render(locale: Locale, err: unknown): { code: number; message: unknown } {
  let out: { code: number; message: unknown } = { code: 0, message: null };
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status: () => ({ json: (b: { code: number; message: unknown }) => (out = b) }) }),
    }),
  } as unknown as ArgumentsHost;
  runWithLocale(locale, () => new AllExceptionsFilter().catch(err, host));
  return out;
}

describe('workflows : messages traduits (en, es, ar) et français inchangé', () => {
  it('message statique d’une exception Nest', () => {
    const err = new NotFoundException('Workflow introuvable.');
    expect(render('fr', err).message).toBe('Workflow introuvable.');
    expect(render('en', err).message).toBe('Workflow not found.');
    expect(render('es', err).message).toBe('Flujo de trabajo no encontrado.');
    expect(render('ar', err).message).toBe('سير العمل غير موجود.');
  });

  it('erreur du moteur portée par un corps {message, code} : code inchangé, message traduit', () => {
    const err = toHttpException(new WfEngineError('FORBIDDEN', "Vous n'êtes pas le bénéficiaire de cette tâche."));
    const fr = render('fr', err) as { code: number; message: unknown; errorCode?: string };
    expect(fr).toMatchObject({ code: 403, message: "Vous n'êtes pas le bénéficiaire de cette tâche.", errorCode: 'FORBIDDEN' });
    const en = render('en', err) as { message: unknown; errorCode?: string };
    expect(en.message).toBe('You are not the beneficiary of this task.');
    expect(en.errorCode).toBe('FORBIDDEN');
    expect(render('ar', err).message).toBe('أنت لست المستفيد من هذه المهمة.');
  });
});

describe('WorkflowNotificationsListener : langue du destinataire', () => {
  function setup(locales: Record<number, string>) {
    const notifications = { create: jest.fn().mockResolvedValue({}) };
    const prisma = {
      appUserGroup: {
        findMany: jest.fn(async (args: { where: { userGroupId?: { in: number[] } } }) =>
          (args.where.userGroupId?.in ?? []).map((id) => ({ userGroupId: id, user: { locale: locales[id] ?? 'fr' } })),
        ),
      },
    };
    const listener = inTenant(
      new WorkflowNotificationsListener(
        new WorkflowEventsPublisher(),
        notifications as unknown as NotificationsService,
        prisma as unknown as PrismaService,
      ),
    );
    return { notifications, listener };
  }

  it('traduit le message de l’événement par destinataire (clé + variables)', async () => {
    const { notifications, listener } = setup({ 7: 'en', 8: 'es', 9: 'ar', 10: 'fr' });
    const event = {
      type: 'instance.completed' as const,
      instanceId: '1',
      message: 'Le workflow « Achats » est terminé.',
      messageKey: 'Le workflow « {name} » est terminé.',
      messageVars: { name: 'Achats' },
    };
    for (const id of [7, 8, 9, 10]) await listener.handle([{ ...event, startedBy: id }]);
    const sent = notifications.create.mock.calls.map((c) => c[0].message);
    expect(sent).toEqual([
      'Workflow “Achats” is completed.',
      'El flujo de trabajo «Achats» ha terminado.',
      'اكتمل سير العمل «Achats».',
      'Le workflow « Achats » est terminé.',
    ]);
  });

  it('message de repli traduit ; français sans langue connue', async () => {
    const { notifications, listener } = setup({ 7: 'en' });
    await listener.handle([{ type: 'instance.cancelled', instanceId: '1', startedBy: 7 }]);
    await listener.handle([{ type: 'instance.cancelled', instanceId: '1', startedBy: 99 }]);
    expect(notifications.create.mock.calls[0][0].message).toBe('Your workflow has been cancelled.');
    expect(notifications.create.mock.calls[1][0].message).toBe('Votre workflow a été annulé.');
  });
});
