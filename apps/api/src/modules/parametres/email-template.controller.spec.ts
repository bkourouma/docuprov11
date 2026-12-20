import { NotFoundException, type StreamableFile } from '@nestjs/common';
import { runAsTenant } from '@archivage/db';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import type { AuthUser } from '../auth/auth.types';
import { EmailTemplateController } from './email-template.controller';
import { EmailTemplateService } from './email-template.service';
import { createTenantAwarePrisma } from './email-template-setting.fake';

const user: AuthUser = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 1 };
const png = (txt: string) => ({ originalname: 'logo.png', buffer: Buffer.from(txt), size: txt.length });

async function readAll(file: StreamableFile): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of file.getStream()) chunks.push(Buffer.from(c as Buffer));
  return Buffer.concat(chunks).toString('utf8');
}

describe('EmailTemplateController : logo public', () => {
  let controller: EmailTemplateController;
  let service: EmailTemplateService;
  let prisma: ReturnType<typeof createTenantAwarePrisma>;

  beforeEach(async () => {
    const archives = await mkdtemp(join(tmpdir(), 'branding-ctrl-'));
    prisma = createTenantAwarePrisma([
      { tenantId: 1, slug: 'alpha', status: 'active' },
      { tenantId: 2, slug: 'beta', status: 'active' },
      { tenantId: 3, slug: 'gamma', status: 'suspended' },
      { tenantId: 4, slug: 'delta', status: 'active' }, // sans logo
    ]);
    const config = { get: jest.fn(), getOrThrow: jest.fn(() => archives) };
    service = new EmailTemplateService(prisma as never, config as never);
    controller = new EmailTemplateController(service);
    await runAsTenant(1, () => service.uploadLogo(png('LOGO-A'), user));
    await runAsTenant(2, () => service.uploadLogo(png('LOGO-B'), user));
    await runAsTenant(3, () => service.uploadLogo(png('LOGO-C'), user));
  });

  it('GET logo/:slug sert le logo du tenant désigné, sans session', async () => {
    expect(await readAll(await controller.logoBySlug('alpha'))).toBe('LOGO-A');
    expect(await readAll(await controller.logoBySlug('beta'))).toBe('LOGO-B');
  });

  it('un tenant ne reçoit jamais le logo d’un autre, même depuis son propre contexte', async () => {
    // La route par identifiant court ignore le contexte de session : seul l'identifiant décide.
    const fromA = await runAsTenant(1, () => controller.logoBySlug('beta'));
    expect(await readAll(fromA)).toBe('LOGO-B');
    const fromB = await runAsTenant(2, () => controller.logoBySlug('alpha'));
    expect(await readAll(fromB)).toBe('LOGO-A');
  });

  it('identifiant inconnu, tenant suspendu et tenant sans logo : la même 404', async () => {
    const errors = await Promise.all(
      ['inconnu', 'gamma', 'delta'].map((s) => controller.logoBySlug(s).catch((e) => e)),
    );
    for (const e of errors) expect(e).toBeInstanceOf(NotFoundException);
    expect(new Set(errors.map((e) => (e as NotFoundException).message)).size).toBe(1);
    expect(new Set(errors.map((e) => JSON.stringify((e as NotFoundException).getResponse()))).size).toBe(1);
  });

  it('GET logo (sans identifiant) sert le logo du tenant de la session', async () => {
    const res = await runAsTenant(2, () => controller.logo());
    expect(await readAll(res)).toBe('LOGO-B');
  });

  it('GET logo sans session : 404 générique', async () => {
    await expect(controller.logo()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('les deux routes de logo sont publiques', () => {
    const proto = EmailTemplateController.prototype;
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto.logo)).toBe(true);
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto.logoBySlug)).toBe(true);
    // Les routes d'administration, elles, ne le sont pas.
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto.get)).toBeUndefined();
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto.uploadLogo)).toBeUndefined();
  });
});
