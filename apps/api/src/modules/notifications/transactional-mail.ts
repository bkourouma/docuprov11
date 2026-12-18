/**
 * Envoi d'e-mails transactionnels (invitation, lien de réinitialisation…) INDÉPENDANT de toute
 * session : l'appelant peut être une route publique, un traitement de fond ou une action de
 * l'exploitant. Le tenant dont on emprunte l'identité (en-tête, logo, nom) est désigné par
 * `tenantId` ; il n'est jamais déduit du contexte de la requête.
 */
export interface TransactionalMailInput {
  to: string;
  subject: string;
  /** Titre du bandeau de l'e-mail. */
  title: string;
  /** Phrase d'accroche (texte brut, échappé par le gabarit). */
  body: string;
  /** Langue des textes fixes du gabarit (`fr` par défaut). */
  locale?: string;
  /**
   * Cible du bouton d'action : chemin relatif (préfixé par `APP_BASE_URL`) ou URL absolue
   * (`http(s)://`, utilisée telle quelle). Peut contenir un jeton : jamais journalisée.
   */
  link?: string | null;
  actionLabel?: string;
  footerNote?: string;
  /**
   * Tenant dont on utilise l'en-tête, le logo et le nom. Absent ou nul : identité par défaut du
   * produit (variables `MAIL_*`).
   */
  tenantId?: number | null;
}

export interface TransactionalMailSender {
  /**
   * Envoie l'e-mail. Ne rejette JAMAIS : `false` si le canal SMTP est désactivé ou si l'envoi
   * échoue, `true` si le message a été remis au serveur SMTP.
   */
  sendTransactional(input: TransactionalMailInput): Promise<boolean>;
}

/** Jeton d'injection Nest du service d'envoi transactionnel. */
export const TRANSACTIONAL_MAIL_SENDER = Symbol('TRANSACTIONAL_MAIL_SENDER');
