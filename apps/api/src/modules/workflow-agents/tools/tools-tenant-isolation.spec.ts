// Isolation par tenant des outils donnés au modèle : adaptateur de données réel, services en aval
// remplacés par des doubles qui ne voient que les lignes du tenant courant (comme le client étendu).
import { NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import { MailStatus, MailType } from '@archivage/types';
import type { AuthUser } from '../../auth/auth.types';
import type { MailsService } from '../../courriers/mails.service';
import type { DocumentsService } from '../../documents/documents.service';
import type { DraftingContextService } from '../../drafting/drafting-context.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SemanticSearchService } from '../../semantic-search/semantic-search.service';
import type { AgentIdentity, WfToolContext } from '../agent.contracts';
import { TENANT_1, TENANT_2 } from '../tenant-test';
import { AgentDataAdapter } from './agent-data.adapter';
import { createBaseTools } from './base-tools';

const user1: AuthUser = { userId: 5, username: 'u1', isAdmin: false, userGroupId: 50, tenantId: TENANT_1 };
const user2: AuthUser = { userId: 6, username: 'u2', isAdmin: false, userGroupId: 60, tenantId: TENANT_2 };

/** Données par tenant : tenant 1 a le document 11 et le courrier 21 ; tenant 2 a le document 12 et le courrier 22. */
const DOCS: Record<number, number[]> = { [TENANT_1]: [11], [TENANT_2]: [12] };
const MAILS: Record<number, number[]> = { [TENANT_1]: [21], [TENANT_2]: [22] };

function mailRow(id: number) {
  return {
    mailId: id,
    mailType: MailType.Arrivee,
    status: MailStatus.Redaction + 1,
    reference: `REF-${id}`,
    title: 'Objet',
    description: 'Texte',
    date: new Date('2026-03-04T00:00:00Z'),
    externalEntity: null,
    nature: null,
    objet: null,
    confidentialite: null,
    destinataireExpediteur: null,
    destinataireRoleId: null,
    inputations: [],
    documents: [
      { document: { documentId: 11, label: 'Doc T1' } },
      { document: { documentId: 12, label: 'Doc T2' } },
    ],
  };
}

function build() {
  const groups: Record<number, number[]> = { [TENANT_1]: [50], [TENANT_2]: [60] };
  const roles: Record<number, number[]> = { [TENANT_1]: [3], [TENANT_2]: [4] };
  const prisma = {
    appUserGroup: {
      findUnique: jest.fn(async ({ where }: { where: { userGroupId: number } }) =>
        groups[currentTenantId()]?.includes(where.userGroupId) ? { user: { isDisabled: false, roleId: null } } : null),
    },
    role: {
      findUnique: jest.fn(async ({ where }: { where: { roleId: number } }) =>
        roles[currentTenantId()]?.includes(where.roleId) ? { isActive: true } : null),
    },
    appUser: { findUnique: jest.fn(async () => null) },
    confidentialite: { findFirst: jest.fn(async () => null) },
  };
  const search = {
    search: jest.fn(async () => ({
      mode: 'semantic',
      hits: (DOCS[currentTenantId()] ?? []).map((id) => ({ documentId: id, documentLabel: `Doc ${id}`, excerpt: 'e' })),
    })),
  };
  const drafting = {
    load: jest.fn(async (req: { contextDocumentIds: number[] }) => {
      const id = req.contextDocumentIds[0] as number;
      if (!DOCS[currentTenantId()]?.includes(id)) throw new NotFoundException('Document introuvable');
      return [{ label: `Doc ${id}`, documentTypeLabel: null, documentDate: null, cote: null, overview: 'Résumé', excerpts: [] }];
    }),
  };
  const mails = {
    mailScope: jest.fn(async () => 'all'),
    getById: jest.fn(async (id: number) => {
      if (!MAILS[currentTenantId()]?.includes(id)) throw new NotFoundException('Courrier introuvable');
      return mailRow(id);
    }),
  };
  const documents = {
    canAccess: jest.fn(async (id: number) => DOCS[currentTenantId()]?.includes(id) === true),
  };
  const adapter = new AgentDataAdapter(
    prisma as unknown as PrismaService,
    search as unknown as SemanticSearchService,
    drafting as unknown as DraftingContextService,
    mails as unknown as MailsService,
    documents as unknown as DocumentsService,
  );
  return { adapter, prisma, search, drafting, mails, documents };
}

function toolContext(user: AuthUser): WfToolContext {
  const identity: AgentIdentity = {
    user,
    principal: { userGroupId: user.userGroupId as number, userId: user.userId, groupIds: [], roleId: null },
  };
  return { identity, instanceId: null, taskId: null, stepKey: 's', subject: { type: null, id: null }, dryRun: true };
}

describe('AgentDataAdapter : isolation par tenant', () => {
  it('lire un document d’un autre tenant donne la même réponse qu’un document inexistant', async () => {
    const { adapter } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await adapter.readDocument(user1, 12, 100);
      const missing = await adapter.readDocument(user1, 999, 100);
      expect(foreign).toBeNull();
      expect(foreign).toEqual(missing);
      await expect(adapter.readDocument(user1, 11, 100)).resolves.toMatchObject({ documentId: 11 });
    });
  });

  it('lire un courrier d’un autre tenant donne la même réponse qu’un courrier inexistant', async () => {
    const { adapter } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await adapter.readMail(user1, 22, 100);
      const missing = await adapter.readMail(user1, 999, 100);
      expect(foreign).toBeNull();
      expect(foreign).toEqual(missing);
      await expect(adapter.readMail(user1, 21, 100)).resolves.toMatchObject({ mailId: 21 });
    });
  });

  it('la recherche ne renvoie que les documents du tenant courant', async () => {
    const { adapter } = build();
    const t1 = await runAsTenant(TENANT_1, () => adapter.searchDocuments(user1, 'x', 5));
    const t2 = await runAsTenant(TENANT_2, () => adapter.searchDocuments(user2, 'x', 5));
    expect(t1.map((h) => h.documentId)).toEqual([11]);
    expect(t2.map((h) => h.documentId)).toEqual([12]);
  });

  it('les pièces d’un courrier ne listent que les documents accessibles dans le tenant courant', async () => {
    const { adapter } = build();
    const out = await runAsTenant(TENANT_1, () => adapter.readMail(user1, 21, 100));
    expect(out?.documents).toEqual([{ documentId: 11, label: 'Doc T1' }]);
  });

  it('un destinataire (utilisateur, rôle) d’un autre tenant n’existe pas', async () => {
    const { adapter } = build();
    await runAsTenant(TENANT_1, async () => {
      await expect(adapter.targetExists('user', 50)).resolves.toBe(true);
      await expect(adapter.targetExists('user', 60)).resolves.toBe(false);
      await expect(adapter.targetExists('user', 999)).resolves.toBe(false);
      await expect(adapter.targetExists('role', 3)).resolves.toBe(true);
      await expect(adapter.targetExists('role', 4)).resolves.toBe(false);
    });
  });

  it('une identité d’un autre tenant que le contexte n’a aucun accès, sans aucune lecture', async () => {
    const { adapter, search, drafting, mails } = build();
    await runAsTenant(TENANT_1, async () => {
      await expect(adapter.searchDocuments(user2, 'x', 5)).resolves.toEqual([]);
      await expect(adapter.readDocument(user2, 11, 100)).resolves.toBeNull();
      await expect(adapter.readMail(user2, 21, 100)).resolves.toBeNull();
    });
    expect(search.search).not.toHaveBeenCalled();
    expect(drafting.load).not.toHaveBeenCalled();
    expect(mails.getById).not.toHaveBeenCalled();
  });

  it('hors contexte tenant (y compris plateforme) : échec fermé', async () => {
    const { adapter } = build();
    await expect(adapter.readDocument(user1, 11, 100)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => adapter.readMail(user1, 21, 100))).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});

describe('outils de base sur l’adaptateur réel : isolation par tenant', () => {
  const tools = () => {
    const { adapter } = build();
    return new Map(createBaseTools(adapter).map((t) => [t.key, t]));
  };

  it('lire_document / lire_courrier : un identifiant d’un autre tenant = un identifiant inexistant', async () => {
    const map = tools();
    const ctx = toolContext(user1);
    await runAsTenant(TENANT_1, async () => {
      const doc = map.get('lire_document');
      const mail = map.get('lire_courrier');
      expect(await doc?.execute(ctx, { documentId: 12 })).toEqual(await doc?.execute(ctx, { documentId: 999 }));
      expect(await mail?.execute(ctx, { mailId: 22 })).toEqual(await mail?.execute(ctx, { mailId: 999 }));
    });
  });

  it('proposer_imputation : courrier ou destinataire d’un autre tenant = introuvable, rien de préparé', async () => {
    const map = tools();
    const ctx = toolContext(user1);
    const tool = map.get('proposer_imputation');
    await runAsTenant(TENANT_1, async () => {
      const foreignMail = await tool?.execute(ctx, { mailId: 22, target: { kind: 'user', id: 50 }, rationale: 'r' });
      const missingMail = await tool?.execute(ctx, { mailId: 999, target: { kind: 'user', id: 50 }, rationale: 'r' });
      expect(foreignMail).toEqual(missingMail);
      expect(foreignMail?.prepared).toBeUndefined();

      const foreignTarget = await tool?.execute(ctx, { mailId: 21, target: { kind: 'user', id: 60 }, rationale: 'r' });
      const missingTarget = await tool?.execute(ctx, { mailId: 21, target: { kind: 'user', id: 999 }, rationale: 'r' });
      expect(foreignTarget).toEqual(missingTarget);
      expect(foreignTarget?.prepared).toBeUndefined();

      const ok = await tool?.execute(ctx, { mailId: 21, target: { kind: 'user', id: 50 }, rationale: 'r' });
      expect(ok?.prepared).toBeDefined();
    });
  });

  it('proposer_reponse : courrier d’un autre tenant = introuvable', async () => {
    const map = tools();
    const ctx = toolContext(user1);
    const tool = map.get('proposer_reponse');
    await runAsTenant(TENANT_1, async () => {
      const foreign = await tool?.execute(ctx, { mailId: 22, subject: 's', bodyText: 'b' });
      const missing = await tool?.execute(ctx, { mailId: 999, subject: 's', bodyText: 'b' });
      expect(foreign).toEqual(missing);
      expect(foreign?.prepared).toBeUndefined();
    });
  });
});
