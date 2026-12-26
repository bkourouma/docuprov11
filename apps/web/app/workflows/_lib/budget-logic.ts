// Docu-Flow — plafonds de coût des agents et arrêt d'urgence : logique PURE (sans React, sans réseau).
// Les formes d'entrée sont structurelles (WfBudgetDto, WfAgentStatusDto, WfAgentBudgetOverviewDto).
import { WF_BUDGET_PERIOD_KIND_LABELS, isWfBudgetPeriodKind } from '@archivage/types';
import { intlTag, type Locale } from '../../i18n/config';
import { formatNumber } from '../../i18n/format';
import { createTranslator } from '../../i18n/translate';
import type { TFunction, TnFunction } from '../../i18n/types';

/** Traducteur par défaut des fonctions de logique : le français (les textes sources). */
const frT: TFunction = createTranslator('fr').t;
const frTn: TnFunction = createTranslator('fr').tn;

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------

export const BUDGET_CAP_MAX = 9_999_999_999;

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Montant selon la langue, avec devise (« 1 234,50 XOF » en français) ; « — » si absent ou invalide. */
export function formatAmount(value: string | number | null | undefined, currency: string, locale: Locale = 'fr'): string {
  const n = toNumber(value);
  if (n === null) return '—';
  const text = formatNumber(locale, n, { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const cur = (currency ?? '').trim();
  return cur === '' ? text : `${text} ${cur}`;
}

/** Nombre de jetons avec les séparateurs de la langue (« 1 234 567 ») ; accepte les entiers décimaux très grands. */
export function formatTokens(value: string | number | null | undefined, locale: Locale = 'fr'): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    // Entier décimal possiblement hors des entiers sûrs : BigInt est formaté tel quel par Intl.
    return new Intl.NumberFormat(intlTag(locale), { maximumFractionDigits: 0 }).format(BigInt(value.trim()));
  }
  const n = toNumber(value);
  return n === null ? '—' : formatNumber(locale, n, { maximumFractionDigits: 0 });
}

export function periodKindLabel(kind: number, t: TFunction = frT): string {
  return isWfBudgetPeriodKind(kind) ? t(WF_BUDGET_PERIOD_KIND_LABELS[kind]) : t('Période inconnue');
}

// ---------------------------------------------------------------------------
// Consommation
// ---------------------------------------------------------------------------

export interface BudgetLike {
  periodKind: number;
  capAmount: string | null;
  consumedAmount: string;
  consumedTokens?: string;
  alertThreshold: string;
  currency: string;
  emergencyStop?: boolean;
}

/**
 * Part du plafond consommée (0 = rien, 1 = plafond atteint) ; null sans plafond. Un plafond de 0 est traité
 * comme atteint (aucune dépense permise) : ratio 1.
 */
export function consumptionRatio(budget: Pick<BudgetLike, 'capAmount' | 'consumedAmount'>): number | null {
  const cap = toNumber(budget.capAmount);
  if (cap === null) return null;
  const used = Math.max(0, toNumber(budget.consumedAmount) ?? 0);
  if (cap <= 0) return 1;
  return used / cap;
}

export type ConsumptionLevelKey = 'ok' | 'attention' | 'depasse';

export interface ConsumptionLevel {
  level: ConsumptionLevelKey;
  /** Libellé texte (le niveau ne doit jamais reposer sur la couleur seule). */
  label: string;
  ratio: number | null;
}

/** Niveau : « attention » dès le seuil d'alerte, « dépassé » dès 100 % du plafond. Seuil invalide : 0,8. */
export function consumptionLevel(
  budget: Pick<BudgetLike, 'capAmount' | 'consumedAmount' | 'alertThreshold'>,
  tr: TFunction = frT,
): ConsumptionLevel {
  const ratio = consumptionRatio(budget);
  if (ratio === null) return { level: 'ok', label: tr('Sans plafond'), ratio: null };
  const t = toNumber(budget.alertThreshold);
  const threshold = t === null || t < 0 || t > 1 ? 0.8 : t;
  if (ratio >= 1) return { level: 'depasse', label: tr('Plafond atteint ou dépassé'), ratio };
  if (ratio >= threshold) return { level: 'attention', label: tr('Seuil d’alerte atteint'), ratio };
  return { level: 'ok', label: tr('Dans le budget'), ratio };
}

/** Pourcentage entier (« 24 % ») ; « — » si nul. */
export function formatPercent(ratio: number | null, tr: TFunction = frT, locale: Locale = 'fr'): string {
  return ratio === null || !Number.isFinite(ratio) ? '—' : tr('{n} %', { n: formatNumber(locale, Math.round(ratio * 100)) });
}

/** Phrase de synthèse d'un budget. */
export function describeBudget(budget: BudgetLike, tr: TFunction = frT, locale: Locale = 'fr'): string {
  const period = periodKindLabel(budget.periodKind, tr);
  const used = formatAmount(budget.consumedAmount, budget.currency, locale);
  const tokens = budget.consumedTokens !== undefined ? formatTokens(budget.consumedTokens, locale) : null;
  const lvl = consumptionLevel(budget, tr);
  let text: string;
  if (lvl.ratio === null) {
    text =
      tokens === null
        ? tr('{period} : {used} consommés, sans plafond.', { period, used })
        : tr('{period} : {used} consommés, {tokens} jetons, sans plafond.', { period, used, tokens });
  } else {
    const cap = formatAmount(budget.capAmount, budget.currency, locale);
    const percent = formatPercent(lvl.ratio, tr, locale);
    const level = lvl.label.toLowerCase();
    text =
      tokens === null
        ? tr('{period} : {used} consommés sur {cap} ({percent}) — {level}.', { period, used, cap, percent, level })
        : tr('{period} : {used} consommés, {tokens} jetons sur {cap} ({percent}) — {level}.', {
            period,
            used,
            tokens,
            cap,
            percent,
            level,
          });
  }
  if (budget.emergencyStop === true) text += ` ${tr('Arrêt d’urgence actif.')}`;
  return text;
}

// ---------------------------------------------------------------------------
// Saisies
// ---------------------------------------------------------------------------

export interface ParsedNumber {
  ok: boolean;
  /** null = champ vide (plafond retiré) ou saisie invalide, selon `ok`. */
  value: number | null;
  error?: string;
}

const THOUSANDS_GROUPED: Partial<Record<Locale, RegExp>> = {
  en: /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/,
  ar: /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/,
  es: /^[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/,
};

const cleanNumber = (raw: string): string => (raw ?? '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');

/** Plafond : vide = retirer le plafond (null) ; sinon nombre de 0 à 9 999 999 999, 4 décimales au plus. */
export function parseCapInput(raw: string, tr: TFunction = frT, locale: Locale = 'fr'): ParsedNumber {
  // « 1,000 » en anglais (ou « 1.000 » en espagnol) vaut mille à la lecture : on refuse au lieu d'enregistrer 1.
  const thousands = THOUSANDS_GROUPED[locale];
  if (thousands?.test((raw ?? '').replace(/[\s\u00a0\u202f]/g, ''))) {
    return { ok: false, value: null, error: tr('Saisissez le montant sans séparateur de milliers (par exemple 5000).') };
  }
  const s = cleanNumber(raw);
  if (s === '') return { ok: true, value: null };
  if (!/^\d*\.?\d+$/.test(s)) {
    return {
      ok: false,
      value: null,
      error: tr('Saisissez un montant positif (par exemple 5000 ou 12,5), ou laissez vide pour retirer le plafond.'),
    };
  }
  const decimals = s.includes('.') ? s.split('.')[1]!.length : 0;
  if (decimals > 4) return { ok: false, value: null, error: tr('Le montant accepte au plus 4 décimales.') };
  const n = Number(s);
  if (n > BUDGET_CAP_MAX) {
    return {
      ok: false,
      value: null,
      error: tr('Le plafond ne peut pas dépasser {max}.', { max: formatNumber(locale, BUDGET_CAP_MAX) }),
    };
  }
  return { ok: true, value: n };
}

/** Seuil d'alerte saisi en pourcentage (0 à 100, « 80 » ou « 80 % ») converti en fraction (0 à 1). */
export function parseThresholdInput(raw: string, tr: TFunction = frT): ParsedNumber {
  const s = cleanNumber((raw ?? '').replace('%', ''));
  if (s === '') return { ok: false, value: null, error: tr('Saisissez un pourcentage entre 0 et 100 (par exemple 80).') };
  if (!/^\d*\.?\d+$/.test(s)) return { ok: false, value: null, error: tr('Le seuil doit être un pourcentage entre 0 et 100.') };
  const n = Number(s);
  if (n > 100) return { ok: false, value: null, error: tr('Le seuil doit être compris entre 0 et 100 %.') };
  return { ok: true, value: Math.round(n * 100) / 10_000 };
}

export interface ParsedCurrency {
  ok: boolean;
  value: string | null;
  error?: string;
}

/** Devise : 3 lettres (les minuscules sont converties en majuscules). */
export function parseCurrency(raw: string, tr: TFunction = frT): ParsedCurrency {
  const s = (raw ?? '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(s)) return { ok: false, value: null, error: tr('Devise attendue : 3 lettres (par exemple XOF).') };
  return { ok: true, value: s };
}

export interface BudgetForm {
  /** null = budget global. */
  definitionId: number | null;
  capRaw: string;
  periodKind: number;
  thresholdRaw: string;
  currencyRaw: string;
}

export interface BudgetUpdateInput {
  definitionId: number | null;
  capAmount: number | null;
  periodKind: 0 | 1 | 2;
  alertThreshold: number;
  currency: string;
}

export interface BudgetUpdateResult {
  ok: boolean;
  input?: BudgetUpdateInput;
  errors: string[];
}

/** Corps de mise à jour d'un budget (tous les champs sont envoyés : un plafond vide retire le plafond). */
export function buildBudgetUpdate(form: BudgetForm, tr: TFunction = frT, locale: Locale = 'fr'): BudgetUpdateResult {
  const errors: string[] = [];
  const cap = parseCapInput(form.capRaw, tr, locale);
  if (!cap.ok && cap.error) errors.push(cap.error);
  const thr = parseThresholdInput(form.thresholdRaw, tr);
  if (!thr.ok && thr.error) errors.push(thr.error);
  const cur = parseCurrency(form.currencyRaw, tr);
  if (!cur.ok && cur.error) errors.push(cur.error);
  if (!isWfBudgetPeriodKind(form.periodKind)) errors.push(tr('Choisissez une période : mensuel, journalier ou cumulé.'));
  if (form.definitionId !== null && !(Number.isInteger(form.definitionId) && form.definitionId > 0)) {
    errors.push(tr('Workflow invalide.'));
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors: [],
    input: {
      definitionId: form.definitionId,
      capAmount: cap.value,
      periodKind: form.periodKind as 0 | 1 | 2,
      alertThreshold: thr.value as number,
      currency: cur.value as string,
    },
  };
}

// ---------------------------------------------------------------------------
// Arrêt d'urgence
// ---------------------------------------------------------------------------

export const EMERGENCY_STOP_CONFIRM_WORD = 'ARRÊT';
export const STOP_REASON_MAX = 500;

/** Portée de l'arrêt : null = global ; `name` facultatif pour nommer le workflow. */
export function emergencyStopScopeLabel(
  definitionId: number | null | undefined,
  name?: string | null,
  tr: TFunction = frT,
): string {
  if (definitionId === null || definitionId === undefined) return tr('Tous les workflows (arrêt global)');
  const n = typeof name === 'string' ? name.trim() : '';
  return n !== ''
    ? tr('Workflow n° {id} « {name} »', { id: definitionId, name: n })
    : tr('Workflow n° {id}', { id: definitionId });
}

const fold = (s: string): string =>
  (s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase();

/** Le mot retapé correspond (insensible à la casse et aux accents, espaces rognés). Un mot attendu vide ne valide jamais. */
export function canConfirmEmergencyStop(input: { typed: string; expected?: string }): boolean {
  const expected = fold(input.expected ?? EMERGENCY_STOP_CONFIRM_WORD);
  return expected !== '' && fold(input.typed) === expected;
}

export interface StopReasonResult {
  ok: boolean;
  /** Motif rogné (chaîne vide si absent). */
  value: string;
  error?: string;
  /** Avis non bloquant : un motif est recommandé pour l'activation. */
  warning?: string;
}

/** Motif de l'arrêt : 500 caractères au plus ; recommandé (non obligatoire) à l'activation. */
export function validateStopReason(raw: string, active = true, tr: TFunction = frT): StopReasonResult {
  const value = (raw ?? '').trim();
  if (value.length > STOP_REASON_MAX) {
    return { ok: false, value, error: tr('Le motif dépasse {max} caractères.', { max: STOP_REASON_MAX }) };
  }
  if (value === '' && active) {
    return { ok: true, value, warning: tr('Indiquer un motif est recommandé : il sera conservé dans le journal.') };
  }
  return { ok: true, value };
}

/** Conséquences de l'activation ou de la levée de l'arrêt d'urgence. */
export function emergencyStopWarning(scope: number | null | undefined, active: boolean, tr: TFunction = frT): string {
  const global = scope === null || scope === undefined;
  if (!active) {
    return global
      ? tr(
          'Lever l’arrêt d’urgence pour tous les workflows : les agents reprennent et pourront de nouveau appeler le modèle d’IA, dans la limite des plafonds.',
        )
      : tr(
          'Lever l’arrêt d’urgence pour le workflow n° {id} : les agents reprennent et pourront de nouveau appeler le modèle d’IA, dans la limite des plafonds.',
          { id: scope },
        );
  }
  return global
    ? tr(
        'Arrêt d’urgence pour tous les workflows : plus aucun appel au modèle d’IA ne sera effectué. Un agent en cours s’arrête au pas suivant, et les tâches reviennent à une personne. Lever l’arrêt permet la reprise.',
      )
    : tr(
        'Arrêt d’urgence pour le workflow n° {id} : plus aucun appel au modèle d’IA ne sera effectué. Un agent en cours s’arrête au pas suivant, et les tâches reviennent à une personne. Lever l’arrêt permet la reprise.',
        { id: scope },
      );
}

/** Phrase d'état de l'IA et des arrêts d'urgence. */
export function statusSummary(
  status: { aiEnabled: boolean; aiMode?: number; emergencyStopGlobal: boolean } | null | undefined,
  overview: { global: { emergencyStop?: boolean }; workflows: ReadonlyArray<{ emergencyStop?: boolean }> } | null | undefined,
  tr: TFunction = frT,
  tn: TnFunction = frTn,
): string {
  if (!status) return tr('État de l’IA indisponible.');
  const globalStop = status.emergencyStopGlobal === true || overview?.global?.emergencyStop === true;
  const stopped = overview ? overview.workflows.filter((w) => w.emergencyStop === true).length : 0;
  const parts: string[] = [status.aiEnabled ? tr('L’IA est active.') : tr('L’IA est désactivée.')];
  parts.push(
    globalStop ? tr('Arrêt d’urgence global actif : aucun agent ne fonctionne.') : tr('Aucun arrêt d’urgence global.'),
  );
  if (!overview) parts.push(tr('Workflows à l’arrêt : information indisponible.'));
  else if (stopped === 0) parts.push(tr('Aucun workflow à l’arrêt.'));
  else parts.push(tn(stopped, '{count} workflow est à l’arrêt.', '{count} workflows sont à l’arrêt.'));
  return parts.join(' ');
}
