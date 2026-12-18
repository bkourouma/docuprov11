// Campagne d'étanchéité — module `notifications` : boîte de réception, compteur, lecture, création,
// e-mail par tenant. Le transport SMTP est remplacé par une doublure du mailer (`createMailer`) ;
// le reste (service de notifications, service d'e-mail, identité par tenant) est réel.
import { runAsTenant } from '@archivage/db';

// Doublure du transport : on capture ce que le mailer reçoit, sans SMTP.
const mailerCalls: Array<Record<string, unknown>> = [];
jest.mock('@archivage/mailer', () => {
  const actual = jest.requireActual('@archivage/mailer');
  return {
    ...actual,
    createMailer: jest.fn(() => ({
      enabled: true,
      send: jest.fn(async (input: Record<string, unknown>) => {
        mailerCalls.push(input);
        return true;
      }),
      close: jest.fn(),
    })),
  };
});

import { EmailService } from '../../modules/notifications/email.service';
import { NotificationsController } from '../../modules/notifications/notifications.controller';
import { NotificationsModule } from '../../modules/notifications/notifications.module';
import { NotificationsService } from '../../modules/notifications/notifications.service';
import {
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  MISSING_ID,
  responseBody,
  type ForbiddenSet,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { probeForeignRoutes, sleep } from './helpers-b.fake';

const forbiddenWith = (other: TenantWorld, ids: number[]): ForbiddenSet => ({
  ids: { ...other.forbidden.ids, notificationId: ids },
  strings: other.forbidden.strings,
});

describeCampaign(
  {
    module: 'notifications',
    title: 'notifications (boîte de réception, e-mail par tenant)',
    modules: [NotificationsModule],
    env: { SMTP_HOST: 'smtp.campagne.test', SMTP_FROM: 'noreply@campagne.test' },
  },
  (c) => {
    /** Notification du collaborateur `reader` du tenant, au message marqué ; renvoie son identifiant. */
    const seed = async (s: Scenario, tenant: TenantWorld, who: 'reader' | 'admin' = 'reader'): Promise<number> => {
      const row = await s.asTenant(tenant, () =>
        s.get(NotificationsService).create({ recipientUserGroupId: tenant.users[who].userGroupId, message: `Alerte ${tenant.marker}` }),
      );
      if (!row) throw new Error('notification non créée');
      return row.notificationId;
    };

    c.scenario('liste', 'boîte de réception : seulement les notifications du tenant et de l’acteur', async (s) => {
      const service = s.get(NotificationsService);
      await s.bothWays(async ({ self, other }) => {
        const mine = await seed(s, self);
        const theirs = await seed(s, other);
        const inbox = await s.asTenant(self, () => service.list(self.users.reader.userGroupId, { pageSize: 100 }), 'reader');
        s.noLeak(inbox, forbiddenWith(other, [theirs]), 'boîte de réception');
        const count = await s.asTenant(self, () => service.unreadCount(self.users.reader.userGroupId), 'reader');
        s.check(3);
        expect(inbox.rows.map((r) => r.notificationId)).toContain(mine);
        expect(inbox.rows.map((r) => r.notificationId)).not.toContain(theirs);
        expect(count).toBe(inbox.unread);
        // L'identifiant d'acteur de l'autre tenant ne donne rien dans ce tenant.
        const foreignActor = await s.asTenant(self, () => service.list(other.users.reader.userGroupId, { pageSize: 100 }), 'reader');
        s.check(2);
        expect(foreignActor.total).toBe(0);
        expect(foreignActor.rows).toEqual([]);
      });
    });

    c.scenario('ecriture', 'création : destinataire d’un autre tenant ignoré, comme un destinataire inexistant', async (s) => {
      const service = s.get(NotificationsService);
      await s.bothWays(async ({ self, other }) => {
        const before = await s.asTenant(other, () => service.list(other.users.reader.userGroupId, { pageSize: 100 }), 'reader');
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => service.create({ recipientUserGroupId: id, message: 'Ne doit arriver nulle part' })),
          other.users.reader.userGroupId,
          { status: 'ok' },
        );
        const many = await s.asTenant(self, () =>
          service.createMany([other.users.reader.userGroupId, other.users.admin.userGroupId, MISSING_ID], 'Ne doit arriver nulle part'),
        );
        const after = await s.asTenant(other, () => service.list(other.users.reader.userGroupId, { pageSize: 100 }), 'reader');
        s.check(2);
        expect(many).toEqual({ count: 0 });
        expect(after.total).toBe(before.total);
      });
    });

    c.scenario('ecriture', 'lecture et « tout lire » : la notification ou la boîte d’un autre tenant n’est pas touchée', async (s) => {
      const service = s.get(NotificationsService);
      await s.bothWays(async ({ self, other }) => {
        const theirs = await seed(s, other);
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => service.markRead(id, other.users.reader.userGroupId, new Date())),
          theirs,
          { status: 'ok' },
        );
        // Même avec l'identifiant d'acteur de l'autre tenant, dans mon contexte.
        const res = await s.asTenant(self, () => service.markAllRead(other.users.reader.userGroupId, new Date()));
        const still = await s.asTenant(other, () => service.list(other.users.reader.userGroupId, { unreadOnly: true, pageSize: 100 }), 'reader');
        s.check(2);
        expect(res).toEqual({ updated: 0 });
        expect(still.rows.map((r) => r.notificationId)).toContain(theirs);
      });
    });

    c.scenario('ecriture', 'e-mail : identité (nom, contact) du tenant du contexte, jamais celle de l’autre', async (s) => {
      const email = s.get(EmailService);
      await s.bothWays(async () => undefined);
      const { A, B } = s.world;
      for (const t of [A, B]) {
        await s.asTenant(t, () =>
          s.capp.prisma.emailTemplateSetting.updateMany({ data: { contactEmail: `contact-${t.key.toLowerCase()}@${t.marker.toLowerCase()}.test` } }),
        );
        email.invalidateBrand(t.tenantId);
      }
      // Envois alternés (le cache d'identité est par tenant).
      for (const t of [A, B, A, B]) {
        mailerCalls.length = 0;
        const other = t === A ? B : A;
        const ok = await runAsTenant(t.tenantId, () => email.send({ to: 'x@campagne.test', subject: 'S', title: 'T', body: 'B' } as never));
        const call = mailerCalls[0] as { replyTo?: string; brand?: { contactEmail?: string } } | undefined;
        s.check(4);
        expect(ok).toBe(true);
        expect(call?.brand?.contactEmail).toBe(`contact-${t.key.toLowerCase()}@${t.marker.toLowerCase()}.test`);
        expect(call?.replyTo).toBe(call?.brand?.contactEmail);
        s.noLeak(call, other, 'message transmis au transport');
      }
    });

    c.scenario('ecriture', 'e-mail de notification : seulement l’adresse du destinataire du tenant', async (s) => {
      const service = s.get(NotificationsService);
      await s.bothWays(async ({ self, other }) => {
        // Chaque lecteur a une adresse ; une notification du tenant n'écrit qu'à la sienne.
        for (const t of [self, other]) {
          await s.asTenant(t, () =>
            s.capp.prisma.appUser.update({ where: { userId: t.users.reader.userId }, data: { email: `lecteur.${t.marker.toLowerCase()}@campagne.test` }, select: { userId: true } }),
          );
        }
        mailerCalls.length = 0;
        await s.asTenant(self, () =>
          service.createMany([self.users.reader.userGroupId, other.users.reader.userGroupId], `Message ${self.marker}`),
        );
        for (let i = 0; i < 20 && mailerCalls.length === 0; i++) await sleep(100);
        await sleep(200);
        const recipients = mailerCalls.map((m) => m.to);
        s.check(2);
        expect(recipients).toEqual([`lecteur.${self.marker.toLowerCase()}@campagne.test`]);
        expect(JSON.stringify(recipients)).not.toContain(other.marker.toLowerCase());
      });
    });

    // ── HTTP ────────────────────────────────────────────────────────────────────────────────
    c.scenario('liste', 'HTTP : boîte de réception, compteur, jeton de l’autre tenant', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        await seed(s, self);
        const theirs = await seed(s, other);
        const token = s.token(self, 'reader');
        const inbox = await s.http.get('/notifications?pageSize=100', token);
        const count = await s.http.get('/notifications/unread-count', token);
        s.check(3);
        expect(inbox.status).toBe(200);
        s.noLeak(responseBody(inbox), forbiddenWith(other, [theirs]), 'GET /notifications');
        expect((count.body as { count: number }).count).toBe((inbox.body as { unread: number }).unread);
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : lecture d’une notification de l’autre tenant = réponse d’une notification inexistante', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const theirs = await seed(s, other);
        const token = s.token(self, 'reader');
        await expectIndistinguishableHttp((id) => s.http.patch(`/notifications/${id}/read`, token), theirs, { status: 'ok' });
        const stillUnread = await s.asTenant(other, () => s.get(NotificationsService).list(other.users.reader.userGroupId, { unreadOnly: true }), 'reader');
        s.check();
        expect(stillUnread.rows.map((r) => r.notificationId)).toContain(theirs);
      });
    }, 'http');

    c.scenario('lecture', 'toutes les routes du module avec l’identifiant d’une notification de l’autre tenant', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const theirs = await seed(s, other);
        const played = await probeForeignRoutes(s, [NotificationsController], {
          token: s.token(self, 'reader'),
          foreignId: theirs,
          other,
          status: 200,
        });
        s.check();
        expect(played).toBeGreaterThanOrEqual(2);
        const still = await s.asTenant(other, () => s.get(NotificationsService).list(other.users.reader.userGroupId, { unreadOnly: true }), 'reader');
        s.check();
        expect(still.rows.map((r) => r.notificationId)).toContain(theirs);
      });
    }, 'http');
  },
);
