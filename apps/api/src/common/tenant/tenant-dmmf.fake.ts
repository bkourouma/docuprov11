// DMMF « fixture » pour les tests du cloisonnement : modèles plateforme, communs, tenant, un
// modèle tenant accessible à l'exploitant et un modèle non classé. Forme identique au DMMF du
// client généré (sous-ensemble utile), pour tester la logique sans dépendre de l'état du schéma.
import type { DmmfDatamodelLike, DmmfFieldLike } from '@archivage/db';

export interface FakeField extends DmmfFieldLike {
  readonly isId?: boolean;
}

function id(name: string): FakeField {
  return { name, kind: 'scalar', type: 'Int', isId: true, isRequired: true, hasDefaultValue: true };
}
function int(name: string, isRequired = true): FakeField {
  return { name, kind: 'scalar', type: 'Int', isRequired, hasDefaultValue: false };
}
function str(name: string, isRequired = true): FakeField {
  return { name, kind: 'scalar', type: 'String', isRequired, hasDefaultValue: false };
}
function relationName(a: string, b: string): string {
  return [a, b].sort().join('To');
}
/** Relation « propriétaire » : ce modèle porte la clé étrangère `from` vers `to` de `type`. */
function owns(owner: string, name: string, type: string, from: string, to: string): FakeField {
  return {
    name,
    kind: 'object',
    type,
    isList: false,
    isRequired: true,
    relationName: relationName(owner, type),
    relationFromFields: [from],
    relationToFields: [to],
  };
}
/** Côté inverse d'une relation (liste ou « un »). */
function back(owner: string, name: string, type: string, isList = true): FakeField {
  return {
    name,
    kind: 'object',
    type,
    isList,
    isRequired: false,
    relationName: relationName(owner, type),
    relationFromFields: [],
    relationToFields: [],
  };
}

const tenantRel = (owner: string): FakeField =>
  owns(owner, 'tenant', 'Tenant', 'tenantId', 'tenantId');

export const FAKE_DATAMODEL: DmmfDatamodelLike & {
  models: { name: string; fields: FakeField[] }[];
} = {
  models: [
    // ── Plateforme ──
    {
      name: 'Tenant',
      fields: [
        id('tenantId'), // la clé du tenant s'appelle tenantId : la liste plateforme doit primer
        str('name'),
        back('Tenant', 'documents', 'Document'),
        back('Tenant', 'memberships', 'Membership'),
      ],
    },
    {
      name: 'Account',
      fields: [id('accountId'), str('login'), back('Account', 'memberships', 'Membership')],
    },
    {
      name: 'TenantInvitation',
      fields: [id('invitationId'), int('tenantId'), str('email')],
    },
    { name: 'PlatformAudit', fields: [id('auditId'), str('action')] },
    // ── Communs ──
    {
      name: 'IntercalaireCategory',
      fields: [
        id('categoryId'),
        str('label'),
        back('IntercalaireCategory', 'documents', 'Document'),
      ],
    },
    {
      name: 'WfTool',
      fields: [id('toolId'), str('code'), back('WfTool', 'grants', 'WfToolGrant')],
    },
    // ── Tenant ──
    {
      name: 'WfToolGrant',
      fields: [
        id('grantId'),
        int('tenantId'),
        int('toolId'),
        tenantRel('WfToolGrant'),
        owns('WfToolGrant', 'tool', 'WfTool', 'toolId', 'toolId'),
      ],
    },
    {
      name: 'Membership',
      fields: [
        id('membershipId'),
        int('tenantId'),
        int('accountId'),
        tenantRel('Membership'),
        owns('Membership', 'account', 'Account', 'accountId', 'accountId'),
      ],
    },
    {
      name: 'DocumentType',
      fields: [
        id('documentTypeId'),
        int('tenantId'),
        str('label'),
        tenantRel('DocumentType'),
        back('DocumentType', 'documents', 'Document'),
      ],
    },
    {
      name: 'Document',
      fields: [
        id('documentId'),
        int('tenantId'),
        str('title'),
        int('documentTypeId', false),
        int('categoryId', false),
        tenantRel('Document'),
        {
          ...owns('Document', 'documentType', 'DocumentType', 'documentTypeId', 'documentTypeId'),
          isRequired: false,
        },
        {
          ...owns('Document', 'category', 'IntercalaireCategory', 'categoryId', 'categoryId'),
          isRequired: false,
        },
        back('Document', 'versions', 'DocumentVersion'),
      ],
    },
    {
      name: 'DocumentVersion',
      fields: [
        id('documentVersionId'),
        int('tenantId'),
        int('documentId'),
        int('versionNumber'),
        tenantRel('DocumentVersion'),
        owns('DocumentVersion', 'document', 'Document', 'documentId', 'documentId'),
        back('DocumentVersion', 'files', 'DocumentFile'),
      ],
    },
    {
      name: 'FileType',
      fields: [
        id('fileTypeId'),
        int('tenantId'),
        str('label'),
        tenantRel('FileType'),
        back('FileType', 'files', 'DocumentFile'),
      ],
    },
    {
      name: 'DocumentFile',
      fields: [
        id('fileId'),
        int('tenantId'),
        int('documentVersionId'),
        int('fileTypeId'),
        str('originalName'),
        tenantRel('DocumentFile'),
        owns(
          'DocumentFile',
          'version',
          'DocumentVersion',
          'documentVersionId',
          'documentVersionId',
        ),
        owns('DocumentFile', 'fileType', 'FileType', 'fileTypeId', 'fileTypeId'),
      ],
    },
    {
      name: 'ScanAgentKey',
      fields: [id('keyId'), int('tenantId'), str('fingerprint'), tenantRel('ScanAgentKey')],
    },
    // ── Non classé (ni liste, ni tenantId) ──
    { name: 'Orphan', fields: [id('orphanId'), str('label')] },
  ],
};
