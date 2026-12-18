// Test d'intégration du cloisonnement multi-tenant du paramétrage des e-mails (une ligne
// `email_template_setting` par tenant) et du logo, sur une base PostgreSQL JETABLE et MIGRÉE : vrai
// EmailTemplateService, deux tenants aux libellés identiques, dossier ARCHIVES temporaire.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont
// supprimées en fin de suite ; le dossier temporaire aussi. À lancer en série (`--runInBand`).
import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { EmailTemplateService } from './email-template.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Paramétrage e-mail — cloisonnement multi-tenant (intégration PostgreSQL)'
  : 'Paramétrage e-mail — cloisonnement multi-tenant (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-eml-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration du cloisonnement' } as const;

jest.setTimeout(60_000);

// Images factices : seul l'octet distingue le logo d'un tenant de celui de l'autre.
const LOGO_A = Buffer.from('logo-du-tenant-a');
const LOGO_B = Buffer.from('logo-du-tenant-b');

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let service: EmailTemplateService;
  let archivesDir: string;
  let A: number;
  let B: number;
  let slugA: string;
  let slugB: string;
  const user: AuthUser = { userId: 1, username: 'agent', isAdmin: true, userGroupId: null };

  const rowsOf = (tenantId: number) =>
    runAsPlatform(() => prisma.emailTemplateSetting.findMany({ where: { tenantId } }), unscoped);
  const notFound = (promise: Promise<unknown>) => promise.catch((e: unknown) => e);

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    // Dossier d'archives TEMPORAIRE : jamais le dossier réel, quelle que soit la configuration.
    archivesDir = await mkdtemp(join(tmpdir(), `${TAG}-`));
    prisma = createPrismaClient({ datasourceUrl: url });
    const [tenantA, tenantB] = await runAsPlatform(
      () =>
        Promise.all([
          prisma.tenant.create({ data: { name: `${TAG} A`, slug: `${TAG}-a` } }),
          prisma.tenant.create({ data: { name: `${TAG} B`, slug: `${TAG}-b` } }),
        ]),
      unscoped,
    );
    A = tenantA.tenantId;
    B = tenantB.tenantId;
    slugA = tenantA.slug;
    slugB = tenantB.slug;

    // ConfigService factice : ne lit JAMAIS l'environnement du processus.
    const config = {
      getOrThrow: (key: string) => {
        if (key === 'ARCHIVES_PATH') return archivesDir;
        throw new Error(`clé de configuration inattendue : ${key}`);
      },
      get: () => undefined,
    } as unknown as ConfigService;
    service = new EmailTemplateService(prisma as unknown as PrismaService, config);
  });

  afterAll(async () => {
    if (prisma) {
      const ids = [A, B].filter((id): id is number => typeof id === 'number');
      if (ids.length > 0) {
        await runAsPlatform(async () => {
          await prisma.emailTemplateSetting.deleteMany({ where: { tenantId: { in: ids } } });
          await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
        }, unscoped);
      }
      await prisma.$disconnect();
    }
    if (archivesDir) await rm(archivesDir, { recursive: true, force: true });
  });

  it('une ligne par tenant : mêmes libellés, mise à jour de A sans effet sur B', async () => {
    await runAsTenant(A, () =>
      service.update({ orgName: 'Même organisme', contactEmail: 'contact@exemple.test' }, user),
    );
    await runAsTenant(B, () =>
      service.update({ orgName: 'Même organisme', contactEmail: 'contact@exemple.test' }, user),
    );
    expect(await rowsOf(A)).toHaveLength(1);
    expect(await rowsOf(B)).toHaveLength(1);

    await runAsTenant(A, () => service.update({ orgName: 'Organisme A modifié' }, user));
    const a = await runAsTenant(A, () => service.get());
    const b = await runAsTenant(B, () => service.get());
    expect(a.orgName).toBe('Organisme A modifié');
    expect(a.contactEmail).toBe('contact@exemple.test');
    expect(b.orgName).toBe('Même organisme');
    expect(b.contactEmail).toBe('contact@exemple.test');
    expect((await runAsTenant(B, () => service.brand())).orgName).toBe('Même organisme');
  });

  it('upsert répété : pas de doublon de ligne dans le tenant', async () => {
    await runAsTenant(A, () => service.update({ websiteUrl: 'https://a.exemple.test' }, user));
    await runAsTenant(A, () => service.update({ websiteUrl: 'https://a.exemple.test' }, user));
    await runAsTenant(B, () => service.update({ websiteUrl: 'https://b.exemple.test' }, user));
    expect(await rowsOf(A)).toHaveLength(1);
    expect(await rowsOf(B)).toHaveLength(1);
    expect((await runAsTenant(A, () => service.get())).websiteUrl).toBe('https://a.exemple.test');
    expect((await runAsTenant(B, () => service.get())).websiteUrl).toBe('https://b.exemple.test');
  });

  it('écritures concurrentes de deux tenants : une ligne chacun, chacun sa valeur', async () => {
    await Promise.all([
      runAsTenant(A, () => service.update({ orgName: 'Concurrent A' }, user)),
      runAsTenant(B, () => service.update({ orgName: 'Concurrent B' }, user)),
      runAsTenant(A, () => service.update({ orgName: 'Concurrent A' }, user)),
      runAsTenant(B, () => service.update({ orgName: 'Concurrent B' }, user)),
    ]);
    expect(await rowsOf(A)).toHaveLength(1);
    expect(await rowsOf(B)).toHaveLength(1);
    expect((await runAsTenant(A, () => service.get())).orgName).toBe('Concurrent A');
    expect((await runAsTenant(B, () => service.get())).orgName).toBe('Concurrent B');
  });

  it('logo : stocké par tenant, chaque tenant ne reçoit que le sien', async () => {
    // B n'a pas encore de logo : A ne doit jamais en recevoir un par défaut, ni l'inverse.
    await runAsTenant(A, () =>
      service.uploadLogo({ originalname: 'logo.png', buffer: LOGO_A, size: LOGO_A.length }, user),
    );
    const targetA = await runAsTenant(A, () => service.getLogoTarget());
    expect(targetA.filePath.startsWith(resolve(archivesDir, String(A)) + sep)).toBe(true);
    expect(await readFile(targetA.filePath)).toEqual(LOGO_A);

    const missingForB = await notFound(runAsTenant(B, () => service.getLogoTarget()));
    expect(missingForB).toBeInstanceOf(NotFoundException);

    await runAsTenant(B, () =>
      service.uploadLogo({ originalname: 'logo.png', buffer: LOGO_B, size: LOGO_B.length }, user),
    );
    const targetB = await runAsTenant(B, () => service.getLogoTarget());
    expect(targetB.filePath.startsWith(resolve(archivesDir, String(B)) + sep)).toBe(true);
    expect(targetB.filePath).not.toBe(targetA.filePath);
    expect(await readFile(targetB.filePath)).toEqual(LOGO_B);
    // Le logo de A n'a pas été touché par le dépôt de B (même nom de fichier, autre dossier).
    expect(await readFile(targetA.filePath)).toEqual(LOGO_A);

    // Logo embarqué dans l'e-mail : celui du tenant courant.
    const inlineA = await runAsTenant(A, () => service.inlineLogo());
    const inlineB = await runAsTenant(B, () => service.inlineLogo());
    expect(inlineA).not.toBeNull();
    expect(inlineB).not.toBeNull();
    expect(JSON.stringify(inlineA)).not.toEqual(JSON.stringify(inlineB));
  });

  it('getLogoTargetBySlug : A ne reçoit jamais le logo de B', async () => {
    const a = await service.getLogoTargetBySlug(slugA);
    const b = await service.getLogoTargetBySlug(slugB);
    expect(a.filePath.startsWith(resolve(archivesDir, String(A)) + sep)).toBe(true);
    expect(b.filePath.startsWith(resolve(archivesDir, String(B)) + sep)).toBe(true);
    expect(await readFile(a.filePath)).toEqual(LOGO_A);
    expect(await readFile(b.filePath)).toEqual(LOGO_B);
  });

  it('getLogoTargetBySlug : identifiant inconnu, mal formé, tenant suspendu ou sans logo = même 404', async () => {
    const unknown = await notFound(service.getLogoTargetBySlug(`${TAG}-inconnu`));
    const malformed = await notFound(service.getLogoTargetBySlug('../../etc'));
    expect(unknown).toBeInstanceOf(NotFoundException);
    expect(malformed).toBeInstanceOf(NotFoundException);

    // Tenant suspendu : même réponse qu'un identifiant inconnu.
    await runAsPlatform(
      () => prisma.tenant.update({ where: { tenantId: A }, data: { status: 'suspended' } }),
      unscoped,
    );
    let suspended: unknown;
    try {
      suspended = await notFound(service.getLogoTargetBySlug(slugA));
    } finally {
      await runAsPlatform(
        () => prisma.tenant.update({ where: { tenantId: A }, data: { status: 'active' } }),
        unscoped,
      );
    }
    expect(suspended).toBeInstanceOf(NotFoundException);

    // Tenant actif sans logo : même réponse aussi.
    await runAsTenant(B, () => service.deleteLogo(user));
    const noLogo = await notFound(service.getLogoTargetBySlug(slugB));
    expect(noLogo).toBeInstanceOf(NotFoundException);

    const messages = [unknown, malformed, suspended, noLogo].map(
      (e) => (e as NotFoundException).message,
    );
    expect(new Set(messages).size).toBe(1);
    // Le tenant A, réactivé, sert de nouveau son propre logo ; celui de B a bien été retiré.
    expect(await readFile((await service.getLogoTargetBySlug(slugA)).filePath)).toEqual(LOGO_A);
  });

  it('suppression du logo de B : le logo de A reste en place', async () => {
    expect((await runAsTenant(B, () => service.get())).logoFileName).toBeNull();
    expect((await runAsTenant(A, () => service.get())).logoFileName).not.toBeNull();
    expect((await runAsTenant(A, () => service.getLogoTarget())).filePath).toBeTruthy();
  });

  it('sans contexte tenant : le logo de la session est introuvable, la lecture des réglages refusée', async () => {
    expect(await notFound(service.getLogoTarget())).toBeInstanceOf(NotFoundException);
    await expect(service.get()).rejects.toBeDefined();
  });
});
