import 'reflect-metadata';
import { NotFoundException, type Provider, type Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import { REQUIRE_MENU_KEY } from '../auth/require-menu.decorator';
import type { AuthUser } from '../auth/auth.types';
import { DocumentsService } from '../documents/documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { ArchivesSettingsController } from './archives-settings.controller';
import { ArchivesSettingsService } from './archives-settings.service';
import { ARCHIVES_MENUS } from './archives.menus';
import { ArchivesModule } from './archives.module';
import { ACTORS, accessPrismaFake } from './testing/document-access.fake';

/** Cycle de vie d'un document : réservé à qui peut ouvrir ce document. */
describe('ArchivesSettingsController : cycle de vie d’un document', () => {
  const service = {
    getDocumentLifeCycle: jest.fn().mockResolvedValue(null),
    saveDocumentLifeCycle: jest.fn().mockResolvedValue({ ok: true }),
  };
  const documents = new DocumentsService(accessPrismaFake() as never, {} as never, {} as never);
  const controller = new ArchivesSettingsController(service as never, documents);
  const body = (documentId: number) => ({ documentId }) as never;

  beforeEach(() => jest.clearAllMocks());

  const permitted: Array<[string, AuthUser, number]> = [
    ['le créateur, sur un document confidentiel', ACTORS.creator, 2],
    ['le créateur, sur un document à droits par type', ACTORS.creator, 3],
    ['un administrateur', ACTORS.admin, 2],
    ['l’agent de numérisation', ACTORS.scanAgent, 2],
    ['tout utilisateur, sur un document sans restriction', ACTORS.stranger, 1],
    ['le titulaire d’un droit par type', ACTORS.typeGrantee, 3],
  ];

  it.each(permitted)('permet %s', async (_label, user, id) => {
    await expect(controller.getDocumentLifeCycle(id, user)).resolves.toBeNull();
    await expect(controller.saveDocumentLifeCycle(body(id), user)).resolves.toEqual({ ok: true });
    expect(service.getDocumentLifeCycle).toHaveBeenCalledWith(id);
    expect(service.saveDocumentLifeCycle).toHaveBeenCalledWith({ documentId: id }, user.userGroupId);
  });

  const refused: Array<[string, AuthUser, number]> = [
    ['un utilisateur sans droit', ACTORS.stranger, 3],
    ['une habilitation insuffisante', ACTORS.typeGrantee, 2],
    ['un document inconnu', ACTORS.creator, 999],
  ];

  it.each(refused)('répond « Document introuvable » pour %s', async (_label, user, id) => {
    for (const call of [
      () => controller.getDocumentLifeCycle(id, user),
      () => controller.saveDocumentLifeCycle(body(id), user),
    ]) {
      const error = await call().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(NotFoundException);
      expect((error as NotFoundException).message).toBe('Document introuvable');
    }
    expect(service.getDocumentLifeCycle).not.toHaveBeenCalled();
    expect(service.saveDocumentLifeCycle).not.toHaveBeenCalled();
  });

  it('l’écriture garde sa permission de menu', () => {
    expect(
      Reflect.getMetadata(REQUIRE_MENU_KEY, ArchivesSettingsController.prototype.saveDocumentLifeCycle),
    ).toEqual([ARCHIVES_MENUS.lifeCycles, ARCHIVES_MENUS.duaExpired]);
  });

  it('le module résout le contrôleur et la règle d’accès', async () => {
    const meta = <T>(key: string): T => Reflect.getMetadata(key, ArchivesModule) as T;
    const moduleRef = await Test.createTestingModule({
      controllers: meta<Type[]>('controllers'),
      providers: [
        ...meta<Provider[]>('providers'),
        { provide: PrismaService, useValue: {} },
        { provide: AuditService, useValue: {} }, // global en production
        { provide: ConfigService, useValue: {} }, // global en production
      ],
    })
      .overrideGuard(MenuPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    expect(moduleRef.get(DocumentsService)).toBeInstanceOf(DocumentsService);
    expect(moduleRef.get(ArchivesSettingsController)).toBeInstanceOf(ArchivesSettingsController);
    expect(moduleRef.get(ArchivesSettingsService)).toBeInstanceOf(ArchivesSettingsService);
    await moduleRef.close();
  });
});
