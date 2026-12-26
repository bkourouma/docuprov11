import { apiJson, apiUpload, API_BASE } from './api';

/**
 * Paramétrage de l'identité des e-mails de notification.
 *
 * Toutes les valeurs sont `string | null` : côté serveur, un champ vidé est normalisé en `null`
 * (« non renseigné ») et le gabarit l'omet. Le formulaire renvoie donc ses champs vides tels quels,
 * sans avoir à distinguer « effacé » de « jamais rempli ».
 */
export interface EmailTemplateSetting {
  orgName: string | null;
  logoFileName: string | null;
  logoOriginalName: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
  updatedAt: string | null;
}

/** Champs éditables au formulaire — le logo passe par ses propres endpoints (multipart). */
export type EmailTemplatePayload = Partial<
  Pick<EmailTemplateSetting, 'orgName' | 'contactEmail' | 'websiteUrl'>
>;

const BASE = '/parametres/email-template';

/** URL absolue http(s), miroir de l'API : la règle `type: 'url'` acceptait aussi `ftp://…`. */
export const WEBSITE_URL_PATTERN = /^https?:\/\/\S+$/i;

export const getEmailTemplate = (): Promise<EmailTemplateSetting> =>
  apiJson<EmailTemplateSetting>(BASE);

export const saveEmailTemplate = (body: EmailTemplatePayload): Promise<EmailTemplateSetting> =>
  apiJson<EmailTemplateSetting>(BASE, { method: 'PUT', body: JSON.stringify(body) });

export function uploadEmailLogo(file: File): Promise<EmailTemplateSetting> {
  const form = new FormData();
  form.append('file', file);
  return apiUpload<EmailTemplateSetting>(`${BASE}/logo`, form);
}

export const deleteEmailLogo = (): Promise<EmailTemplateSetting> =>
  apiJson<EmailTemplateSetting>(`${BASE}/logo`, { method: 'DELETE' });

/**
 * Dépôt ou retrait du logo : seul le logo de la réponse est repris. Les autres champs de l'écran
 * (saisie en cours, valeurs serveur déjà affichées) ne bougent pas : le logo est enregistré tout de
 * suite par l'API, indépendamment du formulaire.
 */
export function mergeLogoOnly(
  prev: EmailTemplateSetting | null,
  next: EmailTemplateSetting,
): EmailTemplateSetting {
  if (!prev) return next;
  return {
    ...prev,
    logoFileName: next.logoFileName,
    logoOriginalName: next.logoOriginalName,
    updatedAt: next.updatedAt,
  };
}

/**
 * État de l'écran de paramétrage : `loading` (squelette), `failed` (lecture non réussie : rien à
 * enregistrer, des valeurs vides écraseraient les réglages) ou `ready`. « Pas encore de réglages »
 * n'est pas une panne : l'API répond alors 200 avec des champs à `null`.
 */
export function emailSettingsState(input: {
  loading: boolean;
  loadFailed: boolean;
  hasSetting: boolean;
}): 'loading' | 'failed' | 'ready' {
  if (input.loadFailed) return 'failed';
  if (input.loading || !input.hasSetting) return 'loading';
  return 'ready';
}

/**
 * URL publique du logo de l'organisation (`logo/<identifiant court>`), pour l'aperçu de l'écran
 * de paramétrage : une balise `img` charge l'image sans session. Les e-mails, eux, embarquent le
 * logo. Le paramètre anti-cache force le rafraîchissement après un remplacement, la route étant mise
 * en cache une heure. `null` tant que l'identifiant court n'est pas connu.
 */
export const emailLogoPreviewUrl = (
  slug: string | null | undefined,
  cacheBuster: string | number,
): string | null =>
  slug
    ? `${API_BASE}${BASE}/logo/${encodeURIComponent(slug)}?v=${encodeURIComponent(String(cacheBuster))}`
    : null;
