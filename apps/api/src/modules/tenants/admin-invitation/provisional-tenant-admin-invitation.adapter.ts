// ADAPTATEUR PROVISOIRE du port `TenantAdminInvitationPort`.
//
// Le lot « comptes et invitations » fournira le vrai service d'invitations (acceptation du lien,
// rattachement d'un compte existant, preuve d'adresse) et REMPLACERA cet adaptateur : il suffit
// alors de lier `TENANT_ADMIN_INVITATION_PORT` à sa classe. Cet adaptateur ne couvre que ce dont la
// console de l'exploitant a besoin : enregistrer, renvoyer et révoquer une invitation
// d'administrateur, et créer un administrateur direct (identifiant libre).
//
// Règles tenues ici :
//  - le jeton est tiré au hasard (32 octets) et seule son empreinte SHA-256 est conservée ;
//  - le jeton en clair ne vit qu'en mémoire, le temps d'un `deliver()` : il n'est ni renvoyé, ni
//    journalisé, ni écrit dans une trace ;
//  - une invitation en attente pour la même adresse est réutilisée (rotation du jeton), l'index
//    unique des invitations en attente n'a donc jamais à échouer ;
//  - une invitation d'un autre tenant ou inexistante donne la même réponse 404.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { Prisma, runAsPlatform, runAsTenant } from '@archivage/db';
import { normalizeLocale, t } from '../../../i18n';
import { PrismaService } from '../../prisma/prisma.service';
import {
  INVITATION_VALIDITY_DAYS,
  type CreateDirectAdminInput,
  type CreateDirectAdminResult,
  type InvitationDb,
  type InviteTenantAdminInput,
  type PreparedInvitation,
  type TenantAdminInvitationPort,
} from '../tenants.contracts';
import { TENANT_INVITATION_MAILER, type TenantInvitationMailer } from './tenant-invitation-mailer';

/** Coût bcrypt des mots de passe écrits par l'application. */
const BCRYPT_ROUNDS = 12;
/** Alphabet sans caractères ambigus (ni 0/O, ni 1/l/I). */
const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const PASSWORD_LENGTH = 16;
const DAY_MS = 24 * 60 * 60 * 1000;

const NOT_FOUND = () => new NotFoundException(t('Invitation introuvable'));

export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

export function generateProvisionalPassword(): string {
  let out = '';
  for (let i = 0; i < PASSWORD_LENGTH; i += 1) out += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  return out;
}

function newExpiry(): Date {
  return new Date(Date.now() + INVITATION_VALIDITY_DAYS * DAY_MS);
}

@Injectable()
export class ProvisionalTenantAdminInvitationAdapter implements TenantAdminInvitationPort {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TENANT_INVITATION_MAILER) private readonly mailer: TenantInvitationMailer,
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
    const email = input.email.trim().toLowerCase();
    const token = generateToken();
    const expiresAt = newExpiry();
    const common = {
      roleId: input.roleId,
      isAdmin: true,
      kind: input.kind,
      supportConsentRef: input.kind === 'support_admin' ? consent : null,
      invitedByAccountId: input.invitedByAccountId,
      tokenHash: hashInvitationToken(token),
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
    return this.prepared(input.tenantId, id, email, token, expiresAt, input.kind);
  }

  async resend(tenantId: number, invitationId: number, actorAccountId: number): Promise<PreparedInvitation> {
    void actorAccountId;
    const token = generateToken();
    const expiresAt = newExpiry();
    const row = await runAsPlatform(async () => {
      const current = await this.prisma.tenantInvitation.findFirst({
        where: { tenantInvitationId: invitationId, tenantId },
        select: { tenantInvitationId: true, status: true, email: true, kind: true },
      });
      if (!current) throw NOT_FOUND();
      if (current.status !== 'pending') throw this.notPending();
      // Garde sur l'état dans l'écriture : une acceptation concurrente ne se fait pas écraser.
      const done = await this.prisma.tenantInvitation.updateMany({
        where: { tenantInvitationId: invitationId, tenantId, status: 'pending' },
        data: { tokenHash: hashInvitationToken(token), expiresAt },
      });
      if (done.count === 0) throw this.notPending();
      return current;
    });
    return this.prepared(tenantId, row.tenantInvitationId, row.email, token, expiresAt, row.kind as 'member' | 'support_admin');
  }

  async revoke(tenantId: number, invitationId: number, actorAccountId: number): Promise<void> {
    void actorAccountId;
    await runAsPlatform(async () => {
      const current = await this.prisma.tenantInvitation.findFirst({
        where: { tenantInvitationId: invitationId, tenantId },
        select: { status: true },
      });
      if (!current) throw NOT_FOUND();
      if (current.status !== 'pending') throw this.notPending();
      const done = await this.prisma.tenantInvitation.updateMany({
        where: { tenantInvitationId: invitationId, tenantId, status: 'pending' },
        data: { status: 'revoked' },
      });
      if (done.count === 0) throw this.notPending();
    });
  }

  async createDirectAdmin(input: CreateDirectAdminInput, db?: InvitationDb): Promise<CreateDirectAdminResult> {
    const client = db ?? this.prisma;
    const login = input.login.trim();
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
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({
          code: 'ADMIN_LOGIN_TAKEN',
          message: t('Cet identifiant est déjà utilisé'),
          issues: [{ field: 'login', code: 'ADMIN_LOGIN_TAKEN' }],
        });
      }
      throw e;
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
    kind: 'member' | 'support_admin',
  ): PreparedInvitation {
    return {
      invitationId,
      expiresAt,
      deliver: async () => {
        const tenant = await runAsPlatform(() =>
          this.prisma.tenant.findUnique({ where: { tenantId }, select: { name: true, locale: true } }),
        );
        if (!tenant) return false;
        try {
          return await this.mailer.sendInvitation({
            tenantId,
            tenantName: tenant.name,
            locale: normalizeLocale(tenant.locale),
            to: email,
            token,
            expiresAt,
            kind,
          });
        } catch {
          return false;
        }
      },
    };
  }
}
