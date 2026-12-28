import { Inject, Injectable } from '@nestjs/common';
import { t, tFor } from '../../../i18n';
import type { ZodType } from 'zod';
import {
  BASE_TOOL_KEYS,
  CATALOG_TOOL_KEYS,
  EffectRefusedError,
  IMPUTATION_RECIPIENTS_MAX,
  MAIL_INPUTATION_SYSTEM_CODES,
  WF_IMPUTABLE_ACTORS,
  imputationBaseArgsSchema,
  imputationCourrierArgsSchema,
  type ActionApplier,
  type ApplierContext,
  type ApplierResult,
  type ImputableActorsPort,
  type ImputationBaseArgs,
  type ImputationCourrierArgs,
} from '../catalog.contracts';
import { localeFor, NOTIFICATION_TITLE_MAX, recipientLocales, truncate } from './extra/extra-applier.utils';
import { IMPUTATION_MENU_KEYS } from './imputable-actors.service';
import { lockMailRow } from './row-locks';

/**
 * Applicateurs d'IMPUTATION de courrier (après validation humaine, dans la transaction du moteur).
 *
 * Règles (échec fermé ; un refus annule TOUTE la validation, message sans contenu de courrier) :
 *  - le valideur ET le lanceur détiennent un menu d'imputation (garde de `POST /courriers/imputations`) et
 *    peuvent LIRE le courrier (règle de l'outil `lire_courrier`) ; courrier non supprimé ;
 *  - chaque destinataire est imputable par le valideur ET par le lanceur (`ImputableActorsPort`) : un seul
 *    destinataire refusé => aucune imputation ;
 *  - type d'imputation = ligne ACTIVE de `mail_inputation_type` ; pas de doublon (acteur + type) dans l'action ;
 *  - une imputation identique encore ouverte (même courrier, acteur, type, `dateTreated` nul) n'est pas
 *    dupliquée (effet `already_present`) ;
 *  - échéance = maintenant + `delayDays` jours ; par défaut +2 jours pour les types système de validation
 *    DG (code 5) et Direction (code 14), reconnus par `systemCode` dans le tenant (jamais par identifiant), comme `createValidation` (+48 h), sinon aucune ;
 *  - écritures par `ctx.tx` seulement : `mail_inputation` (auteur = VALIDEUR) puis notification IN-APP
 *    « Courrier imputé : <objet> ». JAMAIS d'e-mail (le service de notifications envoie des e-mails hors
 *    transaction : il n'est pas appelé).
 *
 * LIMITE : le contrôle bureau d'ordre automatique (§06, `MailsService.autoValiderOnImputation`) n'est PAS
 * rejoué (il n'est pas transactionnel) : le courrier garde son état de contrôle, à valider par l'interface.
 */

const DAY_MS = 24 * 3600 * 1000;
const VALIDATION_DEFAULT_DELAY_DAYS = 2;
/** Codes système (`system_code`) des types de validation. */
const VALIDATION_SYSTEM_CODES: ReadonlySet<number> = new Set([
  MAIL_INPUTATION_SYSTEM_CODES.validationDG,
  MAIL_INPUTATION_SYSTEM_CODES.validationDirection,
]);

/** Clé `scratch` : imputations créées par le lot en cours (identifiants). */
export const SCRATCH_IMPUTATIONS_CREATED = 'imputation.created';

function parseWith<T>(schema: ZodType<T>, args: unknown, toolKey: string): T {
  const parsed = schema.safeParse(args);
  if (!parsed.success) {
    throw new EffectRefusedError(
      t("Arguments invalides pour l'action « {tool} » : aucune imputation n'a été appliquée.", { tool: toolKey }),
      'invalid_arguments',
    );
  }
  return parsed.data;
}

/** Cœur commun : applique une imputation (plusieurs destinataires) dans `ctx.tx`. */
export async function applyImputation(
  ctx: ApplierContext,
  args: ImputationCourrierArgs,
  toolKey: string,
  actors: ImputableActorsPort,
): Promise<ApplierResult> {
  const { tx, rights, now } = ctx;
  if (args.recipients.length < 1 || args.recipients.length > IMPUTATION_RECIPIENTS_MAX) {
    throw new EffectRefusedError(
      t("Nombre de destinataires invalide (1 à {max}) : aucune imputation n'a été appliquée.", {
        max: IMPUTATION_RECIPIENTS_MAX,
      }),
      'recipients_invalid',
    );
  }
  await rights.requireAnyMenu(IMPUTATION_MENU_KEYS, 'imputer un courrier');
  await rights.requireMailReadable(args.mailId);
  // Verrou du courrier (point de sérialisation : l'imputation n'existe pas encore) AVANT toute lecture/recherche de doublon.
  await lockMailRow(tx, args.mailId);

  const mail = await tx.mail.findFirst({ where: { mailId: args.mailId, isDeleted: false }, select: { mailId: true, title: true } });
  if (!mail) {
    throw new EffectRefusedError(
      t("Le courrier n°{mailId} est introuvable ou supprimé : aucune imputation n'a été appliquée.", {
        mailId: args.mailId,
      }),
      'mail_not_found',
    );
  }

  const seen = new Set<string>();
  for (const r of args.recipients) {
    const key = `${r.userGroupId}:${r.mailInputationTypeId}`;
    if (seen.has(key)) {
      throw new EffectRefusedError(
        t(
          "Le destinataire n°{id} figure deux fois avec le même type d'imputation : aucune imputation n'a été appliquée.",
          { id: r.userGroupId },
        ),
        'duplicate_recipient',
      );
    }
    seen.add(key);
  }

  for (const r of args.recipients) {
    const byValidator = await actors.isImputable(rights.validator, r.userGroupId);
    const byLauncher = byValidator && (await actors.isImputable(rights.launcher, r.userGroupId));
    if (!byValidator || !byLauncher) {
      throw new EffectRefusedError(
        t(
          "Le destinataire n°{id} n'est pas imputable (compte désactivé, sans accès au courrier, ou droits insuffisants du {role}) : aucune imputation n'a été appliquée.",
          { id: r.userGroupId, role: t(byValidator ? 'lanceur' : 'valideur') },
        ),
        'recipient_not_imputable',
      );
    }
  }

  const typeIds = [...new Set(args.recipients.map((r) => r.mailInputationTypeId))];
  const activeTypes = await tx.mailInputationType.findMany({
    where: { mailInputationTypeId: { in: typeIds }, isActive: true },
    select: { mailInputationTypeId: true, systemCode: true },
  });
  const active = new Set(activeTypes.map((row) => row.mailInputationTypeId));
  const validationTypeIds = new Set(
    activeTypes
      .filter((row) => row.systemCode !== null && VALIDATION_SYSTEM_CODES.has(row.systemCode))
      .map((row) => row.mailInputationTypeId),
  );
  for (const id of typeIds) {
    if (!active.has(id)) {
      throw new EffectRefusedError(
        t("Type d'imputation n°{id} inconnu ou inactif : aucune imputation n'a été appliquée.", { id }),
        'inputation_type_invalid',
      );
    }
  }

  const validatorId = ctx.validatorPrincipal.userGroupId;
  const title = (mail.title ?? '').trim();
  const mailTitle = title ? truncate(title, NOTIFICATION_TITLE_MAX) : `#${mail.mailId}`;
  const created: number[] = [];
  const alreadyPresent: number[] = [];
  const locales = await recipientLocales(
    ctx,
    args.recipients.map((r) => r.userGroupId),
  );
  for (const r of args.recipients) {
    const existing = await tx.mailInputation.findFirst({
      where: { mailId: mail.mailId, userId: r.userGroupId, mailInputationTypeId: r.mailInputationTypeId, dateTreated: null },
      select: { mailInputationId: true },
    });
    if (existing) {
      alreadyPresent.push(existing.mailInputationId);
      continue;
    }
    const delayDays =
      r.delayDays ?? (validationTypeIds.has(r.mailInputationTypeId) ? VALIDATION_DEFAULT_DELAY_DAYS : undefined);
    const row = await tx.mailInputation.create({
      data: {
        mailId: mail.mailId,
        userId: r.userGroupId,
        mailInputationTypeId: r.mailInputationTypeId,
        instructions: r.instructions ?? null,
        // Colonne TIMESTAMPTZ(0) : troncature à la seconde (PostgreSQL arrondirait les millisecondes).
          deadline: delayDays === undefined ? null : new Date(Math.floor((now.getTime() + delayDays * DAY_MS) / 1000) * 1000),
        createdBy: validatorId,
        createdAt: now,
      },
      select: { mailInputationId: true },
    });
    created.push(row.mailInputationId);
    // Notification lue par le destinataire : rédigée dans SA langue.
    const message = tFor(localeFor(locales, r.userGroupId), 'Courrier imputé : {title}', { title: mailTitle });
    await tx.notification.create({
      data: {
        recipientUserGroupId: r.userGroupId,
        message,
        targetType: 'mail',
        targetId: mail.mailId,
        createdAt: now,
      },
    });
  }

  const previous = ctx.scratch.get(SCRATCH_IMPUTATIONS_CREATED);
  ctx.scratch.set(SCRATCH_IMPUTATIONS_CREATED, [...(Array.isArray(previous) ? previous : []), ...created]);

  return {
    effects: [
      {
        tool: toolKey,
        summary: {
          status: created.length > 0 ? 'applied' : 'already_present',
          mailId: mail.mailId,
          recipients: args.recipients.length,
          created,
          alreadyPresent,
        },
      },
    ],
  };
}

/** `proposer_imputation_courrier` : imputation à plusieurs destinataires, type et délai. */
@Injectable()
export class ImputationCourrierApplier implements ActionApplier<ImputationCourrierArgs> {
  readonly toolKey = CATALOG_TOOL_KEYS.proposerImputationCourrier;
  readonly sideEffect = 1 as const;

  constructor(@Inject(WF_IMPUTABLE_ACTORS) private readonly actors: ImputableActorsPort) {}

  parse(args: unknown): ImputationCourrierArgs {
    return parseWith(imputationCourrierArgsSchema, args, this.toolKey);
  }

  apply(ctx: ApplierContext, args: ImputationCourrierArgs): Promise<ApplierResult> {
    return applyImputation(ctx, args, this.toolKey, this.actors);
  }
}

/**
 * `proposer_imputation` (outil de base W2) : un seul destinataire. Seul `target.kind = 'user'` est appliqué ;
 * `imputationType` (libellé libre) est rapproché, sans tenir compte de la casse, des types ACTIFS du
 * référentiel, sinon le type système « Pour Suivi » (code 10) du tenant. Mêmes règles que l'applicateur principal.
 */
@Injectable()
export class ImputationBaseApplier implements ActionApplier<ImputationBaseArgs> {
  readonly toolKey = BASE_TOOL_KEYS.proposerImputation;
  readonly sideEffect = 1 as const;

  constructor(@Inject(WF_IMPUTABLE_ACTORS) private readonly actors: ImputableActorsPort) {}

  parse(args: unknown): ImputationBaseArgs {
    return parseWith(imputationBaseArgsSchema, args, this.toolKey);
  }

  async apply(ctx: ApplierContext, args: ImputationBaseArgs): Promise<ApplierResult> {
    if (args.target.kind !== 'user') {
      throw new EffectRefusedError(
        t('Imputation à un rôle non prise en charge : proposer des destinataires précis. Aucune imputation n’a été appliquée.'),
        'target_role_unsupported',
      );
    }
    const typeId = await resolveTypeByLabel(ctx, args.imputationType);
    return applyImputation(
      ctx,
      { mailId: args.mailId, recipients: [{ userGroupId: args.target.id, mailInputationTypeId: typeId }], rationale: args.rationale },
      this.toolKey,
      this.actors,
    );
  }
}

/**
 * Type actif de même libellé (casse et espaces ignorés), sinon le type système « Pour Suivi » (code 10) du
 * tenant courant. Aucun repli sur un identifiant figé : tenant non amorcé => refus explicite.
 */
async function resolveTypeByLabel(ctx: ApplierContext, label: string | undefined): Promise<number> {
  const wanted = normalizeLabel(label);
  const types = await ctx.tx.mailInputationType.findMany({
    where: { isActive: true },
    select: { mailInputationTypeId: true, label: true, systemCode: true },
    orderBy: { mailInputationTypeId: 'asc' },
  });
  const byLabel = wanted ? types.find((row) => normalizeLabel(row.label) === wanted) : undefined;
  const found = byLabel ?? types.find((row) => row.systemCode === MAIL_INPUTATION_SYSTEM_CODES.pourSuivi);
  if (!found) {
    throw new EffectRefusedError(
      t("Type d'imputation par défaut introuvable : aucune imputation n'a été appliquée."),
      'inputation_type_invalid',
    );
  }
  return found.mailInputationTypeId;
}

function normalizeLabel(label: string | undefined | null): string {
  return typeof label === 'string' ? label.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fr') : '';
}
