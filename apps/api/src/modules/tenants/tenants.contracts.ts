// Contrats partagés du module des tenants (console de l'exploitant) : types des échanges entre la
// création d'un tenant, l'invitation de son premier administrateur et le cycle de vie.
//
// L'invitation d'un administrateur passe par un PORT : le service d'invitations des collaborateurs
// (lot « comptes et invitations ») le remplacera. Tant qu'il n'existe pas, l'adaptateur provisoire
// de `admin-invitation/` fournit le même contrat (voir `TENANT_ADMIN_INVITATION_PORT`).
import type { PrismaService } from '../prisma/prisma.service';

/** Jeton d'injection du port d'invitation d'un administrateur de tenant. */
export const TENANT_ADMIN_INVITATION_PORT = Symbol('TENANT_ADMIN_INVITATION_PORT');

/**
 * Jeton d'injection (facultatif) du port « types d'imputation système » fourni par le lot courrier
 * (`ensureSystemInputationTypes`). S'il est lié, la création d'un tenant lui délègue les types
 * d'imputation de départ ; sinon le jeu de départ les crée par libellé.
 */
export const SYSTEM_INPUTATION_TYPES_PORT = Symbol('SYSTEM_INPUTATION_TYPES_PORT');

/** Contrat du port : à appeler dans `runAsTenant(nouveauTenant, …)` avec le client de la transaction. */
export interface SystemInputationTypesPort {
  ensureSystemInputationTypes(prisma: unknown): Promise<unknown>;
}

/** Validité d'une invitation (spec : 7 jours). */
export const INVITATION_VALIDITY_DAYS = 7;

/** Client de transaction accepté par le port (la création d'un tenant est une seule transaction). */
export type InvitationDb = Pick<PrismaService, 'tenantInvitation' | 'account' | 'appUser' | 'appUserGroup'>;

export interface InviteTenantAdminInput {
  tenantId: number;
  /** Adresse invitée, en minuscules. Le lien ne vaut que pour elle. */
  email: string;
  /** Nom affichable de la personne invitée (facultatif). */
  displayName?: string | null;
  /** Rôle prévu (rôle d'administration du tenant) ; `null` si le tenant n'en a pas encore. */
  roleId: number | null;
  /**
   * `member` : premier administrateur d'un tenant neuf ou administrateur ordinaire.
   * `support_admin` : administrateur de dépannage (FR-066), qui exige `supportConsentRef`.
   */
  kind: 'member' | 'support_admin';
  /** Référence de l'accord écrit de l'adresse de contact du tenant (obligatoire pour `support_admin`). */
  supportConsentRef?: string | null;
  invitedByAccountId: number;
}

/**
 * Invitation enregistrée. `deliver()` envoie le message ; il est appelé APRÈS la validation de la
 * transaction (un échec d'envoi ne défait jamais la création). Le jeton n'est jamais renvoyé : ni
 * l'exploitant ni le journal ne le voient.
 */
export interface PreparedInvitation {
  invitationId: number;
  expiresAt: Date;
  deliver(): Promise<boolean>;
}

export interface CreateDirectAdminInput {
  tenantId: number;
  /** Identifiant libre : n'a pas la forme d'une adresse e-mail. */
  login: string;
  firstName: string;
  lastName: string;
  roleId: number | null;
  /** Groupe par défaut de l'appartenance, quand le jeu de départ en fournit un. */
  groupId?: number | null;
  createdByAccountId: number;
}

export interface CreateDirectAdminResult {
  accountId: number;
  userId: number;
  login: string;
  /** Mot de passe provisoire généré par le système, montré UNE fois ; à changer à la première connexion. */
  provisionalPassword: string;
}

export interface TenantAdminInvitationPort {
  /** Enregistre l'invitation (dans `db` si fourni) ; l'envoi se fait par `deliver()`. */
  prepare(input: InviteTenantAdminInput, db?: InvitationDb): Promise<PreparedInvitation>;
  /** Nouveau lien de 7 jours ; l'ancien cesse de fonctionner. Introuvable : `NotFoundException`. */
  resend(tenantId: number, invitationId: number, actorAccountId: number): Promise<PreparedInvitation>;
  /** Invalide aussitôt le lien. Introuvable : `NotFoundException`. */
  revoke(tenantId: number, invitationId: number, actorAccountId: number): Promise<void>;
  /** Crée le compte (identifiant libre) et son appartenance d'administrateur, mot de passe provisoire généré. */
  createDirectAdmin(input: CreateDirectAdminInput, db?: InvitationDb): Promise<CreateDirectAdminResult>;
}

/** Résultat du jeu de départ d'un tenant neuf (identifiants utiles aux étapes suivantes). */
export interface StarterPackResult {
  /** Rôle d'administration (tous les menus assignables). */
  adminRoleId: number;
  /** Groupe « Administrateurs » (groupe par défaut du premier administrateur). */
  adminGroupId: number;
}

/** Cause exacte d'un refus de création, vue par l'exploitant seul (FR-056). */
export type TenantCreationConflictCode =
  | 'TENANT_NAME_TAKEN'
  | 'TENANT_SLUG_TAKEN'
  | 'ADMIN_LOGIN_TAKEN'
  | 'CREATION_KEY_REUSED';

export interface TenantLifecycleEvent {
  tenantId: number;
  /** Début de la suspension qui vient de s'achever (`reactivated`) ou date de la suspension (`suspended`). */
  suspendedAt: Date | null;
  at: Date;
  actorAccountId: number;
}

/** Abonné aux changements d'état d'un tenant (traitements automatiques, notifications). */
export interface TenantLifecycleListener {
  onSuspended?(event: TenantLifecycleEvent): Promise<void> | void;
  /** À la réactivation : signaler les échéances arrivées à terme ; les actions irréversibles attendent une validation humaine (FR-062). */
  onReactivated?(event: TenantLifecycleEvent): Promise<void> | void;
}
