// Aides propres au groupe 2 de la campagne d'étanchéité (identité, droits, plateforme). Le harnais
// (`harness/*`) n'est pas modifié : ce fichier ajoute seulement ce dont ce groupe a besoin en plus,
// à savoir des comptes et appartenances supplémentaires, des jetons de plateforme ou de sélection,
// une doublure de messagerie et la liste des routes d'un contrôleur. Tout ce qu'il crée est supprimé
// par `Extras.dispose()` (base jetable uniquement).
import 'reflect-metadata';
import bcrypt from 'bcrypt';
import { listModelClassification, runAsPlatform, runAsTenant } from '@archivage/db';
import { JwtService } from '@nestjs/jwt';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod, type Type } from '@nestjs/common';
import type { JwtPayload } from '../../modules/auth/auth.types';
import type { AuthUser } from '../../modules/auth/auth.types';
import { invalidateAuthCache } from '../../modules/auth/auth-cache';
import { PLATFORM_ROUTE_KEY } from '../../modules/auth/platform-route.decorator';
import { IS_PUBLIC_KEY } from '../../modules/auth/public.decorator';
import type { PrismaService } from '../../modules/prisma/prisma.service';
import { expectIndistinguishableHttp, type Scenario, type SeedUser, type TenantWorld } from './harness/index.fake';

const unscoped = { unscoped: true, reason: 'campagne d’étanchéité : amorçage et nettoyage sur base jetable' } as const;
const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

// ── Doublure de messagerie ────────────────────────────────────────────────────────────────────

export interface SentMail {
  to: string | string[];
  link?: string | null;
  [key: string]: unknown;
}

/** Doublure explicite de `EmailService` : rien ne part, chaque message est consigné. */
export function createMailDouble() {
  const sent: SentMail[] = [];
  const record = async (input: SentMail): Promise<boolean> => {
    sent.push(input);
    return true;
  };
  return {
    sent,
    service: { send: record, sendTransactional: record, invalidateBrand: () => undefined },
    /** Jeton du dernier lien envoyé à `to` (le jeton n'existe que dans le lien du message). */
    lastToken(to: string): string {
      for (let i = sent.length - 1; i >= 0; i--) {
        const mail = sent[i]!;
        const target = Array.isArray(mail.to) ? mail.to : [mail.to];
        if (!target.includes(to)) continue;
        const text = JSON.stringify(mail);
        const found = /token=([A-Za-z0-9_-]{43})/.exec(text);
        if (found) return found[1]!;
      }
      throw new Error(`Aucun lien envoyé à ${to}`);
    },
  };
}

// ── Jetons ────────────────────────────────────────────────────────────────────────────────────

/** Jeton d'exploitant (session de plateforme), signé comme `AuthService.platformSession`. */
export function platformToken(jwt: JwtService, account: { accountId: number; login: string; sessionEpoch: number }): string {
  const payload: JwtPayload = {
    sub: 0,
    userId: null,
    accountId: account.accountId,
    tenantId: null,
    isOperator: true,
    username: account.login,
    isAdmin: false,
    userGroupId: null,
    fullName: account.login,
    ep: 0,
    tep: 0,
    aep: account.sessionEpoch,
    typ: 'platform',
  };
  return jwt.sign(payload);
}

/** Jeton de sélection d'organisation (`typ: select`). */
export function selectionToken(jwt: JwtService, account: { accountId: number; sessionEpoch: number }): string {
  return jwt.sign({ sub: 0, accountId: account.accountId, aep: account.sessionEpoch, typ: 'select' });
}

// ── Routes d'un contrôleur ────────────────────────────────────────────────────────────────────

export interface RouteInfo {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  controller: string;
  /** Route ouverte sans jeton (`@Public()`). */
  isPublic: boolean;
  /** Route réservée à l'exploitant (`@PlatformRoute()`). */
  isPlatform: boolean;
}

const METHOD_NAMES: Record<number, RouteInfo['method'] | undefined> = {
  [RequestMethod.GET]: 'GET',
  [RequestMethod.POST]: 'POST',
  [RequestMethod.PUT]: 'PUT',
  [RequestMethod.PATCH]: 'PATCH',
  [RequestMethod.DELETE]: 'DELETE',
};

const joinPath = (...parts: string[]): string =>
  '/' + parts.map((p) => p.replace(/^\/+|\/+$/g, '')).filter((p) => p.length > 0).join('/');

/** Routes déclarées par les contrôleurs (méthode, chemin complet sans préfixe `/api`). */
export function routesOf(...controllers: Type[]): RouteInfo[] {
  const routes: RouteInfo[] = [];
  for (const controller of controllers) {
    const base = (Reflect.getMetadata(PATH_METADATA, controller) as string | string[] | undefined) ?? '';
    const prefix = Array.isArray(base) ? base[0]! : base;
    for (const name of Object.getOwnPropertyNames(controller.prototype)) {
      if (name === 'constructor') continue;
      const handler = (controller.prototype as Record<string, unknown>)[name];
      if (typeof handler !== 'function') continue;
      const verb = Reflect.getMetadata(METHOD_METADATA, handler) as number | undefined;
      const sub = Reflect.getMetadata(PATH_METADATA, handler) as string | string[] | undefined;
      const method = verb === undefined ? undefined : METHOD_NAMES[verb];
      if (!method || sub === undefined) continue;
      const flag = (key: string): boolean => Reflect.getMetadata(key, handler) === true || Reflect.getMetadata(key, controller) === true;
      routes.push({
        method,
        path: joinPath(prefix, Array.isArray(sub) ? sub[0]! : sub),
        controller: controller.name,
        isPublic: flag(IS_PUBLIC_KEY),
        isPlatform: flag(PLATFORM_ROUTE_KEY),
      });
    }
  }
  return routes;
}

/** Remplace chaque segment `:param` par la valeur donnée (par nom) ou par `fallback`. */
export function fillPath(path: string, values: Record<string, number | string>, fallback: number | string): string {
  return path.replace(/:([A-Za-z]+)/g, (_m, name: string) => String(values[name] ?? fallback));
}

// ── Comptes, appartenances et tenants supplémentaires ──────────────────────────────────────────

export interface ExtraMember extends SeedUser {
  tenantId: number;
}

export interface ExtraTenant {
  /** Même forme que le monde de la campagne pour `Scenario.token` / `asTenant`. */
  world: TenantWorld;
  admin: ExtraMember;
  member: ExtraMember;
}

let counter = 0;
const uniq = (): string => `${Date.now().toString(36)}${(counter++).toString(36)}`;

/**
 * Données créées EN PLUS du monde de la campagne (et supprimées à `dispose`) : on ne touche ainsi
 * jamais aux comptes, appartenances ou tenants partagés par les autres scénarios.
 */
export class Extras {
  readonly tenantIds: number[] = [];
  readonly accountIds: number[] = [];
  private readonly watchedTenantIds: number[];

  constructor(
    private readonly prisma: PrismaService,
    private readonly s: Scenario,
  ) {
    this.watchedTenantIds = [s.world.A.tenantId, s.world.B.tenantId];
  }

  get jwt(): JwtService {
    return this.s.get(JwtService);
  }

  async account(
    options: { operator?: boolean; verifiedEmail?: boolean; disabled?: boolean; password?: string } = {},
  ): Promise<{ accountId: number; login: string; sessionEpoch: number }> {
    const login = options.verifiedEmail ? `extra-${uniq()}@campagne.test` : `extra-${uniq()}`;
    const passwordHash = options.password ? await bcrypt.hash(options.password, 4) : `campagne-non-utilisable-${login}`;
    const row = await runAsPlatform(
      () =>
        this.prisma.account.create({
          data: {
            login,
            firstName: 'Extra',
            lastName: login.slice(0, 20),
            passwordHash,
            isOperator: options.operator === true,
            isDisabled: options.disabled === true,
            ...(options.verifiedEmail ? { email: login, emailVerifiedAt: new Date() } : {}),
          },
          select: { accountId: true, sessionEpoch: true },
        }),
      unscoped,
    );
    this.accountIds.push(row.accountId);
    return { accountId: row.accountId, login, sessionEpoch: row.sessionEpoch };
  }

  /** Suit (pour nettoyage) un compte créé par le code testé, retrouvé par son adresse ou son identifiant. */
  async trackAccount(login: string): Promise<number | null> {
    const row = await runAsPlatform(
      () => this.prisma.account.findFirst({ where: { OR: [{ login }, { email: login }] }, select: { accountId: true } }),
      unscoped,
    );
    if (row && !this.accountIds.includes(row.accountId)) this.accountIds.push(row.accountId);
    return row?.accountId ?? null;
  }

  /** Compte exploitant et son jeton de plateforme. */
  async operator(): Promise<{ accountId: number; login: string; token: string }> {
    const acc = await this.account({ operator: true });
    return { accountId: acc.accountId, login: acc.login, token: platformToken(this.jwt, acc) };
  }

  /** Appartenance d'un compte (nouveau ou donné) dans un tenant du monde ou supplémentaire. */
  async member(
    tenant: Pick<TenantWorld, 'tenantId' | 'sessionEpoch' | 'group'>,
    options: { accountId?: number; login?: string; isAdmin?: boolean; roleId?: number | null; verifiedEmail?: boolean } = {},
  ): Promise<ExtraMember> {
    const acc =
      options.accountId !== undefined
        ? { accountId: options.accountId, login: options.login ?? `extra-${uniq()}` }
        : await this.account({ verifiedEmail: options.verifiedEmail });
    const login = options.login ?? acc.login;
    const fullName = `Extra ${login.slice(0, 12)}`;
    return runAsTenant(tenant.tenantId, async () => {
      const user = await this.prisma.appUser.create({
        data: {
          accountId: acc.accountId,
          username: login,
          firstName: 'Extra',
          lastName: 'Membre',
          fullName,
          passwordHash: `campagne-non-utilisable-${login}`,
          isAdmin: options.isAdmin === true,
          roleId: options.roleId ?? null,
        },
        select: { userId: true, sessionEpoch: true },
      });
      const ug = await this.prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: tenant.group.groupId, isDefault: true },
        select: { userGroupId: true },
      });
      const auth: AuthUser = {
        userId: user.userId,
        username: login,
        isAdmin: options.isAdmin === true,
        userGroupId: ug.userGroupId,
        fullName,
        tenantId: tenant.tenantId,
        accountId: acc.accountId,
        isOperator: false,
        tokenType: 'tenant',
      };
      return {
        key: 'member' as const,
        tenantId: tenant.tenantId,
        userId: user.userId,
        accountId: acc.accountId,
        userGroupId: ug.userGroupId,
        groupId: tenant.group.groupId,
        username: login,
        fullName,
        isAdmin: options.isAdmin === true,
        sessionEpoch: user.sessionEpoch,
        auth,
      };
    });
  }

  /** Jeton de tenant d'une appartenance supplémentaire. */
  tokenFor(tenant: Pick<TenantWorld, 'tenantId' | 'sessionEpoch'>, user: ExtraMember): string {
    return this.s.capp.tokenFor(tenant as TenantWorld, user);
  }

  /** Nouveau tenant (profil et un administrateur plus un membre), sans autre donnée. */
  async tenant(name = 'Extra'): Promise<ExtraTenant> {
    const slug = `extra-${uniq()}`;
    const tenant = await runAsPlatform(
      () =>
        this.prisma.tenant.create({
          data: { name: `${name} ${slug}`, slug },
          select: { tenantId: true, sessionEpoch: true },
        }),
      unscoped,
    );
    this.tenantIds.push(tenant.tenantId);
    const group = await runAsTenant(tenant.tenantId, () =>
      this.prisma.appGroup.create({ data: { name: 'Équipe' }, select: { groupId: true } }),
    );
    const base = { tenantId: tenant.tenantId, sessionEpoch: tenant.sessionEpoch, group: { groupId: group.groupId, name: 'Équipe' } };
    const admin = await this.member(base, { isAdmin: true });
    const member = await this.member(base, { isAdmin: false });
    const world = { ...base, key: 'A', slug, name: `${name} ${slug}` } as unknown as TenantWorld;
    return { world, admin, member };
  }

  /** Supprime tout ce qui a été créé, plus les lignes de plateforme visant les tenants suivis. */
  async dispose(): Promise<void> {
    invalidateAuthCache();
    const allTenants = [...this.tenantIds, ...this.watchedTenantIds];
    const models = listModelClassification()
      .filter((m) => m.kind === 'tenant')
      .map((m) => lowerFirst(m.name));
    await runAsPlatform(async () => {
      await this.prisma.$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe('SET LOCAL session_replication_role = replica');
          const client = tx as unknown as Record<string, { deleteMany(args: unknown): Promise<unknown> } | undefined>;
          if (this.tenantIds.length > 0) {
            for (const model of models) {
              await client[model]?.deleteMany({ where: { tenantId: { in: this.tenantIds } } });
            }
          }
          await tx.tenantInvitation.deleteMany({ where: { tenantId: { in: allTenants } } });
          await tx.tenantSuspension.deleteMany({ where: { tenantId: { in: allTenants } } });
          // Journal de la plateforme : append-only (refus par le client étendu et par la base hors mode réplica).
          await tx.$executeRawUnsafe(
            'DELETE FROM platform_audit WHERE tenant_id = ANY($1::int[]) OR actor_account_id = ANY($2::int[])',
            allTenants,
            this.accountIds,
          );
          // Appartenances des comptes supplémentaires dans les tenants du monde.
          if (this.accountIds.length > 0) {
            const rows = await tx.appUser.findMany({
              where: { accountId: { in: this.accountIds }, tenantId: { in: this.watchedTenantIds } },
              select: { userId: true },
            });
            const ids = rows.map((r) => r.userId);
            if (ids.length > 0) {
              await tx.appUserGroup.deleteMany({ where: { userId: { in: ids }, tenantId: { in: this.watchedTenantIds } } });
              await tx.appUser.deleteMany({ where: { userId: { in: ids }, tenantId: { in: this.watchedTenantIds } } });
            }
          }
          await tx.accountToken.deleteMany({ where: { accountId: { in: this.accountIds } } });
          await tx.account.deleteMany({ where: { accountId: { in: this.accountIds } } });
          if (this.tenantIds.length > 0) await tx.tenant.deleteMany({ where: { tenantId: { in: this.tenantIds } } });
        },
        { timeout: 60_000, maxWait: 30_000 },
      );
    }, unscoped);
    this.tenantIds.length = 0;
    this.accountIds.length = 0;
  }
}

/** Exécute `fn` avec un `Extras` qui est toujours nettoyé, même si le scénario échoue. */
export async function withExtras(s: Scenario, fn: (x: Extras) => Promise<void>): Promise<void> {
  const extras = new Extras(s.capp.prisma, s);
  try {
    await fn(extras);
  } finally {
    await extras.dispose();
  }
}

/** Attente (ms). */
export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

// ── Parcours générique : tous les points d'accès d'un module avec l'identifiant de l'autre tenant ──

export interface ProbeOptions {
  /** Jeton du tenant qui vise (`self`). */
  token: string;
  /** Identifiant (de n'importe quelle table) appartenant à l'AUTRE tenant. */
  foreignId: number;
  /** Tenant visé : sa réponse ne doit contenir aucun de ses identifiants ni marqueurs. */
  other: TenantWorld;
  /** Corps à envoyer, par `"METHOD /chemin/:param"` (défaut : objet vide). */
  bodies?: Record<string, Record<string, unknown>>;
  /** Routes à ignorer (`"METHOD /chemin"`). */
  skip?: string[];
  /** Statut attendu pour l'identifiant étranger et l'inexistant (défaut `4xx`). */
  status?: number | '4xx';
}

/**
 * Pour chaque route du module : sans paramètre, une LECTURE est jouée et ne doit rien contenir de
 * l'autre tenant ; avec paramètres, l'identifiant étranger et un identifiant inexistant doivent
 * donner la même réponse (statut et corps) et un refus client, jamais un succès. Renvoie le nombre
 * de routes jouées.
 */
export async function probeForeignRoutes(
  s: Scenario,
  controllers: Type[],
  options: ProbeOptions,
): Promise<number> {
  let played = 0;
  for (const route of routesOf(...controllers)) {
    const key = `${route.method} ${route.path}`;
    if (options.skip?.includes(key)) continue;
    const hasParams = route.path.includes(':');
    const send = (path: string) => {
      const body = options.bodies?.[key] ?? {};
      switch (route.method) {
        case 'GET':
          return s.http.get(path, options.token);
        case 'POST':
          return s.http.post(path, options.token).send(body);
        case 'PUT':
          return s.http.put(path, options.token).send(body);
        case 'PATCH':
          return s.http.patch(path, options.token).send(body);
        case 'DELETE':
          return s.http.delete(path, options.token);
      }
    };
    if (!hasParams) {
      if (route.method !== 'GET') continue;
      const res = await send(route.path);
      s.noLeak(res.body, options.other, key);
      played++;
      continue;
    }
    await expectIndistinguishableHttp(
      (id) => send(fillPath(route.path, {}, id)),
      options.foreignId,
      { status: options.status ?? '4xx' },
    );
    played++;
  }
  return played;
}
