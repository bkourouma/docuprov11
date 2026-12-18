import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { validateEnv } from './config/env';
import { CommonModule } from './common/common.module';
import { pinoHttpOptions } from './common/log-sanitize';
import { I18nModule } from './i18n/i18n.module';
import { AccessInquiriesModule } from './modules/access-inquiries/access-inquiries.module';
import { AcquisitionModule } from './modules/acquisition/acquisition.module';
import { AiModule } from './modules/ai/ai.module';
import { ConnectorsModule } from './modules/connectors/connectors.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { ArchivesModule } from './modules/archives/archives.module';
import { AccountModule } from './modules/account/account.module';
import { AuditModule } from './modules/audit/audit.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { AuthModule } from './modules/auth/auth.module';
import { CollabModule } from './modules/collab/collab.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { CourriersModule } from './modules/courriers/courriers.module';
import { DocumentsModule } from './modules/documents/documents.module';
// --- Lot 5 : gouvernance ---
import { GovernanceModule } from './modules/governance/governance.module';
// --- fin Lot 5 ---
import { IntercalairesModule } from './modules/intercalaires/intercalaires.module';
import { ParametresModule } from './modules/parametres/parametres.module';
import { PlatformModule } from './modules/platform/platform.module';
import { PrismaModule } from './modules/prisma/prisma.module';
import { QueueModule } from './modules/queue/queue.module';
import { ReferentialsModule } from './modules/referentials/referentials.module';
import { DocVersionsModule } from './modules/doc-versions/doc-versions.module';
import { RolesModule } from './modules/roles/roles.module';
import { DraftingModule } from './modules/drafting/drafting.module';
import { SemanticSearchModule } from './modules/semantic-search/semantic-search.module';
import { SpacesModule } from './modules/spaces/spaces.module';
import { UsersModule } from './modules/users/users.module';
// --- Docu-Flow W1 ---
import { WorkflowsModule } from './modules/workflows/workflows.module';
import { WorkflowAgentsModule } from './modules/workflow-agents/workflow-agents.module';
import { WorkflowAgentCatalogModule } from './modules/workflow-agent-catalog/workflow-agent-catalog.module';
// --- fin Docu-Flow W1 ---
// --- Docu-Flow W3 ---
import { WorkflowTriggersModule } from './modules/workflow-triggers/workflow-triggers.module';
// --- fin Docu-Flow W3 ---
// --- Docu-Flow W5 ---
import { WorkflowAuthoringModule } from './modules/workflow-authoring/workflow-authoring.module';
// --- fin Docu-Flow W5 ---
import { AssistantModule } from './modules/assistant/assistant.module';
import { HealthController } from './health.controller';

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // Loaded relative to cwd: app dir first, then the monorepo root .env.
      envFilePath: ['.env', '../../.env'],
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty' } : undefined,
        ...pinoHttpOptions,
      },
    }),
    PrismaModule,
    CommonModule,
    I18nModule, // langue de la requête (Accept-Language) et langue des utilisateurs
    AuditModule,
    QueueModule,
    AuthModule,
    PlatformModule, // lot B : console de l'exploitant, clés d'agent
    AccountModule,
    InvitationsModule,
    AccessInquiriesModule,
    AcquisitionModule,
    AnalyticsModule,
    ArchivesModule,
    IntercalairesModule,
    DocumentsModule,
    DocVersionsModule,
    SpacesModule,
    CollabModule,
    ParametresModule,
    ReferentialsModule,
    RolesModule,
    UsersModule,
    CourriersModule,
    AiModule,
    SemanticSearchModule,

    ConnectorsModule,
    // --- Lot 5 : gouvernance ---
    GovernanceModule,
    // --- fin Lot 5 ---
    // --- Lot 4c : rédaction assistée ---
    DraftingModule,
    // --- fin Lot 4c ---
    // --- Docu-Flow W1 ---
    WorkflowsModule,
    WorkflowAgentsModule, // Docu-Flow W2 : agents
    WorkflowAgentCatalogModule, // Docu-Flow W6 : catalogue d'agents et modèles prêts à l'emploi
    // --- fin Docu-Flow W1 ---
    // --- Docu-Flow W3 ---
    WorkflowTriggersModule,
    // --- fin Docu-Flow W3 ---
    // --- Docu-Flow W5 ---
    WorkflowAuthoringModule,
    // --- fin Docu-Flow W5 ---
    AssistantModule, // Assistant A0 : assistant qui agit
  ],
  providers: [
    // Deny-by-default at the transport layer: every route needs a JWT unless @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule {}
