import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AcquisitionController } from '../modules/acquisition/acquisition.controller';
import { AcquisitionService } from '../modules/acquisition/acquisition.service';
import { MenuPermissionGuard } from '../modules/auth/menu-permission.guard';
import { MailAiExtractionService } from '../modules/courriers/mail-ai-extraction.service';
import { MailFicheService } from '../modules/courriers/mail-fiche.service';
import { MailScannedDocumentsService } from '../modules/courriers/mail-scanned.service';
import { MailSearchService } from '../modules/courriers/mail-search.service';
import { MailsController } from '../modules/courriers/mails.controller';
import { MailsService } from '../modules/courriers/mails.service';
import { DocumentsService } from '../modules/documents/documents.service';
import { EmailTemplateController } from '../modules/parametres/email-template.controller';
import { EmailTemplateService } from '../modules/parametres/email-template.service';

const NAMES = ['Relevé détaillé à côté.pdf', 'عقد الإيجار.pdf'];

describe('noms de fichiers déposés (UTF-8)', () => {
  let app: INestApplication;
  const extract = jest.fn().mockResolvedValue({});
  const upload = jest.fn().mockResolvedValue({});
  const ingestUpload = jest.fn().mockResolvedValue({});
  const uploadLogo = jest.fn().mockResolvedValue({});

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [MailsController, AcquisitionController, EmailTemplateController],
      providers: [
        { provide: MailsService, useValue: {} },
        { provide: MailSearchService, useValue: {} },
        { provide: MailScannedDocumentsService, useValue: { upload } },
        { provide: MailFicheService, useValue: {} },
        { provide: MailAiExtractionService, useValue: { extract } },
        { provide: AcquisitionService, useValue: { ingestUpload, assertReplaceable: jest.fn() } },
        { provide: DocumentsService, useValue: {} },
        { provide: EmailTemplateService, useValue: { uploadLogo } },
      ],
    })
      .overrideGuard(MenuPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const send = async (url: string, field: string, name: string) => {
    const res = await request(app.getHttpServer()).post(url).attach(field, Buffer.from('%PDF-1.4'), name);
    expect(res.status).toBe(201);
  };

  it.each(NAMES)('saisie automatique du courrier : « %s »', async (name) => {
    await send('/courriers/extraction-ia', 'file', name);
    expect(extract.mock.lastCall![0].originalname).toBe(name);
  });

  it.each(NAMES)('document scanné : « %s »', async (name) => {
    await send('/courriers/documents-scannes', 'file', name);
    expect(upload.mock.lastCall![0].originalname).toBe(name);
  });

  it.each(NAMES)('acquisition par lot : « %s »', async (name) => {
    await send('/batches/1/files', 'files', name);
    expect(ingestUpload.mock.lastCall![1][0].originalname).toBe(name);
  });

  it.each(NAMES)('logo des e-mails : « %s »', async (name) => {
    await send('/parametres/email-template/logo', 'file', name);
    expect(uploadLogo.mock.lastCall![0].originalname).toBe(name);
  });
});
