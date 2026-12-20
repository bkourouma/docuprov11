import 'reflect-metadata';
import { Global, Module, type Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { InvitationsModule } from '../invitations/invitations.module';
import { TenantAdminInvitationAdapter } from '../invitations/tenant-admin-invitation.adapter';
import { EmailService } from '../notifications/email.service';
import { PlatformAuditService } from '../platform/platform-audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TenantProvisioningService } from './provisioning/tenant-provisioning.service';
import { TenantAdminsService } from './admin-invitation/tenant-admins.service';
import { ensureSystemInputationTypes } from '../courriers/system-inputation-types';
import { SYSTEM_INPUTATION_TYPES_PORT, TENANT_ADMIN_INVITATION_PORT } from './tenants.contracts';
import { TenantsModule } from './tenants.module';

/** Infrastructure globale en production, doublée ici : on vérifie le câblage propre aux tenants. */
const infrastructure: Provider[] = [
  { provide: PrismaService, useValue: {} },
  { provide: AuditService, useValue: {} },
  { provide: PlatformAuditService, useValue: {} },
  { provide: ConfigService, useValue: { get: () => undefined, getOrThrow: () => 'test-secret-di-only' } },
  { provide: EmailService, useValue: { send: async () => true } },
];

@Global()
@Module({ providers: infrastructure, exports: infrastructure })
class InfrastructureStubModule {}

describe('TenantsModule : résolution des dépendances', () => {
  const imports = (Reflect.getMetadata('imports', TenantsModule) ?? []) as unknown[];

  it('importe le module des invitations (qui fournit et exporte l\'adaptateur du port)', () => {
    expect(imports).toContain(InvitationsModule);
    const exported = (Reflect.getMetadata('exports', InvitationsModule) ?? []) as unknown[];
    expect(exported).toContain(TenantAdminInvitationAdapter);
  });

  it('se résout avec les deux ports liés : adaptateur des invitations et types d\'imputation système', async () => {
    // Les modules d'infrastructure importés (authentification, notifications) sont doublés : seul
    // le câblage des tenants et des invitations est sous test.
    const ref = await Test.createTestingModule({
      imports: [InfrastructureStubModule, TenantsModule],
    })
      .overrideProvider(TenantAdminInvitationAdapter)
      .useValue(new TenantAdminInvitationAdapter({} as never, { send: async () => true } as never))
      .compile();

    const invitationPort = ref.get(TENANT_ADMIN_INVITATION_PORT, { strict: false });
    expect(invitationPort).toBeInstanceOf(TenantAdminInvitationAdapter);
    expect(invitationPort).toBe(ref.get(TenantAdminInvitationAdapter, { strict: false }));

    const inputationPort = ref.get<{ ensureSystemInputationTypes: unknown }>(SYSTEM_INPUTATION_TYPES_PORT, { strict: false });
    expect(inputationPort.ensureSystemInputationTypes).toBe(ensureSystemInputationTypes);

    // Les services qui consomment les ports reçoivent bien les liaisons.
    const provisioning = ref.get(TenantProvisioningService) as unknown as Record<string, unknown>;
    expect(provisioning.invitations).toBe(invitationPort);
    expect(provisioning.inputationTypes).toBe(inputationPort);
    const admins = ref.get(TenantAdminsService) as unknown as Record<string, unknown>;
    expect(admins.port).toBe(invitationPort);
    await ref.close();
  });
});
