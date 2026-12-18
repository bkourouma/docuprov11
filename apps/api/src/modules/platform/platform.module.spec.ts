// Câblage de l'injection de dépendances de la couche plateforme : le module se compile avec un faux
// client de base et un faux canal e-mail (aucune connexion réelle), tous ses services et contrôleurs
// se résolvent, et chaque contrôleur des routes `platform/*` porte @PlatformRoute().
import 'reflect-metadata';
import { Injectable, type Type } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ModulesContainer, Reflector } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { EmailService } from '../notifications/email.service';
import { AuditModule } from '../audit/audit.module';
import { PLATFORM_ROUTE_KEY } from '../auth/platform-route.decorator';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { ConnectorRootsService } from '../connector-roots/connector-roots.service';
import { ScanAgentKeysService } from '../scan-agent-keys/scan-agent-keys.service';
import { TenantAiOperatorService } from '../tenant-ai/tenant-ai-operator.service';
import { TENANT_INVITATION_MAILER } from '../tenants/admin-invitation/tenant-invitation-mailer';
import { TenantAdminsService } from '../tenants/admin-invitation/tenant-admins.service';
import { TenantProfileService } from '../tenants/profile/tenant-profile.service';
import { TenantProvisioningService } from '../tenants/provisioning/tenant-provisioning.service';
import { TENANT_ADMIN_INVITATION_PORT } from '../tenants/tenants.contracts';
import { TenantLifecycleService } from '../tenants/tenant-lifecycle.service';
import { TenantStateService } from '../tenants/tenant-state.service';
import { TenantsService } from '../tenants/tenants.service';
import { OperatorsService } from './operators.service';
import { PlatformAuditService } from './platform-audit.service';
import { PlatformModule } from './platform.module';

/** Faux client : aucune connexion ; les services ne l'appellent pas à la construction. */
const fakePrisma = {
  $connect: async () => undefined,
  $disconnect: async () => undefined,
};

/** Faux canal e-mail : remplace le vrai (SMTP) et le paramétrage dont il dépend. */
@Injectable()
class FakeEmailService {
  async send(): Promise<boolean> {
    return false;
  }
}

describe('PlatformModule — injection de dépendances', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'secret-de-test-injection-uniquement';
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'secret-de-test-injection-uniquement', JWT_EXPIRES_IN: '1d' })],
        }),
        PrismaModule,
        AuditModule,
        PlatformModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(EmailService)
      .useClass(FakeEmailService)
      .compile();
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  it('résout les services de la couche plateforme', () => {
    const services: Array<Type<unknown>> = [
      PlatformAuditService,
      OperatorsService,
      TenantsService,
      TenantProvisioningService,
      TenantLifecycleService,
      TenantStateService,
      TenantAdminsService,
      TenantProfileService,
      ConnectorRootsService,
      TenantAiOperatorService,
      ScanAgentKeysService,
    ];
    for (const service of services) {
      expect(moduleRef.get(service, { strict: false })).toBeInstanceOf(service);
    }
    expect(moduleRef.get(TENANT_ADMIN_INVITATION_PORT, { strict: false })).toBeDefined();
    expect(moduleRef.get(TENANT_INVITATION_MAILER, { strict: false })).toBeDefined();
  });

  it('chaque contrôleur des routes platform/* porte @PlatformRoute()', () => {
    const reflector = new Reflector();
    const controllers: Array<Type<unknown>> = [];
    for (const nestModule of moduleRef.get(ModulesContainer).values()) {
      for (const wrapper of nestModule.controllers.values()) {
        if (wrapper.metatype) controllers.push(wrapper.metatype as Type<unknown>);
      }
    }
    const platformControllers = controllers.filter((controller) => {
      const path = Reflect.getMetadata('path', controller) as string | string[] | undefined;
      return [path ?? []].flat().some((p) => p.replace(/^\//, '').startsWith('platform'));
    });
    expect(platformControllers.length).toBeGreaterThanOrEqual(5);
    for (const controller of platformControllers) {
      expect({ controller: controller.name, platformRoute: reflector.get<boolean>(PLATFORM_ROUTE_KEY, controller) }).toEqual({
        controller: controller.name,
        platformRoute: true,
      });
    }
  });

  it('les routes d’administration de tenant ne sont pas des routes plateforme', () => {
    const reflector = new Reflector();
    for (const nestModule of moduleRef.get(ModulesContainer).values()) {
      for (const wrapper of nestModule.controllers.values()) {
        const controller = wrapper.metatype as Type<unknown> | null;
        if (!controller) continue;
        const path = [(Reflect.getMetadata('path', controller) as string | string[] | undefined) ?? []].flat();
        const isPlatformPath = path.some((p) => p.replace(/^\//, '').startsWith('platform'));
        if (!isPlatformPath && ['TenantProfileController', 'ScanAgentKeysController'].includes(controller.name)) {
          expect(reflector.get<boolean>(PLATFORM_ROUTE_KEY, controller)).toBeUndefined();
        }
      }
    }
  });
});
