import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ArchivesSettingsController } from '../modules/archives/archives-settings.controller';
import { ArchivesSettingsService } from '../modules/archives/archives-settings.service';
import { AdminGuard } from '../modules/auth/admin.guard';
import { MenuPermissionGuard } from '../modules/auth/menu-permission.guard';
import { DocumentTabsService } from '../modules/documents/document-tabs.service';
import { DocumentsController } from '../modules/documents/documents.controller';
import { DocumentsService } from '../modules/documents/documents.service';
import { SearchService } from '../modules/search/search.service';
import { SealingKeyService } from '../modules/documents/sealing-key.service';

describe('identifiants d’URL : entiers de 1 à 2147483647', () => {
  let app: INestApplication;
  const documents = { getDetail: jest.fn(), canAccess: jest.fn() };
  const settings = { listMetaDataListItems: jest.fn().mockResolvedValue([]) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DocumentsController, ArchivesSettingsController],
      providers: [
        { provide: SearchService, useValue: {} },
        { provide: DocumentsService, useValue: documents },
        { provide: DocumentTabsService, useValue: {} },
        { provide: SealingKeyService, useValue: {} },
        { provide: ConfigService, useValue: {} },
        { provide: ArchivesSettingsService, useValue: settings },
      ],
    })
      .overrideGuard(MenuPermissionGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (url: string) => request(app.getHttpServer()).get(url);

  it.each(['99999999999', '2147483648', '0', 'abc'])('fiche document « %s » : 400 neutre', async (id) => {
    const res = await get(`/documents/${id}`);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Identifiant invalide');
    expect(documents.getDetail).not.toHaveBeenCalled();
  });

  it.each(['99999999999', '0', 'abc'])('éléments de liste filtrés par « %s » : 400', async (id) => {
    const res = await get(`/archives/settings/metadata-list-items?metaDataId=${id}`);
    expect(res.status).toBe(400);
    expect(settings.listMetaDataListItems).not.toHaveBeenCalled();
  });

  it('éléments de liste : filtre valide ou absent', async () => {
    await get('/archives/settings/metadata-list-items?metaDataId=7').expect(200);
    expect(settings.listMetaDataListItems).toHaveBeenLastCalledWith(7);
    await get('/archives/settings/metadata-list-items').expect(200);
    expect(settings.listMetaDataListItems).toHaveBeenLastCalledWith(undefined);
  });
});
