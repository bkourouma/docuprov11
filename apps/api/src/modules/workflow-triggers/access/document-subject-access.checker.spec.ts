import { runAsPlatform, runAsTenant } from '@archivage/db';
import type { DocumentsService } from '../../documents/documents.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { DocumentSubjectAccessChecker } from './document-subject-access.checker';

const ACTOR = { userGroupId: 50, userId: 5 };

/** Exécute le contrôleur dans le contexte du tenant (tenant 1 par défaut). */
function inTenant<C extends DocumentSubjectAccessChecker>(checker: C, tenantId = 1): C {
  const wrapped = Object.create(checker) as C;
  wrapped.canAccess = (actor, id) => runAsTenant(tenantId, () => checker.canAccess(actor, id));
  wrapped.resolveOwner = (id) => runAsTenant(tenantId, () => checker.resolveOwner(id));
  return wrapped;
}

const actorRow = (user: Record<string, unknown> = {}) => ({
  userId: 5,
  user: { userId: 5, username: 'u', isAdmin: false, isDisabled: false, roleId: 9, role: { isActive: true }, ...user },
});

function makeCtx(actor: unknown = actorRow(), canAccess = true) {
  const prisma = {
    // Compte-groupe puis utilisateur : deux lectures cloisonnées.
    appUserGroup: {
      findUnique: jest.fn().mockResolvedValue(actor ? { userId: (actor as { userId: number }).userId } : null),
    },
    appUser: { findUnique: jest.fn().mockResolvedValue(actor ? (actor as { user: unknown }).user : null) },
    document: { findUnique: jest.fn().mockResolvedValue({ createdBy: 60 }) },
  };
  const documents = { canAccess: jest.fn().mockResolvedValue(canAccess) };
  const raw = new DocumentSubjectAccessChecker(
    prisma as unknown as PrismaService,
    documents as unknown as DocumentsService,
  );
  jest.spyOn(raw['logger'], 'warn').mockImplementation(() => undefined);
  return { prisma, documents, checker: inTenant(raw), raw };
}

describe('DocumentSubjectAccessChecker.canAccess', () => {
  it('a le type « document »', () => {
    expect(makeCtx().checker.subjectType).toBe('document');
  });

  it.each(['abc', '0', '-3', '', '1234567890', '2.5'])('refuse un identifiant invalide (%j)', async (id) => {
    const { checker, documents } = makeCtx();
    await expect(checker.canAccess(ACTOR, id)).resolves.toBe(false);
    expect(documents.canAccess).not.toHaveBeenCalled();
  });

  it('refuse un acteur inexistant, désactivé ou incohérent', async () => {
    await expect(makeCtx(null).checker.canAccess(ACTOR, '3')).resolves.toBe(false);
    await expect(makeCtx(actorRow({ isDisabled: true })).checker.canAccess(ACTOR, '3')).resolves.toBe(false);
    await expect(makeCtx().checker.canAccess({ userGroupId: 50, userId: 99 }, '3')).resolves.toBe(false);
  });

  it('délègue à DocumentsService.canAccess avec l\'AuthUser reconstruit depuis la base', async () => {
    const { checker, documents } = makeCtx(actorRow({ isAdmin: false }));
    await expect(checker.canAccess(ACTOR, '3')).resolves.toBe(true);
    expect(documents.canAccess).toHaveBeenCalledWith(3, { userId: 5, username: 'u', isAdmin: false, userGroupId: 50 });
  });

  it('isAdmin vient de la base et non de l\'appelant', async () => {
    const { checker, documents } = makeCtx(actorRow({ isAdmin: true }));
    await checker.canAccess({ ...ACTOR, isAdmin: false } as never, '3');
    expect(documents.canAccess.mock.calls[0][1].isAdmin).toBe(true);
    const other = makeCtx(actorRow({ isAdmin: false }));
    await other.checker.canAccess({ ...ACTOR, isAdmin: true } as never, '3');
    expect(other.documents.canAccess.mock.calls[0][1].isAdmin).toBe(false);
  });

  it('refuse si canAccess est faux', async () => {
    const { checker } = makeCtx(actorRow(), false);
    await expect(checker.canAccess(ACTOR, '3')).resolves.toBe(false);
  });

  it('une exception interne donne un refus', async () => {
    const { checker, documents } = makeCtx();
    documents.canAccess.mockRejectedValue(new Error('boom'));
    await expect(checker.canAccess(ACTOR, '3')).resolves.toBe(false);
  });
});

describe('DocumentSubjectAccessChecker.resolveOwner', () => {
  it('renvoie le créateur si son compte est actif', async () => {
    const { checker, prisma } = makeCtx();
    prisma.appUser.findUnique.mockResolvedValue({ isDisabled: false });
    await expect(checker.resolveOwner('3')).resolves.toBe(60);
  });

  it('renvoie null si le compte est désactivé, absent, ou sans créateur', async () => {
    const a = makeCtx();
    a.prisma.appUser.findUnique.mockResolvedValue({ isDisabled: true });
    await expect(a.checker.resolveOwner('3')).resolves.toBeNull();
    const b = makeCtx();
    b.prisma.document.findUnique.mockResolvedValue(null);
    await expect(b.checker.resolveOwner('3')).resolves.toBeNull();
    const c = makeCtx();
    c.prisma.document.findUnique.mockResolvedValue({ createdBy: null });
    await expect(c.checker.resolveOwner('3')).resolves.toBeNull();
    await expect(makeCtx().checker.resolveOwner('abc')).resolves.toBeNull();
  });

  it('renvoie null sur exception interne', async () => {
    const { checker, prisma } = makeCtx();
    prisma.document.findUnique.mockRejectedValue(new Error('boom'));
    await expect(checker.resolveOwner('3')).resolves.toBeNull();
  });
});

describe('DocumentSubjectAccessChecker : cloisonnement par tenant', () => {
  it('hors contexte tenant (y compris plateforme) : refus, aucune lecture', async () => {
    const { raw, prisma } = makeCtx();
    await expect(raw.canAccess(ACTOR, '3')).resolves.toBe(false);
    await expect(runAsPlatform(() => raw.canAccess(ACTOR, '3'))).resolves.toBe(false);
    await expect(raw.resolveOwner('3')).resolves.toBeNull();
    expect(prisma.appUserGroup.findUnique).not.toHaveBeenCalled();
    expect(prisma.document.findUnique).not.toHaveBeenCalled();
  });

  it("un document d'un autre tenant (introuvable dans le tenant courant) : propriétaire absent, refus délégué", async () => {
    const { raw, prisma, documents } = makeCtx();
    prisma.document.findUnique.mockResolvedValue(null);
    documents.canAccess.mockResolvedValue(false);
    await expect(runAsTenant(1, () => raw.resolveOwner('3'))).resolves.toBeNull();
    await expect(runAsTenant(1, () => raw.canAccess(ACTOR, '3'))).resolves.toBe(false);
  });

  it("un acteur d'un autre tenant (introuvable dans le tenant courant) est refusé sans consulter le document", async () => {
    const { raw, documents } = makeCtx(null);
    await expect(runAsTenant(1, () => raw.canAccess(ACTOR, '3'))).resolves.toBe(false);
    expect(documents.canAccess).not.toHaveBeenCalled();
  });

  it("l'utilisateur lié au compte-groupe est relu par une requête distincte, et un utilisateur absent donne un refus", async () => {
    const { raw, prisma, documents } = makeCtx();
    prisma.appUser.findUnique.mockResolvedValue(null);
    await expect(runAsTenant(1, () => raw.canAccess(ACTOR, '3'))).resolves.toBe(false);
    expect(prisma.appUserGroup.findUnique).toHaveBeenCalledWith({ where: { userGroupId: 50 }, select: { userId: true } });
    expect(documents.canAccess).not.toHaveBeenCalled();
  });
});
