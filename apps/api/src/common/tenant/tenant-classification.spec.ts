// Classification des modèles pour le cloisonnement (base de la vérification FR-022).
import {
  classifyModel,
  COMMON_MODELS,
  listModelClassification,
  OPERATOR_ACCESSIBLE_TENANT_MODELS,
  PLATFORM_MODELS,
  Prisma,
} from '@archivage/db';

import { FAKE_DATAMODEL } from './tenant-dmmf.fake';

describe('classification des modèles', () => {
  it('listes figées du contrat', () => {
    expect(PLATFORM_MODELS).toEqual([
      'Tenant',
      'TenantSuspension',
      'Account',
      'AccountToken',
      'TenantInvitation',
      'PlatformAudit',
    ]);
    expect(COMMON_MODELS).toEqual([
      'IntercalaireCategory',
      'PermissionLevel',
      'AuditAction',
      'WfTool',
    ]);
    expect(OPERATOR_ACCESSIBLE_TENANT_MODELS).toEqual(['ScanAgentKey', 'ConnectorRoot']);
    expect(Object.isFrozen(PLATFORM_MODELS)).toBe(true);
  });

  it('priorité : plateforme, puis commun, puis présence de tenantId', () => {
    expect(classifyModel('TenantInvitation', true)).toBe('platform');
    expect(classifyModel('Tenant', true)).toBe('platform');
    expect(classifyModel('WfTool', true)).toBe('common');
    expect(classifyModel('Document', true)).toBe('tenant');
    expect(classifyModel('ScanAgentKey', true)).toBe('tenant');
    expect(() => classifyModel('Document', false)).toThrow(/non classé/);
  });

  it('listModelClassification : renvoie « unclassified » au lieu de lever', () => {
    const byName = Object.fromEntries(
      listModelClassification(FAKE_DATAMODEL).map((m) => [m.name, m.kind]),
    );
    expect(byName).toMatchObject({
      Tenant: 'platform',
      TenantInvitation: 'platform',
      PlatformAudit: 'platform',
      IntercalaireCategory: 'common',
      WfTool: 'common',
      Document: 'tenant',
      DocumentFile: 'tenant',
      ScanAgentKey: 'tenant',
      Orphan: 'unclassified',
    });
    expect(Object.keys(byName)).toHaveLength(FAKE_DATAMODEL.models.length);
  });

  it('listModelClassification sans argument : lit le DMMF du client généré', () => {
    const list = listModelClassification();
    expect(list.map((m) => m.name).sort()).toEqual(
      Prisma.dmmf.datamodel.models.map((m) => m.name).sort(),
    );
    // Un modèle qui porte tenantId est classé (tenant, ou plateforme s'il est listé comme tel).
    for (const model of Prisma.dmmf.datamodel.models) {
      const hasTenantId = model.fields.some((f) => f.name === 'tenantId' && f.kind === 'scalar');
      if (hasTenantId) {
        expect(list.find((m) => m.name === model.name)?.kind).not.toBe('unclassified');
      }
    }
  });
});
