import request from 'supertest';
import { createGuardedHttp, type GuardedHttp, roleWithMenus } from '../auth/guarded-http.fake';
import { PrismaService } from '../prisma/prisma.service';
import { MENU_DASHBOARD_ARCHIVES } from '../roles/menu-catalog';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { DashboardLayoutService } from './dashboard-layout.service';

const ROUTES: ['get' | 'post' | 'put' | 'delete', string, object][] = [
  ['post', '/analytics/overview', {}],
  ['post', '/analytics/targets', { periodKind: 'month' }],
  ['post', '/analytics/export', { format: 'csv' }],
  ['get', '/analytics/layout', {}],
  ['put', '/analytics/layout', { widgets: [] }],
  ['delete', '/analytics/layout', {}],
];

describe('AnalyticsController (HTTP) — statistiques réservées au menu « Tableaux de bord »', () => {
  let http: GuardedHttp;
  let menus: string[];
  const analytics = {
    overview: jest.fn().mockResolvedValue({}),
    targets: jest.fn().mockResolvedValue([]),
    overviewRows: jest.fn().mockResolvedValue([]),
  };
  const layout = {
    getForUser: jest.fn().mockResolvedValue({}),
    save: jest.fn().mockResolvedValue({}),
    reset: jest.fn().mockResolvedValue({}),
  };
  const handlers = [...Object.values(analytics), ...Object.values(layout)];

  beforeAll(async () => {
    http = await createGuardedHttp(AnalyticsController, [
      { provide: PrismaService, useValue: { appUser: { findUnique: async () => roleWithMenus(menus) } } },
      { provide: AnalyticsService, useValue: analytics },
      { provide: DashboardLayoutService, useValue: layout },
    ]);
  });
  afterAll(() => http.app.close());
  beforeEach(() => {
    handlers.forEach((h) => h.mockClear());
    http.signInAs({ userId: 5, username: 'agent', isAdmin: false, userGroupId: 9 });
  });

  it.each(ROUTES)('%s %s exige le menu', async (method, path, body) => {
    menus = ['/search', '/admin/users'];
    const res = await request(http.app.getHttpServer())[method](path).send(body);
    expect(res.status).toBe(403);
    handlers.forEach((h) => expect(h).not.toHaveBeenCalled());
  });

  it.each(ROUTES)('%s %s est ouvert au titulaire du menu', async (method, path, body) => {
    menus = [MENU_DASHBOARD_ARCHIVES];
    const res = await request(http.app.getHttpServer())[method](path).send(body);
    expect(res.status).toBe(200);
  });

  it.each(ROUTES)('%s %s est ouvert à un administrateur', async (method, path, body) => {
    menus = [];
    http.signInAs({ userId: 1, username: 'chef', isAdmin: true, userGroupId: 1 });
    const res = await request(http.app.getHttpServer())[method](path).send(body);
    expect(res.status).toBe(200);
  });
});
