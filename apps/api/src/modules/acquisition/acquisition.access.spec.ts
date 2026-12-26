import 'reflect-metadata';
import type { Provider, Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { HierarchyService } from '../../common/hierarchy.service';
import { ACTORS, DOCUMENT_IDS, accessPrismaFake } from '../archives/testing/document-access.fake';
import { AuditService } from '../audit/audit.service';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import type { AuthUser } from '../auth/auth.types';
import { DocumentsService } from '../documents/documents.service';
import { PrismaService } from '../prisma/prisma.service';
import { ACQUISITION_QUEUE_TOKEN } from '../queue/queue.constants';
import { AcquisitionController } from './acquisition.controller';
import { AcquisitionModule } from './acquisition.module';

/** Documents d'un lot : seuls ceux que l'appelant peut ouvrir. */
describe('AcquisitionController : documents d’un lot', () => {
  const documents = new DocumentsService(accessPrismaFake() as never, {} as never, {} as never);
  const controllerFor = (ids: number[]) =>
    new AcquisitionController(
      { listBatchDocuments: async () => ids.map((documentId) => ({ documentId })) } as never,
      documents,
    );

  const cases: Array<[string, AuthUser, number[]]> = [
    ['le déposant voit tout ce qu’il a créé', ACTORS.creator, [1, 2, 3]],
    ['un administrateur voit tout', ACTORS.admin, [1, 2, 3]],
    ['l’agent de numérisation voit tout', ACTORS.scanAgent, [1, 2, 3]],
    ['sans droit : seuls les documents sans restriction', ACTORS.stranger, [1]],
    ['habilitation insuffisante : le confidentiel est absent', ACTORS.typeGrantee, [1, 3]],
  ];

  it.each(cases)('%s', async (_label, user, expected) => {
    const result = await controllerFor(DOCUMENT_IDS).documents(5, user);
    expect(result.map((d) => d.documentId)).toEqual(expected);
  });

  it('conserve l’ordre sur un lot plus long qu’une tranche de contrôles', async () => {
    const ids = Array.from({ length: 4 }, () => DOCUMENT_IDS).flat();
    const result = await controllerFor(ids).documents(5, ACTORS.typeGrantee);
    expect(result.map((d) => d.documentId)).toEqual([1, 3, 1, 3, 1, 3, 1, 3]);
  });

  it('le module résout le contrôleur et la règle d’accès', async () => {
    const meta = <T>(key: string): T => Reflect.getMetadata(key, AcquisitionModule) as T;
    const moduleRef = await Test.createTestingModule({
      controllers: meta<Type[]>('controllers'),
      providers: [
        ...meta<Provider[]>('providers'),
        { provide: PrismaService, useValue: {} },
        { provide: HierarchyService, useValue: {} }, // global en production
        { provide: AuditService, useValue: {} }, // global en production
        { provide: ConfigService, useValue: {} }, // global en production
        { provide: ACQUISITION_QUEUE_TOKEN, useValue: {} }, // global en production
      ],
    })
      .overrideGuard(MenuPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    expect(moduleRef.get(DocumentsService)).toBeInstanceOf(DocumentsService);
    expect(moduleRef.get(AcquisitionController)).toBeInstanceOf(AcquisitionController);
    await moduleRef.close();
  });
});
