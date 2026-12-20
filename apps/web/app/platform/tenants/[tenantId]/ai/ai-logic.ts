/**
 * Logique pure de l'écran « Réglages IA d'un tenant » (part exploitant) : formulaire, validations
 * alignées sur le serveur, corps de la requête.
 *
 * Garde : le corps émis ne contient QUE les champs de l'exploitant (fournisseur, modèles, point
 * d'accès, référence de clé, seuil, délai). Le mode et le masquage appartiennent au tenant : ils ne
 * sont ni lus dans le formulaire ni émis, quoi que le serveur renvoie.
 */
import { GED_AI_API_KEY_REF_REGEX } from '@archivage/types';
import type { OperatorAiSettings, OperatorAiUpdateBody } from '../../../../lib/platform-ops-api';

/** Champs que l'exploitant peut écrire (liste fermée, identique à celle du serveur). */
export const OPERATOR_AI_FIELDS = [
  'provider',
  'model',
  'embeddingModel',
  'endpoint',
  'apiKeyRef',
  'autoApplyThreshold',
  'timeoutSeconds',
] as const;

export const AI_PROVIDER_MAX = 50;
export const AI_MODEL_MAX = 200;
export const AI_ENDPOINT_MAX = 500;
export const AI_TIMEOUT_MIN = 1;
export const AI_TIMEOUT_MAX = 600;
export const AI_DEFAULT_TIMEOUT = 30;

export interface AiForm {
  provider: string;
  model: string;
  embeddingModel: string;
  endpoint: string;
  apiKeyRef: string;
  /** Texte saisi (virgule ou point décimal) ; vide = pas de seuil. */
  autoApplyThreshold: string;
  timeoutSeconds: string;
}

export type AiField = keyof AiForm;

export interface AiFormState {
  form: AiForm;
  /**
   * Une référence est enregistrée mais le serveur ne l'a pas rendue sous une forme lisible (valeur
   * masquée) : le champ reste vide, rien n'est ré-affiché, et il n'est envoyé que s'il est rempli.
   */
  apiKeyRefHidden: boolean;
}

/** Une valeur de référence plausible (nom de variable de la liste blanche), jamais une clé. */
export const isApiKeyRef = (value: string): boolean => GED_AI_API_KEY_REF_REGEX.test(value);

const text = (v: string | null | undefined): string => (typeof v === 'string' ? v : '');

/** Formulaire initial à partir de la vue du serveur. Seuls les champs de l'exploitant sont lus. */
export function aiFormOf(view: OperatorAiSettings): AiFormState {
  const ref = typeof view.apiKeyRef === 'string' ? view.apiKeyRef : '';
  const readable = ref !== '' && isApiKeyRef(ref);
  return {
    form: {
      provider: text(view.provider),
      model: text(view.model),
      embeddingModel: text(view.embeddingModel),
      endpoint: text(view.endpoint),
      apiKeyRef: readable ? ref : '',
      autoApplyThreshold:
        typeof view.autoApplyThreshold === 'number' && Number.isFinite(view.autoApplyThreshold)
          ? String(view.autoApplyThreshold)
          : '',
      timeoutSeconds:
        typeof view.timeoutSeconds === 'number' && Number.isFinite(view.timeoutSeconds)
          ? String(view.timeoutSeconds)
          : String(AI_DEFAULT_TIMEOUT),
    },
    apiKeyRefHidden: ref !== '' && !readable,
  };
}

/** Seuil saisi : nombre entre 0 et 1, `null` si vide, `undefined` si invalide. */
export function parseThreshold(raw: string): number | null | undefined {
  const value = raw.trim().replace(',', '.');
  if (value === '') return null;
  if (!/^\d+(?:\.\d+)?$/.test(value)) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 1 ? n : undefined;
}

/** Délai saisi : entier de 1 à 600, `undefined` sinon. */
export function parseTimeout(raw: string): number | undefined {
  const value = raw.trim();
  if (!/^\d{1,4}$/.test(value)) return undefined;
  const n = Number(value);
  return n >= AI_TIMEOUT_MIN && n <= AI_TIMEOUT_MAX ? n : undefined;
}

/** URL http(s) sans identifiants ; `''` accepté (non renseigné). */
export function isValidEndpoint(raw: string): boolean {
  const value = raw.trim();
  if (value === '') return true;
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Erreurs de saisie par champ (clés françaises) ; objet vide = formulaire valide. */
export function validateAiForm(form: AiForm): Partial<Record<AiField, string>> {
  const errors: Partial<Record<AiField, string>> = {};
  if (form.provider.trim().length > AI_PROVIDER_MAX) errors.provider = 'Le fournisseur ne peut pas dépasser 50 caractères.';
  if (form.model.trim().length > AI_MODEL_MAX) errors.model = 'Le nom du modèle ne peut pas dépasser 200 caractères.';
  if (form.embeddingModel.trim().length > AI_MODEL_MAX) {
    errors.embeddingModel = 'Le nom du modèle ne peut pas dépasser 200 caractères.';
  }
  const endpoint = form.endpoint.trim();
  if (endpoint.length > AI_ENDPOINT_MAX) errors.endpoint = 'Le point d’accès ne peut pas dépasser 500 caractères.';
  else if (!isValidEndpoint(endpoint)) {
    errors.endpoint = 'Le point d’accès doit être une URL http ou https valide, sans identifiant ni mot de passe.';
  }
  const ref = form.apiKeyRef.trim();
  if (ref !== '' && !isApiKeyRef(ref)) {
    errors.apiKeyRef = 'Référence invalide : OPENAI_API_KEY, ou un nom commençant par GED_AI_ (majuscules, chiffres et _).';
  }
  if (parseThreshold(form.autoApplyThreshold) === undefined) {
    errors.autoApplyThreshold = 'Le seuil doit être un nombre entre 0 et 1.';
  }
  if (parseTimeout(form.timeoutSeconds) === undefined) {
    errors.timeoutSeconds = 'Le délai doit être un entier entre 1 et 600 secondes.';
  }
  return errors;
}

const nullable = (value: string): string | null => {
  const v = value.trim();
  return v === '' ? null : v;
};

/**
 * Corps de `PUT platform/tenants/:id/ai-settings`. Liste fermée de champs : jamais `mode` ni
 * `maskingEnabled`. La référence de clé masquée par le serveur n'est envoyée que si l'exploitant en
 * saisit une nouvelle. `null` si le formulaire est invalide.
 */
export function buildAiBody(form: AiForm, apiKeyRefHidden: boolean): OperatorAiUpdateBody | null {
  if (Object.keys(validateAiForm(form)).length > 0) return null;
  const threshold = parseThreshold(form.autoApplyThreshold);
  const timeout = parseTimeout(form.timeoutSeconds);
  if (threshold === undefined || timeout === undefined) return null;
  const body: OperatorAiUpdateBody = {
    provider: nullable(form.provider),
    model: nullable(form.model),
    embeddingModel: nullable(form.embeddingModel),
    endpoint: nullable(form.endpoint),
    autoApplyThreshold: threshold,
    timeoutSeconds: timeout,
  };
  const ref = nullable(form.apiKeyRef);
  if (!apiKeyRefHidden || ref !== null) body.apiKeyRef = ref;
  return body;
}
