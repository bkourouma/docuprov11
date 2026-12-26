import { runAsTenant } from '@archivage/db';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentState } from '@archivage/types';
import { verify, type JwtPayload as RawJwtPayload } from 'jsonwebtoken';
import { AuthAccessService } from '../../auth/auth-access.service';
import type { AuthUser, JwtPayload } from '../../auth/auth.types';
import { DocumentsService } from '../../documents/documents.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { CollabAccessPort, CollabMode } from '../collab.contracts';
import { COLLAB_MAX_DOCUMENT_ID } from '../server/collab-protocol';

/** Niveau « Modification » : en dessous, l'éditeur s'ouvre en lecture seule (même seuil que doc-versions). */
export const COLLAB_MIN_WRITE_LEVEL = 3;
/** Au-delà, un « jeton » n'est pas un JWT d'API : refus sans même tenter la vérification. */
const MAX_TOKEN_LENGTH = 8192;

const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

/** Jeton vérifié : l'utilisateur ET l'instant d'expiration (ms UTC), surveillé sur les connexions longues. */
export interface VerifiedCollabToken {
  user: AuthUser;
  expiresAt: number;
}

/** Erreur volontairement muette : aucun détail (signature, expiration…) ne remonte au client. */
export class CollabAuthError extends Error {
  constructor() {
    super('Jeton invalide');
    this.name = 'CollabAuthError';
  }
}

/**
 * Contrôle d'accès de l'éditeur collaboratif (port `CollabAccessPort`).
 *
 * AUTHENTIFICATION — même secret et mêmes règles que `JwtStrategy` (signature HS256, expiration,
 * charge utile `JwtPayload` -> `AuthUser`), mais le jeton arrive par le protocole WebSocket et non
 * par l'en-tête `Authorization` : ni le garde HTTP global ni le middleware de contexte tenant ne
 * s'appliquent ici. Deux durcissements par rapport à la stratégie HTTP : l'algorithme est figé
 * (HS256, celui de `JwtModule`) et un jeton SANS `exp` est refusé (sinon il ne cesserait jamais
 * d'ouvrir des connexions longues). Seul un jeton de session de tenant (`typ` = `tenant`, avec
 * utilisateur, compte et tenant valides) est accepté : les jetons de sélection et de plateforme
 * sont refusés sans détail. L'état d'accès (appartenance active, tenant non suspendu, époques de
 * session) est calculé par `AuthAccessService`, comme pour l'API HTTP. L'utilisateur est ensuite
 * relu dans SON tenant (`confirmAccount`) : absent ou désactivé, il est refusé ; `isAdmin` vient
 * toujours de la base, jamais du jeton.
 *
 * CONTEXTE — toute lecture de base se fait dans `runAsTenant` du tenant de l'utilisateur de la
 * connexion, ouvert explicitement ici (aucun contexte hérité).
 *
 * AUTORISATION — refus par défaut. `DocumentsService.canAccess` tranche d'abord (droits par
 * document + confidentialité) ; puis le niveau effectif décide écriture (>= 3) ou lecture. Un
 * document gelé ou épuré ne s'ouvre qu'en lecture. Les droits d'ESPACE ne sont jamais consultés :
 * ils ne peuvent pas élargir l'accès à une pièce.
 */
@Injectable()
export class CollabAccessService implements CollabAccessPort {
  private readonly secret: string;

  constructor(
    private readonly documents: DocumentsService,
    private readonly prisma: PrismaService,
    config: ConfigService,
    private readonly authAccess: AuthAccessService,
  ) {
    this.secret = config.getOrThrow<string>('JWT_SECRET');
  }

  async authenticate(token: string): Promise<AuthUser> {
    return (await this.confirmAccount(token, this.verifyToken(token))).user;
  }

  /**
   * Seconde moitié de l'authentification, à appeler pour OUVRIR comme pour PROLONGER une connexion,
   * une fois le jeton vérifié (`verifyToken`) : état d'accès du tenant et de l'appartenance, puis
   * utilisateur relu dans son tenant. Rend l'identité avec `isAdmin` tel qu'en base.
   *  - refus => `CollabAuthError`, le même refus muet qu'un jeton invalide ;
   *  - panne de la base => l'erreur remonte telle quelle, l'appelant décide.
   */
  async confirmAccount(token: string, verified: VerifiedCollabToken): Promise<VerifiedCollabToken> {
    const { user } = verified;
    const { tenantId, userId } = user;
    if (!isId(tenantId)) throw new CollabAuthError();
    await this.assertSessionActive(token, user);
    const account = await runAsTenant(
      {
        tenantId,
        userId,
        accountId: user.accountId ?? null,
        isOperator: user.isOperator === true,
      },
      () =>
        this.prisma.appUser.findUnique({
          where: { userId },
          select: { isAdmin: true, isDisabled: true },
        }),
    );
    if (!account || account.isDisabled) throw new CollabAuthError();
    return { ...verified, user: { ...user, isAdmin: account.isAdmin === true } };
  }

  /**
   * Tenant porté par un jeton valide, `null` sinon (ne jette jamais). Sert à choisir le salon
   * interne AVANT l'authentification complète ; l'authentification vérifie ensuite que le tenant du
   * jeton est bien celui du salon.
   */
  peekTenantId(token: unknown): number | null {
    try {
      return this.verifyToken(token).user.tenantId ?? null;
    } catch {
      return null;
    }
  }

  /**
   * L'état d'accès du jeton est-il « ok » pour CE tenant et CET utilisateur ? (appartenance active,
   * tenant non suspendu, compte actif, époques de session à jour.) Une panne de la base remonte :
   * l'appelant décide de conserver ou non la connexion.
   */
  async checkSession(token: string, user: AuthUser): Promise<boolean> {
    const access = await this.authAccess.resolveBearer(token);
    return (
      access.state === 'ok' &&
      access.tokenType === 'tenant' &&
      access.tenantId === user.tenantId &&
      access.userId === user.userId
    );
  }

  /** Comme `checkSession`, mais jette `CollabAuthError` (muette) en cas de refus. */
  async assertSessionActive(token: string, user: AuthUser): Promise<void> {
    if (!(await this.checkSession(token, user))) throw new CollabAuthError();
  }

  /**
   * Vérifie le JWT ; jette `CollabAuthError` (sans détail) s'il est absent, invalide ou expiré.
   * Contrôle cryptographique et de forme seulement : l'état du compte se lit dans `confirmAccount`.
   */
  verifyToken(token: unknown): VerifiedCollabToken {
    if (typeof token !== 'string' || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
      throw new CollabAuthError();
    }
    let decoded: string | RawJwtPayload;
    try {
      decoded = verify(token, this.secret, { algorithms: ['HS256'] });
    } catch {
      throw new CollabAuthError();
    }
    if (typeof decoded !== 'object' || decoded === null) throw new CollabAuthError();
    const exp = decoded.exp;
    if (typeof exp !== 'number' || !Number.isFinite(exp)) throw new CollabAuthError();
    const expiresAt = exp * 1000;
    if (expiresAt <= Date.now()) throw new CollabAuthError();

    const payload = decoded as Partial<JwtPayload>;
    if (
      payload.typ !== 'tenant' ||
      !isId(payload.userId) ||
      !isId(payload.accountId) ||
      !isId(payload.tenantId) ||
      typeof payload.username !== 'string' ||
      typeof payload.isAdmin !== 'boolean' ||
      !(payload.userGroupId === null || Number.isSafeInteger(payload.userGroupId))
    ) {
      throw new CollabAuthError();
    }
    // Même projection que `JwtStrategy.validate` ; `isScanAgent` ne vient JAMAIS d'un JWT.
    const user: AuthUser = {
      userId: payload.userId,
      username: payload.username,
      isAdmin: payload.isAdmin,
      userGroupId: payload.userGroupId ?? null,
      fullName: typeof payload.fullName === 'string' ? payload.fullName : null,
      tenantId: payload.tenantId,
      accountId: payload.accountId,
      isOperator: payload.isOperator === true,
      tokenType: 'tenant',
    };
    return { user, expiresAt };
  }

  async resolveMode(documentId: number, user: AuthUser): Promise<CollabMode | null> {
    if (!Number.isSafeInteger(documentId) || documentId < 1 || documentId > COLLAB_MAX_DOCUMENT_ID) {
      return null;
    }
    // L'identité machine de l'agent de numérisation n'a rien à faire dans l'éditeur.
    if (user.isScanAgent) return null;

    const tenantId = user.tenantId;
    if (!isId(tenantId)) return null;
    // Contexte ouvert explicitement pour le tenant de la connexion : un document d'un autre tenant
    // est relu filtré, donc introuvable (même refus que l'inexistant).
    return runAsTenant(
      {
        tenantId,
        userId: user.userId,
        accountId: user.accountId ?? null,
        isOperator: user.isOperator === true,
      },
      async () => {
        // Prioritaire : un document refusé est indiscernable d'un document inconnu.
        if (!(await this.documents.canAccess(documentId, user))) return null;
        const level = await this.documents.getEffectivePermissionLevel(documentId, user);
        if (level == null) return null;

        const doc = await this.prisma.document.findUnique({
          where: { documentId },
          select: { isFrozen: true, documentState: true },
        });
        if (!doc) return null;
        if (doc.isFrozen || doc.documentState === DocumentState.Epure) return 'read';
        return level >= COLLAB_MIN_WRITE_LEVEL ? 'write' : 'read';
      },
    );
  }
}
