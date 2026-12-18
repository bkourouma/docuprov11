import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getTenantContext, runAsTenant } from '@archivage/db';
import {
  createMailer,
  normalizeMailLocale,
  type BrandConfig,
  type InlineLogo,
  type Mailer,
  type MailDetailRow,
  type MailSeverity,
  type SendMailInput,
} from '@archivage/mailer';
import { EmailTemplateService } from '../parametres/email-template.service';
import type { TransactionalMailInput, TransactionalMailSender } from './transactional-mail';

export type { MailDetailRow, MailSeverity, SendMailInput };

/** Durée de cache de l'identité et du logo. Voir `brandNow` pour le raisonnement. */
const BRAND_TTL_MS = 60_000;

/** Nombre maximal de tenants gardés en cache d'identité (le plus ancien est évincé en premier). */
const BRAND_CACHE_MAX = 200;

/** Identité résolue d'un tenant : texte + logo embarqué éventuel. */
interface CachedBrand {
  brand: BrandConfig;
  logo: InlineLogo | null;
  expiresAt: number;
}

/**
 * Canal e-mail des notifications (§03.5) — adaptateur Nest par-dessus `@archivage/mailer`, partagé
 * avec le worker (rappels planifiés) pour n'avoir qu'un seul gabarit et une seule politique
 * d'échec. Toute la logique vit dans le package ; ici on ne fait que câbler la configuration.
 *
 * Deux sources, deux durées de vie : le TRANSPORT (SMTP) vient de l'environnement et ne change pas
 * sans redémarrage ; l'IDENTITÉ (logo, nom, coordonnées) vient de la base, PAR TENANT, et peut
 * changer à tout moment depuis l'écran de paramétrage. D'où une identité résolue à l'envoi, mise en
 * cache par tenant, et non à la construction du transport.
 *
 * Implémente aussi `TransactionalMailSender` (invitation, réinitialisation) : cet envoi ne dépend
 * d'aucune session, le tenant est désigné explicitement par l'appelant.
 */
/**
 * Expéditeur propre au tenant : nom d'affichage = nom de l'organisation, Reply-To = e-mail de
 * contact. L'adresse d'envoi (SMTP_FROM) ne change pas. Sans identité (repli produit), rien.
 */
function senderIdentity(brand?: BrandConfig): { fromName?: string; replyTo?: string } {
  const fromName = brand?.orgName?.trim();
  const replyTo = brand?.contactEmail?.trim();
  return {
    ...(fromName ? { fromName } : {}),
    ...(replyTo ? { replyTo } : {}),
  };
}

@Injectable()
export class EmailService implements TransactionalMailSender {
  private readonly logger = new Logger(EmailService.name);
  private mailer: Mailer | null = null;
  /** Cache d'identité PAR TENANT (clé = tenantId) : jamais partagé entre deux tenants. */
  private readonly brandCache = new Map<number, CachedBrand>();

  constructor(
    private readonly config: ConfigService,
    private readonly settings: EmailTemplateService,
  ) {
    // Un changement de réglages d'un tenant vide le cache de CE tenant seulement.
    this.settings.onSettingsChanged((tenantId) => this.invalidateBrand(tenantId));
  }

  private get instance(): Mailer {
    if (!this.mailer) {
      const host = this.config.get<string>('SMTP_HOST');
      this.mailer = createMailer(
        {
          host,
          port: this.config.get<number>('SMTP_PORT'),
          user: this.config.get<string>('SMTP_USER'),
          password: this.config.get<string>('SMTP_PASSWORD'),
          from: this.config.get<string>('SMTP_FROM'),
          appBaseUrl: this.config.get<string>('APP_BASE_URL'),
          // Identité de repli seulement : la valeur affichée vient du paramétrage en base du
          // tenant, résolu à chaque envoi (cf. `brandNow`). Ces variables couvrent les
          // déploiements antérieurs à l'écran de paramétrage, où rien n'a encore été saisi.
          orgName: this.config.get<string>('MAIL_ORG_NAME'),
          logoUrl: this.config.get<string>('MAIL_LOGO_URL'),
          productName: 'DocuPro',
        },
        (msg) => this.logger.warn(msg),
      );
      this.logger.log(
        host
          ? `Canal e-mail actif via ${host}:${this.config.get<number>('SMTP_PORT') ?? 465}`
          : 'SMTP_HOST absent : canal e-mail désactivé (notifications in-app seules).',
      );
    }
    return this.mailer;
  }

  get enabled(): boolean {
    return this.instance.enabled;
  }

  /** Vide le cache d'identité d'un tenant (appelé quand ses réglages changent). */
  invalidateBrand(tenantId: number): void {
    this.brandCache.delete(tenantId);
  }

  private storeBrand(tenantId: number, entry: CachedBrand, now: number): void {
    if (this.brandCache.size >= BRAND_CACHE_MAX && !this.brandCache.has(tenantId)) {
      for (const [key, value] of this.brandCache) {
        if (value.expiresAt <= now) this.brandCache.delete(key);
      }
      // Toujours plein : on évince le plus ancien (ordre d'insertion de la Map).
      if (this.brandCache.size >= BRAND_CACHE_MAX) {
        const oldest = this.brandCache.keys().next();
        if (!oldest.done) this.brandCache.delete(oldest.value);
      }
    }
    this.brandCache.delete(tenantId);
    this.brandCache.set(tenantId, entry);
  }

  /**
   * Identité du moment du TENANT COURANT (texte + logo embarqué), avec un cache d'une minute par
   * tenant. Un envoi groupé touche la même ligne autant de fois qu'il y a de destinataires : une
   * imputation à quinze personnes déclencherait quinze lectures identiques (base + fichier logo).
   * Le TTL reste court pour qu'une correction se voie sans redémarrage ; l'écran de paramétrage
   * invalide en plus le cache du tenant.
   *
   * Une lecture en échec (ou l'absence de contexte tenant) ne fait pas échouer l'envoi : on retombe
   * sur l'identité d'environnement. Un e-mail moins personnalisé vaut mieux qu'une notification
   * perdue.
   */
  private async brandNow(): Promise<{ brand?: BrandConfig; inlineLogo?: InlineLogo }> {
    const tenantId = getTenantContext()?.tenantId;
    if (tenantId === undefined) return {};
    const now = Date.now();
    const hit = this.brandCache.get(tenantId);
    if (hit && now < hit.expiresAt) {
      return { brand: hit.brand, inlineLogo: hit.logo ?? undefined };
    }
    try {
      const [brand, logo] = await Promise.all([this.settings.brand(), this.settings.inlineLogo()]);
      this.storeBrand(tenantId, { brand, logo, expiresAt: now + BRAND_TTL_MS }, now);
      return { brand, inlineLogo: logo ?? undefined };
    } catch (e) {
      this.logger.warn(
        `Identité e-mail illisible, repli sur la configuration : ${e instanceof Error ? e.message : String(e)}`,
      );
      return {};
    }
  }

  /** Envoie un e-mail. Ne rejette JAMAIS : `false` en cas d'échec ou de canal désactivé. */
  async send(input: SendMailInput): Promise<boolean> {
    const { brand, inlineLogo } = await this.brandNow();
    return this.instance.send({
      ...input,
      ...(brand ? { brand } : {}),
      ...(inlineLogo ? { inlineLogo } : {}),
      ...senderIdentity(brand),
    });
  }

  /**
   * E-mail transactionnel, indépendant de toute session. L'identité (nom, coordonnées, logo) est
   * celle du tenant `input.tenantId`, lue sous son contexte ; sans `tenantId`, identité par défaut
   * du produit (variables `MAIL_*`, aucune lecture de réglage). Ne rejette JAMAIS ; le lien (qui
   * peut porter un jeton) n'est jamais journalisé.
   */
  async sendTransactional(input: TransactionalMailInput): Promise<boolean> {
    try {
      if (!this.enabled) return false;

      const tenantId = input.tenantId ?? null;
      const { brand, inlineLogo } =
        tenantId == null ? {} : await runAsTenant(tenantId, () => this.brandNow());

      // Une URL absolue est transmise telle quelle ; un chemin relatif est préfixé par le mailer
      // avec APP_BASE_URL.
      const link = input.link?.trim() || null;
      const absolute = link !== null && /^https?:\/\//i.test(link);

      return await this.instance.send({
        to: input.to,
        subject: input.subject,
        title: input.title,
        body: input.body,
        locale: normalizeMailLocale(input.locale),
        actionLabel: input.actionLabel,
        footerNote: input.footerNote,
        ...(link === null ? {} : absolute ? { actionUrl: link } : { link }),
        ...(brand ? { brand } : {}),
        ...(inlineLogo ? { inlineLogo } : {}),
        ...senderIdentity(brand),
      });
    } catch (e) {
      // Message d'erreur seulement : ni l'adresse ni le lien (jeton) ne sont journalisés.
      this.logger.warn(
        `Envoi transactionnel abandonné : ${e instanceof Error ? e.message : String(e)}`,
      );
      return false;
    }
  }
}
