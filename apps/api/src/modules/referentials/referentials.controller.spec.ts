import request from 'supertest';
import { SECURITY_MENUS } from '../access-inquiries/security.menus';
import { createGuardedHttp, type GuardedHttp, roleWithMenus } from '../auth/guarded-http.fake';
import { PrismaService } from '../prisma/prisma.service';
import { ReferentialsController } from './referentials.controller';
import { ReferentialsService } from './referentials.service';

const { typeSecurityByUser, typeSecurityByRole, securityByClassification } = SECURITY_MENUS;

interface Route {
  method: 'get' | 'post' | 'delete';
  path: string;
  body: object;
}
const LIST: Route = { method: 'get', path: '/referentials/document-type-permissions', body: {} };
const GRANT: Route = {
  method: 'post',
  path: '/referentials/document-type-permissions',
  body: { documentTypeId: 3, permissionLevelId: 1, roleId: 5 },
};
const REVOKE: Route = { method: 'delete', path: '/referentials/document-type-permissions/8', body: {} };
const GRANT_DOCUMENT: Route = {
  method: 'post',
  path: '/referentials/document-permissions',
  body: { documentId: 3, userGroupId: 9, permissionLevelId: 1 },
};

describe('ReferentialsController (HTTP) — droits documentaires', () => {
  let http: GuardedHttp;
  let menus: string[];
  const service = {
    listTypePermissions: jest.fn().mockResolvedValue([]),
    grantTypePermission: jest.fn().mockResolvedValue({}),
    revokeTypePermission: jest.fn().mockResolvedValue({ deleted: 1 }),
    grantDocumentPermission: jest.fn().mockResolvedValue({}),
    listPlansWithDocumentTypes: jest.fn().mockResolvedValue([]),
  };
  const send = ({ method, path, body }: Route) => request(http.app.getHttpServer())[method](path).send(body);
  const expectRefused = async (route: Route) => {
    expect((await send(route)).status).toBe(403);
    Object.values(service).forEach((h) => expect(h).not.toHaveBeenCalled());
  };
  const expectOpen = async (route: Route) => {
    expect((await send(route)).status).toBe(route.method === 'post' ? 201 : 200);
  };

  beforeAll(async () => {
    http = await createGuardedHttp(ReferentialsController, [
      { provide: PrismaService, useValue: { appUser: { findUnique: async () => roleWithMenus(menus) } } },
      { provide: ReferentialsService, useValue: service },
    ]);
  });
  afterAll(() => http.app.close());
  beforeEach(() => {
    Object.values(service).forEach((h) => h.mockClear());
    http.signInAs({ userId: 5, username: 'agent', isAdmin: false, userGroupId: 9 });
  });

  describe('droits par type', () => {
    it.each([LIST, GRANT, REVOKE])('$method $path exige un menu de sécurité par type', async (route) => {
      menus = ['/admin/dossiers', '/admin/users', SECURITY_MENUS.confidentialites];
      await expectRefused(route);
    });

    it.each([LIST, GRANT, REVOKE])('$method $path est ouvert aux deux écrans de gestion', async (route) => {
      for (const menu of [typeSecurityByUser, typeSecurityByRole]) {
        menus = [menu];
        await expectOpen(route);
      }
    });

    it('le menu « par classification » ouvre la lecture seulement', async () => {
      menus = [securityByClassification];
      await expectRefused(GRANT);
      await expectRefused(REVOKE);
      await expectOpen(LIST);
    });
  });

  it('droit sur un document : réservé à un administrateur', async () => {
    menus = [typeSecurityByUser, typeSecurityByRole];
    await expectRefused(GRANT_DOCUMENT);
    http.signInAs({ userId: 1, username: 'chef', isAdmin: true, userGroupId: 1 });
    await expectOpen(GRANT_DOCUMENT);
  });

  it('les référentiels partagés restent lisibles sans menu', async () => {
    menus = [];
    await expectOpen({ method: 'get', path: '/referentials/plans-with-document-types', body: {} });
  });
});
