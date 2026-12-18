// Adaptateur du port `TENANT_ADMIN_INVITATION_PORT` du lot « tenants » (console de l'exploitant) :
// enregistre, renvoie et révoque l'invitation d'un administrateur de tenant, et crée un
// administrateur direct (identifiant libre, mot de passe provisoire généré). Il remplace
// l'adaptateur provisoire du lot « tenants » : le lien produit est celui des invitations des
// collaborateurs (`/accept-invitation?token=…`), accepté par les routes de ce module.
//
// Les types ci-dessous reprennent À L'IDENTIQUE ceux de `modules/tenants/tenants.contracts.ts`
// (lot « tenants », fichier absent de cette branche) : le typage structurel les rend
// interchangeables à la fusion, sans dépendre de ce fichier. Le câblage (`useClass`) est fait par
// le chef de lot.
//
// Règles tenues ici :
//  - le jeton (32 octets) n'existe qu'en mémoire, le temps d'un `deliver()` : seule son empreinte est
//    écrite en base, et il n'est ni renvoyé, ni journalisé ;
//  - une invitation en attente pour la même adresse est réutilisée (rotation du jeton) : l'index
//    unique des invitations en attente n'échoue jamais ;
//  - une invitation d'un autre tenant, ou inexistante, donne le même 404 ;
//  - l'accès de l'exploitant au contenu d'un tenant reste impossible (FR-066) : l'invitation de
//    dépannage exige la référence de l'accord écrit du contact du tenant, et aucun mot de passe
//    connu de l'exploitant n'accompagne une invitation.
import { randomInt } from 'node:crypto';
import { Prisma, runAsPlatform, runAsTenant } from '@archivage/db';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { normalizeLocale, t } from '../../i18n';
import { generateSecureToken } from '../account/secure-token';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { buildInvitationEmail } from './invitation-email';
import { invitationExpiry, normalizeInvitationEmail } from './invitation-rules';

/** Forme d'une adresse : un identifiant libre ne peut pas l'avoir (FR-054). */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;
const BCRYPT_ROUNDS = 12;
/** Alphabet sans caractères ambigus (ni 0/O, ni 1/l/I). */
const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const PASSWORD_LENGTH = 16;

// ── Types du contrat (copie de `tenants.contracts.ts`) ────────────────────────────────────────

/** Client de transaction accepté par le port (la création d'un tenant est une seule transaction). */
export type InvitationDb = Pick<PrismaService, 'tenantInvitation' | 'account' | 'appUser' | 'appUserGroup'>;

export interface InviteTenantAdminInput {
  tenantId: number;
  email: string;
  displayName?: string | null;
  roleId: number | null;
  kind: 'member' | 'support_admin';
  supportConsentRef?: string | null;
  invitedByAccountId: number;
}

export interface PreparedInvitation {
  invitationId: number;
  expiresAt: Date;
  deliver(): Promise<boolean>;
}

export interface CreateDirectAdminInput {
  tenantId: number;
  login: string;
  firstName: string;
  lastName: string;
  roleId: number | null;
  groupId?: number | null;
  createdByAccountId: number;
}

export interface CreateDirectAdminResult {
  accountId: number;
  userId: number;
  login: string;
  provisionalPassword: string;
}

export interface TenantAdminInvitationPort {
  prepare(input: InviteTenantAdminInput, db?: InvitationDb): Promise<PreparedInvitation>;
  resend(tenantId: number, invitationId: number, actorAccountId: number): Promise<PreparedInvitation>;
  revoke(tenantId: number, invitationId: number, actorAccountId: number): Promise<void>;
  createDirectAdmin(input: CreateDirectAdminInput, db?: InvitationDb): Promise<CreateDirectAdminResult>;
}

const notFound = () => new NotFoundException(t('Invitation introuvable'));

/** Mot de passe provisoire généré par le système (jamais choisi ni connu de l'exploitant à l'avance). */
export function generateProvisionalPassword(): string {
  let out = '';
  for (let i = 0; i < PASSWORD_LENGTH; i += 1) out += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  return out;
}

@Injectable()
export class TenantAdminInvitationAdapter implements TenantAdminInvitationPort {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  async prepare(input: InviteTenantAdminInput, db?: InvitationDb): Promise<PreparedInvitation> {
    const client = db ?? this.prisma;
    const consent = input.supportConsentRef?.trim() ?? '';
    if (input.kind === 'support_admin' && consent === '') {
      throw new BadRequestException({
        code: 'SUPPORT_CONSENT_REQUIRED',
        message: t("La référence de l'accord écrit du contact est obligatoire"),
        issues: [{ field: 'supportConsentRef', code: 'SUPPORT_CONSENT_REQUIRED' }],
      });
    }
    const email = normalizeInvitationEmail(input.email);
    const { token, tokenHash } = generateSecureToken();
    const expiresAt = invitationExpiry();
    const common = {
      roleId: input.roleId,
      isAdmin: true,
      kind: input.kind,
      supportConsentRef: input.kind === 'support_admin' ? consent : null,
      invitedByAccountId: input.invitedByAccountId,
      tokenHash,
      expiresAt,
    };
    const id = await runAsPlatform(async () => {
      const existing = await client.tenantInvitation.findFirst({
        where: { tenantId: input.tenantId, email: { equals: email, mode: 'insensitive' }, status: 'pending' },
        select: { tenantInvitationId: true },
      });
      const row = existing
        ? await client.tenantInvitation.update({
            where: { tenantInvitationId: existing.tenantInvitationId },
            data: common,
            select: { tenantInvitationId: true },
          })
        : await client.tenantInvitation.create({
            data: { tenantId: input.tenantId, email, status: 'pending', ...common },
            select: { tenantInvitationId: true },
          });
      return row.tenantInvitationId;
    });
    return this.prepared(input.tenantId, id, email, token, expiresAt);
  }

  async resend(tenantId: number, invitationId: number, actorAccountId: number): Promise<PreparedInvitation> {
    void actorAccountId;
    const { token, tokenHash } = generateSecureToken();
    const expiresAt = invitationExpiry();
    const email = await runAsPlatform(async () => {
      const current = await this.prisma.tenantInvitation.findFirst({
        where: { tenantInvitationId: invitationId, tenantId },
        select: { email: true, status: true },
      });
      if (!current) throw notFound();
      if (current.status !== 'pending' && current.status !== 'expired') throw this.notPending();
      // Garde sur l'état dans l'écriture : une acceptation concurrente ne se fait pas écraser.
      let count: number;
      try {
        ({ count } = await this.prisma.tenantInvitation.updateMany({
          where: { tenantInvitationId: invitationId, tenantId, status: { in: ['pending', 'expired'] } },
          data: { tokenHash, expiresAt, status: 'pending' },
        }));
      } catch (error) {
        if ((error as { code?: string } | null)?.code === 'P2002') throw this.notPending();
        throw error;
      }
      if (count !== 1) throw this.notPending();
      return current.email;
    });
    return this.prepared(tenantId, invitationId, email, token, expiresAt);
  }

  async revoke(tenantId: number, invitationId: number, actorAccountId: number): Promise<void> {
    void actorAccountId;
    await runAsPlatform(async () => {
      const current = await this.prisma.tenantInvitation.findFirst({
        where: { tenantInvitationId: invitationId, tenantId },
        select: { status: true },
      });
      if (!current) throw notFound();
      if (current.status !== 'pending' && current.status !== 'expired') throw this.notPending();
      const done = await this.prisma.tenantInvitation.updateMany({
        where: { tenantInvitationId: invitationId, tenantId, status: { in: ['pending', 'expired'] } },
        data: { status: 'revoked' },
      });
      if (done.count !== 1) throw this.notPending();
    });
  }

  async createDirectAdmin(input: CreateDirectAdminInput, db?: InvitationDb): Promise<CreateDirectAdminResult> {
    const client = db ?? this.prisma;
    const login = input.login.trim();
    if (login === '' || ADDRESS_FORM.test(login)) {
      throw new BadRequestException({
        code: 'IDENTIFIER_ADDRESS_FORM',
        message: t("Un identifiant libre ne peut pas avoir la forme d'une adresse e-mail."),
        issues: [{ field: 'login', code: 'IDENTIFIER_ADDRESS_FORM' }],
      });
    }
    // Haché avant tout contrôle de conflit : temps comparables, libre ou pris.
    const provisionalPassword = generateProvisionalPassword();
    const passwordHash = await bcrypt.hash(provisionalPassword, BCRYPT_ROUNDS);
    let accountId: number;
    try {
      const account = await runAsPlatform(() =>
        client.account.create({
          data: { login, firstName: input.firstName, lastName: input.lastName, passwordHash, mustChangePwd: true },
          select: { accountId: true },
        }),
      );
      accountId = account.accountId;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'ADMIN_LOGIN_TAKEN',
          message: t('Cet identifiant est déjà utilisé'),
          issues: [{ field: 'login', code: 'ADMIN_LOGIN_TAKEN' }],
        });
      }
      throw error;
    }
    const user = await runAsTenant(input.tenantId, async () => {
      const created = await client.appUser.create({
        data: {
          tenantId: input.tenantId,
          accountId,
          username: login,
          firstName: input.firstName,
          lastName: input.lastName,
          fullName: `${input.firstName} ${input.lastName}`,
          passwordHash,
          mustChangePwd: true,
          isAdmin: true,
          roleId: input.roleId,
        },
        select: { userId: true },
      });
      if (input.groupId) {
        await client.appUserGroup.create({
          data: { tenantId: input.tenantId, userId: created.userId, groupId: input.groupId, isDefault: true },
          select: { userGroupId: true },
        });
      }
      return created;
    });
    return { accountId, userId: user.userId, login, provisionalPassword };
  }

  private notPending(): ConflictException {
    return new ConflictException({
      code: 'INVITATION_NOT_PENDING',
      message: t("Cette invitation n'est plus en attente"),
    });
  }

  /** Le jeton reste dans la fermeture de `deliver` : rien d'autre ne le reçoit. */
  private prepared(
    tenantId: number,
    invitationId: number,
    email: string,
    token: string,
    expiresAt: Date,
  ): PreparedInvitation {
    return {
      invitationId,
      expiresAt,
      deliver: async () => {
        try {
          const tenant = await runAsPlatform(() =>
            this.prisma.tenant.findUnique({
              where: { tenantId },
              select: { name: true, locale: true, timeZone: true },
            }),
          );
          if (!tenant) return false;
          const locale = normalizeLocale(tenant.locale);
          // Dans le contexte du tenant : l'identité (nom, logo) de l'e-mail est la sienne.
          return await runAsTenant(tenantId, () =>
            this.email.send(
              buildInvitationEmail({
                to: email,
                token,
                expiresAt,
                tenantName: tenant.name,
                locale,
                timeZone: tenant.timeZone,
              }),
            ),
          );
        } catch {
          return false;
        }
      },
    };
  }
}
