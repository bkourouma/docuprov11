// Garde-fou FR-022 / SC-002 : chaque route HTTP est classée (tenant / plateforme / publique) et
// l'inventaire versionné (route-inventory.ts) doit refléter exactement le code.
import 'reflect-metadata';
import { type ExecutionContext, Controller, Get, Post } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { AllowTenantSelection } from '../../modules/auth/allow-tenant-selection.decorator';
import { PlatformRoute } from '../../modules/auth/platform-route.decorator';
import { Public } from '../../modules/auth/public.decorator';
import { TenantAccessGuard } from '../../modules/auth/tenant-access.guard';
import type { TenantAccess } from '../../modules/auth/tenant-access';
import { ROUTE_INVENTORY } from './route-inventory';
import { diskProvider, listSourceFiles } from './repo-files';
import {
  collectStringConstants,
  diffRoutes,
  extractRoutes,
  globalGuards,
  listControllerClasses,
  registeredControllers,
  rowSignature,
  type RouteRow,
} from './routes';

/** Routes publiques attendues (chemin sans préfixe `/api`) : toute autre route publique est une anomalie. */
const EXPECTED_PUBLIC = [
  'GET /health',
  'POST /auth/login',
  'POST /auth/password-reset/inspect',
  'POST /auth/password-reset/confirm',
  'POST /auth/email-proof/confirm',
  'POST /auth/invitations/inspect',
  'POST /auth/invitations/accept',
  'GET /ged/webhooks/whatsapp/:connectorId',
  'POST /ged/webhooks/whatsapp/:connectorId',
  'GET /parametres/email-template/logo',
  'GET /parametres/email-template/logo/:slug',
].sort();

const provider = diskProvider();
const files = listSourceFiles(['apps/api/src']).filter((f) => !/\.spec\.ts$/.test(f));
const sources = new Map(files.map((f) => [f, provider.read(f) ?? ''] as const));
const constants = collectStringConstants(sources);
const rows: RouteRow[] = files.flatMap((f) => extractRoutes(f, sources.get(f) ?? '', constants));

function count(cls: string): number {
  return rows.filter((r) => rowSignature(r).startsWith(cls)).length;
}

describe('classement des routes (FR-022)', () => {
  it('trouve les routes de l\'API (analyse non vide)', () => {
    expect(rows.length).toBeGreaterThan(300);
    expect(count('tenant')).toBeGreaterThan(250);
    expect(count('platform')).toBeGreaterThan(10);
    expect(count('public')).toBeGreaterThan(5);
  });

  it('aucune combinaison de décorateurs ambiguë ni chemin non résolu', () => {
    expect(rows.filter((r) => r.conflicts.length > 0).map((r) => `${r.handler} ${r.conflicts.join(',')}`)).toEqual([]);
    expect(rows.filter((r) => r.path.includes('<')).map((r) => `${r.handler} ${r.path}`)).toEqual([]);
  });

  it('l\'inventaire versionné reflète exactement le code (route nouvelle, retirée ou reclassée)', () => {
    const diff = diffRoutes(rows, ROUTE_INVENTORY);
    expect(diff).toEqual({ added: [], removed: [], changed: [], duplicates: [] });
  });

  it('les routes publiques sont exactement celles attendues, chacune justifiée', () => {
    const pub = rows.filter((r) => r.cls === 'public').map((r) => `${r.http} ${r.path}`).sort();
    expect(pub).toEqual(EXPECTED_PUBLIC);
    const weak = ROUTE_INVENTORY.filter((r) => r.cls === 'public' && (r.reason ?? '').trim().length < 20);
    expect(weak.map((r) => r.handler)).toEqual([]);
  });

  it('les routes plateforme sont exactement celles de /platform, chacune justifiée', () => {
    const platformPaths = rows.filter((r) => r.cls === 'platform');
    expect(platformPaths.filter((r) => !r.path.startsWith('/platform/')).map((r) => r.path)).toEqual([]);
    expect(
      rows.filter((r) => r.path.startsWith('/platform/') && r.cls !== 'platform').map((r) => `${r.http} ${r.path}`),
    ).toEqual([]);
    const weak = ROUTE_INVENTORY.filter((r) => r.cls === 'platform' && (r.reason ?? '').trim().length < 20);
    expect(weak.map((r) => r.handler)).toEqual([]);
  });

  it('les drapeaux de sélection et de clé d\'agent restent limités aux routes attendues', () => {
    const flagged = rows
      .filter((r) => r.flags.length > 0)
      .map((r) => `${r.http} ${r.path} ${rowSignature(r)}`)
      .sort();
    expect(flagged).toEqual(
      [
        'GET /auth/tenants tenant[selection]',
        'POST /auth/open-platform tenant[selection]',
        'POST /auth/switch-tenant tenant[selection]',
        'POST /invitations/accept-authenticated tenant[selection]',
        'GET /courriers/documents-scannes tenant[agent_key]',
        'POST /courriers/documents-scannes tenant[agent_key]',
      ].sort(),
    );
  });

  it('chaque contrôleur est déclaré dans un module (aucun contrôleur orphelin)', () => {
    const registered = new Set(
      files.flatMap((f) => (f.endsWith('.module.ts') ? registeredControllers(f, sources.get(f) ?? '') : [])),
    );
    const declared = files.flatMap((f) => listControllerClasses(f, sources.get(f) ?? ''));
    expect(declared.length).toBeGreaterThan(30);
    expect(declared.filter((c) => !registered.has(c))).toEqual([]);
  });
});

describe('garde global : le classement « tenant » par défaut est garanti', () => {
  it('JwtAuthGuard et TenantAccessGuard sont enregistrés globalement, AuthModule est importé par AppModule', () => {
    const app = sources.get('apps/api/src/app.module.ts') ?? '';
    const auth = sources.get('apps/api/src/modules/auth/auth.module.ts') ?? '';
    expect(globalGuards('apps/api/src/app.module.ts', app)).toContain('JwtAuthGuard');
    expect(globalGuards('apps/api/src/modules/auth/auth.module.ts', auth)).toContain('TenantAccessGuard');
    expect(app).toMatch(/imports:\s*\[[\s\S]*\bAuthModule\b[\s\S]*\]/);
  });

  // Contrôleurs synthétiques portant les mêmes décorateurs que les vrais.
  @Controller('x')
  class Fixture {
    @Get('default') plain(): void {}
    @Public() @Get('pub') open(): void {}
    @PlatformRoute() @Post('plat') platform(): void {}
    @AllowTenantSelection() @Get('sel') selection(): void {}
  }

  function context(handler: keyof Fixture, access: TenantAccess | undefined, user?: object): ExecutionContext {
    const req = { tenantAccess: access, user };
    return {
      getHandler: () => Fixture.prototype[handler],
      getClass: () => Fixture,
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
  }

  const guard = new TenantAccessGuard(new Reflector());
  const ok = (tokenType: 'tenant' | 'platform' | 'select'): TenantAccess => ({
    state: 'ok',
    source: 'jwt',
    tokenType,
    tenantId: 1,
    userId: 2,
  });
  const user = { tenantId: 1, userId: 2 };

  it('sans décorateur : jeton de tenant accepté, jeton d\'exploitant et de sélection refusés', () => {
    expect(guard.canActivate(context('plain', ok('tenant'), user))).toBe(true);
    expect(() => guard.canActivate(context('plain', ok('platform'), user))).toThrow();
    expect(() => guard.canActivate(context('plain', ok('select'), user))).toThrow();
  });

  it('route plateforme : jeton de tenant refusé, jeton d\'exploitant accepté', () => {
    expect(() => guard.canActivate(context('platform', ok('tenant'), user))).toThrow();
    expect(guard.canActivate(context('platform', ok('platform'), user))).toBe(true);
  });

  it('route publique : laissée passer ; route de sélection : accepte le jeton de sélection', () => {
    expect(guard.canActivate(context('open', undefined))).toBe(true);
    expect(guard.canActivate(context('selection', ok('select'), user))).toBe(true);
  });

  it('une identité sans état d\'accès est refusée (middleware absent)', () => {
    expect(() => guard.canActivate(context('plain', undefined, user))).toThrow();
  });
});

describe('extraction des routes (extraits synthétiques)', () => {
  const extract = (src: string) => extractRoutes('c.ts', src, new Map());

  it('classe tenant par défaut, public, plateforme, avec drapeaux', () => {
    const r = extract(`
      @Controller('a')
      export class C {
        @Get() plain() {}
        @Public() @Get('p') pub() {}
        @PlatformRoute() @Post('/q/') plat() {}
        @AllowTenantSelection() @Get('s') sel() {}
        @AllowScanAgentKey() @Get('k') key() {}
        helper() {}
      }`);
    expect(r.map((x) => `${x.http} ${x.path} ${rowSignature(x)}`)).toEqual([
      'GET /a tenant',
      'GET /a/p public',
      'POST /a/q platform',
      'GET /a/s tenant[selection]',
      'GET /a/k tenant[agent_key]',
    ]);
  });

  it('un décorateur de classe vaut pour toutes les méthodes ; les combinaisons ambiguës sont signalées', () => {
    const r = extract(`
      @Controller('platform/x') @PlatformRoute()
      export class C { @Get() a() {} @Public() @Get('b') b() {} }`);
    expect(r.map(rowSignature)).toEqual(['platform', 'public']);
    expect(r[1]?.conflicts).toEqual(['Public + PlatformRoute']);
  });

  it('une route nouvelle ou reclassée fait échouer la comparaison à l\'inventaire', () => {
    const code = extract(`@Controller('a') export class C { @Get('x') x() {} @Public() @Get('y') y() {} }`);
    const inventory = [
      { cls: 'tenant' as const, http: 'GET', path: '/a/x', handler: 'C.x' },
      { cls: 'tenant' as const, http: 'GET', path: '/a/y', handler: 'C.y' },
      { cls: 'tenant' as const, http: 'GET', path: '/a/gone', handler: 'C.gone' },
    ];
    const diff = diffRoutes(code, inventory.slice(0, 2));
    expect(diff.changed).toHaveLength(1);
    expect(diffRoutes(code, [inventory[0]!]).added).toHaveLength(1);
    expect(diffRoutes(code, inventory).removed).toHaveLength(1);
    expect(diffRoutes(code, [{ ...inventory[0]! }, { ...inventory[1]!, cls: 'public' as const }])).toEqual({
      added: [],
      removed: [],
      changed: [],
      duplicates: [],
    });
  });
});
