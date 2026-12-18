import { currentTenantId, runAsTenant } from '@archivage/db';

// Faux transport : on capture ce que le mailer reçoit, sans SMTP.
const sent: Array<Record<string, unknown>> = [];
let mailerEnabled = true;
let mailerSucceeds = true;
jest.mock('@archivage/mailer', () => {
  const actual = jest.requireActual('@archivage/mailer');
  return {
    ...actual,
    createMailer: jest.fn(() => ({
      get enabled() {
        return mailerEnabled;
      },
      send: jest.fn(async (input: Record<string, unknown>) => {
        if (!mailerEnabled) return false;
        sent.push(input);
        return mailerSucceeds;
      }),
      close: jest.fn(),
    })),
  };
});

import { EmailService } from './email.service';

/** Réglages par tenant : l'identité dépend du tenant du contexte, comme le vrai service. */
function createSettings() {
  const listeners: Array<(tenantId: number) => void> = [];
  return {
    listeners,
    brand: jest.fn(async () => ({
      orgName: `Org ${currentTenantId()}`,
      contactEmail: `contact${currentTenantId()}@org.ci`,
    })),
    inlineLogo: jest.fn(async () => ({
      content: Buffer.from(`logo-${currentTenantId()}`),
      contentType: 'image/png',
      filename: 'email-logo.png',
    })),
    onSettingsChanged: (l: (tenantId: number) => void) => listeners.push(l),
  };
}

describe('EmailService : identité par tenant et envoi transactionnel', () => {
  let settings: ReturnType<typeof createSettings>;
  let service: EmailService;
  const config = { get: jest.fn((k: string) => (k === 'SMTP_HOST' ? 'smtp.test' : undefined)) };

  const base = { to: 'a@x.ci', subject: 'Sujet', title: 'Titre', body: 'Corps' };

  beforeEach(() => {
    sent.length = 0;
    mailerEnabled = true;
    mailerSucceeds = true;
    settings = createSettings();
    service = new EmailService(config as never, settings as never);
  });

  describe('send (session)', () => {
    it('chaque tenant reçoit sa propre identité, jamais celle d’un autre', async () => {
      await runAsTenant(1, () => service.send({ ...base }));
      await runAsTenant(2, () => service.send({ ...base }));

      expect((sent[0].brand as { orgName: string }).orgName).toBe('Org 1');
      expect((sent[1].brand as { orgName: string }).orgName).toBe('Org 2');
      expect((sent[0].inlineLogo as { content: Buffer }).content.toString()).toBe('logo-1');
      expect((sent[1].inlineLogo as { content: Buffer }).content.toString()).toBe('logo-2');
    });

    it('expéditeur par tenant : fromName et replyTo propres à chaque tenant', async () => {
      await runAsTenant(1, () => service.send({ ...base }));
      await runAsTenant(2, () => service.send({ ...base }));
      expect(sent[0]).toMatchObject({ fromName: 'Org 1', replyTo: 'contact1@org.ci' });
      expect(sent[1]).toMatchObject({ fromName: 'Org 2', replyTo: 'contact2@org.ci' });
    });

    it('sans identité (repli produit) : ni fromName ni replyTo', async () => {
      await service.send({ ...base });
      expect(sent[0]).not.toHaveProperty('fromName');
      expect(sent[0]).not.toHaveProperty('replyTo');
    });

    it('sans e-mail de contact : fromName seul', async () => {
      settings.brand.mockResolvedValueOnce({ orgName: 'Org seule', contactEmail: ' ' } as never);
      await runAsTenant(1, () => service.send({ ...base }));
      expect(sent[0]).toMatchObject({ fromName: 'Org seule' });
      expect(sent[0]).not.toHaveProperty('replyTo');
    });

    it('le cache est par tenant : une lecture par tenant, pas par envoi', async () => {
      for (let i = 0; i < 3; i++) await runAsTenant(1, () => service.send({ ...base }));
      await runAsTenant(2, () => service.send({ ...base }));
      expect(settings.brand).toHaveBeenCalledTimes(2);
    });

    it('le cache expire après 60 s', async () => {
      const now = jest.spyOn(Date, 'now');
      now.mockReturnValue(1_000_000);
      await runAsTenant(1, () => service.send({ ...base }));
      now.mockReturnValue(1_000_000 + 59_000);
      await runAsTenant(1, () => service.send({ ...base }));
      expect(settings.brand).toHaveBeenCalledTimes(1);
      now.mockReturnValue(1_000_000 + 61_000);
      await runAsTenant(1, () => service.send({ ...base }));
      expect(settings.brand).toHaveBeenCalledTimes(2);
      now.mockRestore();
    });

    it('un changement de réglages invalide le cache de CE tenant seulement', async () => {
      await runAsTenant(1, () => service.send({ ...base }));
      await runAsTenant(2, () => service.send({ ...base }));
      expect(settings.brand).toHaveBeenCalledTimes(2);

      settings.listeners.forEach((l) => l(1));

      await runAsTenant(1, () => service.send({ ...base }));
      await runAsTenant(2, () => service.send({ ...base }));
      expect(settings.brand).toHaveBeenCalledTimes(3);
    });

    it('le cache est borné', async () => {
      for (let id = 1; id <= 250; id++) await runAsTenant(id, () => service.send({ ...base }));
      const cache = (service as unknown as { brandCache: Map<number, unknown> }).brandCache;
      expect(cache.size).toBeLessThanOrEqual(200);
      expect(cache.has(250)).toBe(true);
      expect(cache.has(1)).toBe(false);
    });

    it('sans contexte tenant : identité d’environnement, aucune lecture de réglage', async () => {
      await expect(service.send({ ...base })).resolves.toBe(true);
      expect(settings.brand).not.toHaveBeenCalled();
      expect(sent[0].brand).toBeUndefined();
    });

    it('une lecture de réglage en échec ne fait pas échouer l’envoi', async () => {
      settings.brand.mockRejectedValueOnce(new Error('base injoignable'));
      await expect(runAsTenant(1, () => service.send({ ...base }))).resolves.toBe(true);
      expect(sent[0].brand).toBeUndefined();
    });
  });

  describe('sendTransactional', () => {
    it('tenant A puis tenant B : identités différentes, sans contexte de session', async () => {
      await service.sendTransactional({ ...base, tenantId: 1 });
      await service.sendTransactional({ ...base, tenantId: 2 });

      expect((sent[0].brand as { orgName: string }).orgName).toBe('Org 1');
      expect((sent[1].brand as { orgName: string }).orgName).toBe('Org 2');
      expect((sent[0].inlineLogo as { content: Buffer }).content.toString()).toBe('logo-1');
      expect((sent[1].inlineLogo as { content: Buffer }).content.toString()).toBe('logo-2');
    });

    it('expéditeur par tenant en transactionnel ; absent sans tenantId', async () => {
      await service.sendTransactional({ ...base, tenantId: 1 });
      await service.sendTransactional({ ...base, tenantId: 2 });
      await service.sendTransactional({ ...base });
      expect(sent[0]).toMatchObject({ fromName: 'Org 1', replyTo: 'contact1@org.ci' });
      expect(sent[1]).toMatchObject({ fromName: 'Org 2', replyTo: 'contact2@org.ci' });
      expect(sent[2]).not.toHaveProperty('fromName');
      expect(sent[2]).not.toHaveProperty('replyTo');
    });

    it('le tenant demandé l’emporte sur le contexte de la requête en cours', async () => {
      await runAsTenant(7, () => service.sendTransactional({ ...base, tenantId: 2 }));
      expect((sent[0].brand as { orgName: string }).orgName).toBe('Org 2');
    });

    it('sans tenantId : identité par défaut du produit, aucune lecture de réglage', async () => {
      await expect(service.sendTransactional({ ...base })).resolves.toBe(true);
      await expect(service.sendTransactional({ ...base, tenantId: null })).resolves.toBe(true);
      expect(settings.brand).not.toHaveBeenCalled();
      expect(settings.inlineLogo).not.toHaveBeenCalled();
      expect(sent[0].brand).toBeUndefined();
      expect(sent[0].inlineLogo).toBeUndefined();
    });

    it('SMTP désactivé : false, sans exception ni lecture de réglage', async () => {
      mailerEnabled = false;
      await expect(service.sendTransactional({ ...base, tenantId: 1 })).resolves.toBe(false);
      expect(settings.brand).not.toHaveBeenCalled();
      expect(sent).toHaveLength(0);
    });

    it('échec d’envoi ou de lecture : false, jamais de rejet', async () => {
      mailerSucceeds = false;
      await expect(service.sendTransactional({ ...base, tenantId: 1 })).resolves.toBe(false);

      mailerSucceeds = true;
      await expect(service.sendTransactional({ ...base, tenantId: -5 })).resolves.toBe(false);
    });

    it('lien relatif transmis au mailer (préfixé par APP_BASE_URL), URL absolue utilisée telle quelle', async () => {
      await service.sendTransactional({ ...base, link: '/invitation/abc' });
      await service.sendTransactional({ ...base, link: 'https://app.exemple.ci/reset?t=xyz' });
      await service.sendTransactional({ ...base });

      expect(sent[0]).toMatchObject({ link: '/invitation/abc' });
      expect(sent[0].actionUrl).toBeUndefined();
      expect(sent[1]).toMatchObject({ actionUrl: 'https://app.exemple.ci/reset?t=xyz' });
      expect(sent[1].link).toBeUndefined();
      expect(sent[2].link).toBeUndefined();
      expect(sent[2].actionUrl).toBeUndefined();
    });

    it('ne journalise jamais le lien (jeton) en cas d’échec', async () => {
      const warn = jest
        .spyOn((service as unknown as { logger: { warn: () => void } }).logger, 'warn')
        .mockImplementation(() => undefined);
      mailerSucceeds = false;
      await service.sendTransactional({ ...base, tenantId: -1, link: 'https://x.ci/?token=SECRET' });
      for (const call of warn.mock.calls) expect(JSON.stringify(call)).not.toContain('SECRET');
    });

    it('transmet la langue, le libellé du bouton et la note de bas de page', async () => {
      await service.sendTransactional({
        ...base,
        locale: 'en',
        actionLabel: 'Accept',
        footerNote: 'Note',
      });
      expect(sent[0]).toMatchObject({
        locale: 'en',
        actionLabel: 'Accept',
        footerNote: 'Note',
        subject: 'Sujet',
      });
    });
  });
});
