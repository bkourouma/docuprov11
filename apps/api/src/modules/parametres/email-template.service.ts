import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve, sep } from 'node:path';
import { currentTenantId, getTenantContext, runAsPlatform, runAsTenant } from '@archivage/db';
import {
  brandFromRow,
  loadInlineLogo,
  type BrandConfig,
  type EmailBrandRow,
  type InlineLogo,
} from '@archivage/mailer';
import { t } from '../../i18n';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import type { UpdateEmailTemplateDto } from './email-template.dto';

/** Fichier déposé (multipart) — forme fournie par multer via @UploadedFile. */
export interface UploadedLogo {
  originalname: string;
  buffer: Buffer;
  size: number;
}

/** Sous-dossier des ressources de marque, DANS le dossier du tenant : `<ARCHIVES_PATH>/<tenantId>/_branding`. */
const BRANDING_DIR = '_branding';

/** Nom de fichier FIXE : un seul logo à la fois par tenant, on écrase toujours le même. */
const LOGO_BASENAME = 'email-logo';

/** Identifiant court d'un tenant : minuscules, chiffres, tirets ; 63 caractères au plus. */
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Réponse unique pour tout refus d'accès au logo : aucun indice sur la cause. */
const LOGO_NOT_FOUND = 'Logo introuvable';

/**
 * Formats acceptés. Le SVG est refusé sciemment : il peut contenir du script, il serait servi
 * publiquement, et la plupart des clients mail ne l'affichent pas de toute façon.
 */
const ACCEPTED_LOGO: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

/** 1 Mo : un logo d'e-mail est affiché en 72 px de large, au-delà c'est un fichier mal préparé. */
const MAX_LOGO_BYTES = 1024 * 1024;

/** Champs lus pour construire l'identité — miroir de `EmailBrandRow` côté mailer. */
const BRAND_SELECT = {
  orgName: true,
  logoFileName: true,
  contactEmail: true,
  websiteUrl: true,
} as const;

export interface EmailTemplateSettingResponse extends EmailBrandRow {
  logoOriginalName: string | null;
  updatedAt: Date | null;
}

/** Cible de service d'un logo (chemin du fichier + type MIME). */
export interface LogoTarget {
  filePath: string;
  contentType: string;
}

/**
 * Paramétrage de l'identité des e-mails de notification (§03.5).
 *
 * Auparavant portée par les variables `MAIL_ORG_NAME` / `MAIL_LOGO_URL`, ce
 * qui imposait un accès au serveur et un redémarrage pour corriger un simple libellé. Le
 * paramétrage vit désormais en base, sur UNE LIGNE PAR TENANT (clé unique = tenantId), et les
 * variables d'environnement subsistent comme REPLI : un déploiement existant garde son identité
 * tant que personne n'a rien saisi.
 *
 * Aucune valeur n'est inventée. Un champ vide est stocké `null` et le gabarit l'omet — ce qui rend
 * l'écran de paramétrage sûr à laisser incomplet.
 *
 * Toutes les méthodes (sauf `getLogoTargetBySlug` et `logoPublicUrl`) s'exécutent dans le contexte
 * du tenant courant.
 */
@Injectable()
export class EmailTemplateService {
  private readonly listeners: Array<(tenantId: number) => void> = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Abonnement aux changements de réglages d'un tenant (texte ou logo). `EmailService` s'en sert
   * pour vider le cache d'identité de CE tenant ; un écouteur défaillant ne fait jamais échouer
   * l'enregistrement.
   */
  onSettingsChanged(listener: (tenantId: number) => void): void {
    this.listeners.push(listener);
  }

  private notifyChanged(tenantId: number): void {
    for (const listener of this.listeners) {
      try {
        listener(tenantId);
      } catch {
        /* le cache expirera de lui-même (TTL) */
      }
    }
  }

  /** Dossier des ressources de marque d'un tenant : `<ARCHIVES_PATH>/<tenantId>/_branding`. */
  private brandingDirFor(tenantId: number): string {
    return join(this.config.getOrThrow<string>('ARCHIVES_PATH'), String(tenantId), BRANDING_DIR);
  }

  /**
   * URL publique du logo d'un tenant, pour les gabarits d'e-mail qui ont besoin d'un lien (la route
   * est publique : un client mail la télécharge sans session). Le préfixe global de l'API est `api`.
   */
  logoPublicUrl(slug: string): string {
    const base = (this.config.get<string>('APP_BASE_URL') ?? '').replace(/\/$/, '');
    return `${base}/api/parametres/email-template/logo/${encodeURIComponent(slug)}`;
  }

  /**
   * Identité de repli, issue des variables `MAIL_*`. Ne porte que les champs qui existaient avant la
   * table ; `MAIL_LOGO_URL` sert de logo de repli — mais uniquement s'il est PUBLIC (ex. un CDN),
   * car il reste référencé par URL, contrairement au logo local qui est embarqué.
   */
  private get envFallback(): BrandConfig {
    return {
      orgName: this.config.get<string>('MAIL_ORG_NAME') ?? null,
      logoUrl: this.config.get<string>('MAIL_LOGO_URL') ?? null,
      productName: 'DocuPro',
    };
  }

  /** Ligne de paramétrage du tenant courant, ou `null` si personne n'a encore rien saisi. */
  private findRow() {
    return this.prisma.emailTemplateSetting.findFirst({
      where: { tenantId: currentTenantId() },
      select: { ...BRAND_SELECT, logoOriginalName: true, updatedAt: true },
    });
  }

  /** Vue de l'écran de paramétrage : la ligne telle quelle. */
  async get(): Promise<EmailTemplateSettingResponse> {
    const row = await this.findRow();
    return {
      orgName: row?.orgName ?? null,
      logoFileName: row?.logoFileName ?? null,
      logoOriginalName: row?.logoOriginalName ?? null,
      contactEmail: row?.contactEmail ?? null,
      websiteUrl: row?.websiteUrl ?? null,
      updatedAt: row?.updatedAt ?? null,
    };
  }

  /** Identité TEXTE prête pour le gabarit — repli d'environnement fusionné champ par champ. */
  async brand(): Promise<BrandConfig> {
    const row = await this.prisma.emailTemplateSetting.findFirst({
      where: { tenantId: currentTenantId() },
      select: BRAND_SELECT,
    });
    return brandFromRow(row, this.envFallback);
  }

  /**
   * Logo à embarquer dans l'e-mail (pièce jointe CID). Lit le fichier déposé dans le dossier du
   * tenant courant. `null` si aucun logo local : l'e-mail retombe alors sur le logo d'environnement
   * s'il y en a un. Aucun repli vers un dossier commun à plusieurs tenants.
   */
  async inlineLogo(): Promise<InlineLogo | null> {
    const tenantId = currentTenantId();
    const row = await this.prisma.emailTemplateSetting.findFirst({
      where: { tenantId },
      select: { logoFileName: true },
    });
    const name = this.safeLogoName(row?.logoFileName);
    return name ? loadInlineLogo(this.brandingDirFor(tenantId), name) : null;
  }

  /**
   * Enregistre le paramétrage du tenant courant. `upsert` sur `tenantId` : la ligne peut ne pas
   * exister (premier enregistrement), et la clé unique garantit une seule ligne par tenant.
   *
   * Seules les clés PRÉSENTES dans la requête sont écrites — un formulaire partiel (l'onglet
   * « Coordonnées » seul, par exemple) ne doit pas effacer les champs qu'il n'affiche pas.
   */
  async update(dto: UpdateEmailTemplateDto, user: AuthUser): Promise<EmailTemplateSettingResponse> {
    const data = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const tenantId = currentTenantId();

    await this.prisma.emailTemplateSetting.upsert({
      where: { tenantId },
      create: { tenantId, ...data, updatedBy: user.userGroupId },
      update: { ...data, updatedBy: user.userGroupId },
    });
    this.notifyChanged(tenantId);
    return this.get();
  }

  /**
   * Dépôt du logo. Le fichier porte un nom FIXE (`email-logo.<ext>`) dans le dossier du tenant : un
   * seul logo à la fois, on écrase toujours le même. L'ancien binaire est supprimé lorsque
   * l'extension change, pour ne pas laisser deux logos concurrents dans le dossier. Le logo est
   * ensuite EMBARQUÉ dans chaque e-mail (pièce jointe CID) — il n'a besoin d'aucune URL publique.
   */
  async uploadLogo(
    file: UploadedLogo | undefined,
    user: AuthUser,
  ): Promise<EmailTemplateSettingResponse> {
    if (!file?.buffer?.length) throw new BadRequestException('Aucun fichier reçu');
    if (file.buffer.byteLength > MAX_LOGO_BYTES) {
      throw new BadRequestException('Logo trop volumineux (1 Mo maximum)');
    }

    const ext = extname(file.originalname ?? '').toLowerCase();
    if (!ACCEPTED_LOGO[ext]) {
      throw new BadRequestException(
        t('Format non accepté ({ext}) — attendu : {formats}', {
          ext: ext || t('inconnu'),
          formats: Object.keys(ACCEPTED_LOGO).join(', '),
        }),
      );
    }

    const tenantId = currentTenantId();
    const dir = this.brandingDirFor(tenantId);
    const previous = await this.prisma.emailTemplateSetting.findFirst({
      where: { tenantId },
      select: { logoFileName: true },
    });

    const fileName = `${LOGO_BASENAME}${ext}`;
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, fileName), file.buffer);

    const previousName = this.safeLogoName(previous?.logoFileName);
    if (previousName && previousName !== fileName) {
      await unlink(join(dir, previousName)).catch(() => undefined);
    }

    await this.prisma.emailTemplateSetting.upsert({
      where: { tenantId },
      create: {
        tenantId,
        logoFileName: fileName,
        logoOriginalName: file.originalname?.slice(0, 260) ?? null,
        updatedBy: user.userGroupId,
      },
      update: {
        logoFileName: fileName,
        logoOriginalName: file.originalname?.slice(0, 260) ?? null,
        updatedBy: user.userGroupId,
      },
    });

    this.notifyChanged(tenantId);
    return this.get();
  }

  /** Retire le logo local. Le logo d'environnement éventuel reprend alors le relais dans les e-mails. */
  async deleteLogo(user: AuthUser): Promise<EmailTemplateSettingResponse> {
    const tenantId = currentTenantId();
    const row = await this.prisma.emailTemplateSetting.findFirst({
      where: { tenantId },
      select: { logoFileName: true },
    });
    if (row?.logoFileName) {
      const name = this.safeLogoName(row.logoFileName);
      if (name) await unlink(join(this.brandingDirFor(tenantId), name)).catch(() => undefined);
      await this.prisma.emailTemplateSetting.update({
        where: { tenantId },
        data: { logoFileName: null, logoOriginalName: null, updatedBy: user.userGroupId },
      });
      this.notifyChanged(tenantId);
    }
    return this.get();
  }

  /**
   * Nom de fichier relu de la base, accepté seulement s'il s'agit d'un simple nom (sans dossier)
   * d'extension reconnue ; `null` sinon. Le nom écrit par `uploadLogo` est toujours de la forme
   * `email-logo.<ext>`.
   */
  private safeLogoName(fileName: string | null | undefined): string | null {
    const name = fileName?.trim();
    if (!name || basename(name) !== name) return null;
    return ACCEPTED_LOGO[extname(name).toLowerCase()] ? name : null;
  }

  /**
   * Cible du logo du tenant `tenantId` : ligne relue sous le contexte de ce tenant, fichier vérifié
   * dans le dossier de CE tenant. 404 générique dans tous les cas d'absence.
   */
  private async logoTargetOf(tenantId: number): Promise<LogoTarget> {
    const row = await this.prisma.emailTemplateSetting.findFirst({
      where: { tenantId },
      select: { logoFileName: true },
    });
    const name = this.safeLogoName(row?.logoFileName);
    if (!name) throw new NotFoundException(LOGO_NOT_FOUND);

    const dir = resolve(this.brandingDirFor(tenantId));
    const filePath = resolve(dir, name);
    if (!filePath.startsWith(dir + sep)) throw new NotFoundException(LOGO_NOT_FOUND);
    // Le binaire a pu disparaître du disque (restauration partielle, purge) : même 404, le client
    // mail se contentera d'omettre l'image.
    await access(filePath).catch(() => {
      throw new NotFoundException(LOGO_NOT_FOUND);
    });
    return { filePath, contentType: ACCEPTED_LOGO[extname(name).toLowerCase()] };
  }

  /**
   * Cible du logo du tenant de la SESSION (aperçu de l'écran de paramétrage). Sans contexte tenant
   * (appel public sans identifiant court), même 404 que pour un logo absent.
   */
  async getLogoTarget(): Promise<LogoTarget> {
    const ctx = getTenantContext();
    if (!ctx) throw new NotFoundException(LOGO_NOT_FOUND);
    return this.logoTargetOf(ctx.tenantId);
  }

  /**
   * Cible du logo public d'un tenant désigné par son identifiant court. Seul le modèle Tenant
   * (tenantId, status, slug) est lu en contexte plateforme ; la ligne de réglage et le fichier le
   * sont ensuite sous le contexte de ce tenant. Identifiant mal formé ou inconnu, tenant non actif,
   * logo absent : une seule et même réponse 404.
   */
  async getLogoTargetBySlug(slug: string): Promise<LogoTarget> {
    if (typeof slug !== 'string' || slug.length > 63 || !SLUG_PATTERN.test(slug)) {
      throw new NotFoundException(LOGO_NOT_FOUND);
    }
    const tenant = await runAsPlatform(() =>
      this.prisma.tenant.findFirst({
        where: { slug },
        select: { tenantId: true, status: true, slug: true },
      }),
    );
    if (!tenant || tenant.status !== 'active') throw new NotFoundException(LOGO_NOT_FOUND);
    return runAsTenant(tenant.tenantId, () => this.logoTargetOf(tenant.tenantId));
  }
}
