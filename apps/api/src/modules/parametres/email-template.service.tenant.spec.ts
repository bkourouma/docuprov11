import { NotFoundException } from '@nestjs/common';
import { runAsTenant } from '@archivage/db';
import { mkdir, mkdtemp, readFile, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AuthUser } from '../auth/auth.types';
import { EmailTemplateService } from './email-template.service';
import { createTenantAwarePrisma } from './email-template-setting.fake';

const user: AuthUser = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 1 };
const png = (txt: string) => ({ originalname: 'logo.png', buffer: Buffer.from(txt), size: txt.length });

describe('EmailTemplateService : réglage par tenant', () => {
  let archives: string;
  let prisma: ReturnType<typeof createTenantAwarePrisma>;
  let service: EmailTemplateService;
  const env: Record<string, string | undefined> = {};

  beforeEach(async () => {
    archives = await mkdtemp(join(tmpdir(), 'branding-tenant-'));
    prisma = createTenantAwarePrisma([
      { tenantId: 1, slug: 'alpha', status: 'active' },
      { tenantId: 2, slug: 'beta', status: 'active' },
      { tenantId: 3, slug: 'gamma', status: 'suspended' },
    ]);
    for (const k of Object.keys(env)) delete env[k];
    const config = {
      get: jest.fn((k: string) => env[k]),
      getOrThrow: jest.fn(() => archives),
    };
    service = new EmailTemplateService(prisma as never, config as never);
  });

  const as = <T>(tenantId: number, fn: () => Promise<T>) => runAsTenant(tenantId, fn);

  it('refuse toute lecture sans contexte tenant', async () => {
    await expect(service.get()).rejects.toThrow();
    await expect(service.brand()).rejects.toThrow();
    await expect(service.inlineLogo()).rejects.toThrow();
  });

  it('chaque tenant a sa propre ligne : A ne lit ni n’écrase celle de B', async () => {
    await as(1, () => service.update({ orgName: 'Organisation A' }, user));
    await as(2, () => service.update({ orgName: 'Organisation B' }, user));

    expect((await as(1, () => service.get())).orgName).toBe('Organisation A');
    expect((await as(2, () => service.get())).orgName).toBe('Organisation B');
    expect(prisma.rows.size).toBe(2);
  });

  it('upsert et lectures portent la clé tenantId du contexte, jamais un identifiant constant', async () => {
    await as(2, () => service.update({ orgName: 'B' }, user));
    expect(prisma.emailTemplateSetting.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenantId: 2 },
        create: expect.objectContaining({ tenantId: 2 }),
      }),
    );
    for (const c of prisma.calls) expect(c.where).toEqual({ tenantId: 2 });
    expect(JSON.stringify(prisma.calls)).not.toContain('emailTemplateSettingId');
  });

  it('le logo est rangé sous <ARCHIVES_PATH>/<tenantId>/_branding, un dossier par tenant', async () => {
    await as(1, () => service.uploadLogo(png('LOGO-A'), user));
    await as(2, () => service.uploadLogo(png('LOGO-B'), user));

    await expect(readFile(join(archives, '1', '_branding', 'email-logo.png'), 'utf8')).resolves.toBe(
      'LOGO-A',
    );
    await expect(readFile(join(archives, '2', '_branding', 'email-logo.png'), 'utf8')).resolves.toBe(
      'LOGO-B',
    );
    // Aucun dossier commun non préfixé.
    await expect(access(join(archives, '_branding'))).rejects.toThrow();
  });

  it('aucun repli vers l’ancien dossier _branding non préfixé', async () => {
    await mkdir(join(archives, '_branding'), { recursive: true });
    await writeFile(join(archives, '_branding', 'email-logo.png'), 'ANCIEN');
    prisma.seed(1, { logoFileName: 'email-logo.png' });

    expect(await as(1, () => service.inlineLogo())).toBeNull();
    await expect(as(1, () => service.getLogoTarget())).rejects.toBeInstanceOf(NotFoundException);
  });

  it('le logo embarqué du tenant A n’est jamais celui du tenant B', async () => {
    await as(1, () => service.uploadLogo(png('LOGO-A'), user));
    await as(2, () => service.uploadLogo(png('LOGO-B'), user));

    expect((await as(1, () => service.inlineLogo()))?.content.toString()).toBe('LOGO-A');
    expect((await as(2, () => service.inlineLogo()))?.content.toString()).toBe('LOGO-B');
  });

  it('un nom de fichier relu de la base qui sort du dossier est ignoré', async () => {
    await mkdir(join(archives, '1'), { recursive: true });
    await writeFile(join(archives, '1', 'secret.png'), 'HORS-DOSSIER');
    prisma.seed(1, { logoFileName: '../secret.png' });

    expect(await as(1, () => service.inlineLogo())).toBeNull();
    await expect(as(1, () => service.getLogoTarget())).rejects.toBeInstanceOf(NotFoundException);
  });

  it('repli sur MAIL_* quand le tenant n’a rien saisi, la ligne du tenant l’emporte sinon', async () => {
    env.MAIL_ORG_NAME = 'Organisation par défaut';
    await as(2, () => service.update({ orgName: 'Organisation B' }, user));

    expect((await as(1, () => service.brand())).orgName).toBe('Organisation par défaut');
    expect((await as(2, () => service.brand())).orgName).toBe('Organisation B');
  });

  it('notifie les écouteurs du seul tenant modifié (update, dépôt, suppression)', async () => {
    const seen: number[] = [];
    service.onSettingsChanged((id) => seen.push(id));

    await as(2, () => service.update({ orgName: 'B' }, user));
    await as(2, () => service.uploadLogo(png('X'), user));
    await as(2, () => service.deleteLogo(user));

    expect(seen).toEqual([2, 2, 2]);
  });

  it('un écouteur défaillant ne fait pas échouer l’enregistrement', async () => {
    service.onSettingsChanged(() => {
      throw new Error('boom');
    });
    await expect(as(1, () => service.update({ orgName: 'A' }, user))).resolves.toMatchObject({
      orgName: 'A',
    });
  });

  describe('logoPublicUrl', () => {
    it('construit <APP_BASE_URL>/api/parametres/email-template/logo/<slug>', () => {
      env.APP_BASE_URL = 'https://app.exemple.ci/';
      expect(service.logoPublicUrl('alpha')).toBe(
        'https://app.exemple.ci/api/parametres/email-template/logo/alpha',
      );
    });
  });

  describe('getLogoTargetBySlug', () => {
    beforeEach(async () => {
      await as(1, () => service.uploadLogo(png('LOGO-A'), user));
      await as(2, () => service.uploadLogo(png('LOGO-B'), user));
      await as(3, () => service.uploadLogo(png('LOGO-C'), user));
    });

    it('résout l’identifiant court vers le logo de CE tenant', async () => {
      const a = await service.getLogoTargetBySlug('alpha');
      const b = await service.getLogoTargetBySlug('beta');
      expect(a.filePath).toBe(join(archives, '1', '_branding', 'email-logo.png'));
      expect(b.filePath).toBe(join(archives, '2', '_branding', 'email-logo.png'));
      expect(a.contentType).toBe('image/png');
    });

    it('même 404 pour identifiant inconnu, tenant suspendu, logo absent ou identifiant mal formé', async () => {
      prisma.rows.delete(2); // beta : plus de ligne, donc plus de logo
      const messages: string[] = [];
      for (const slug of ['inconnu', 'gamma', 'beta', 'A..B', '../1', 'x'.repeat(64), '']) {
        const err = await service.getLogoTargetBySlug(slug).catch((e) => e);
        expect(err).toBeInstanceOf(NotFoundException);
        messages.push((err as NotFoundException).message);
      }
      expect(new Set(messages).size).toBe(1);
    });

    it('un identifiant mal formé ne déclenche aucune lecture de base', async () => {
      await service.getLogoTargetBySlug('../x').catch(() => undefined);
      expect(prisma.tenant.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('getLogoTarget (session)', () => {
    it('sans contexte tenant : 404 générique', async () => {
      await expect(service.getLogoTarget()).rejects.toBeInstanceOf(NotFoundException);
    });

    it('sert le logo du tenant de la session', async () => {
      await as(2, () => service.uploadLogo(png('LOGO-B'), user));
      const target = await as(2, () => service.getLogoTarget());
      expect(target.filePath).toBe(join(archives, '2', '_branding', 'email-logo.png'));
    });
  });
});
