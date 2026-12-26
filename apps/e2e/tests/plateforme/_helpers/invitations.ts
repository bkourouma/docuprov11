/** Liens à jeton reçus par e-mail : attente, ouverture à l'écran, acceptation par l'API. */
import type { Page } from '@playwright/test';
import { createApiClient, retryWhenThrottled, type Mail, type MailClient } from '../../../support';
import { MEMBER_PASSWORD } from './tenants';

export interface MailedLink {
  mail: Mail;
  url: string;
  token: string;
}

type LinkPath = '/accept-invitation' | '/reset-password' | '/confirm-email';

/** Attend le message portant un lien vers `path` ; `ignore` : messages déjà vus. */
export async function mailedLink(mails: MailClient, to: string, path: LinkPath, ignore: Mail[] = []): Promise<MailedLink> {
  const mail = await mails.wait({ to, ignore });
  return { mail, url: mails.link(mail, path), token: mails.token(mail, path) };
}

/**
 * Ouvre un lien à jeton. Les routes publiques sont limitées à 30 appels par minute et par adresse :
 * sur un 429, attend la fin de la fenêtre et rouvre une fois.
 */
export async function openTokenLink(page: Page, url: string): Promise<void> {
  const first = page.waitForResponse((r) =>
    /\/api\/auth\/(invitations\/inspect|password-reset\/inspect|email-proof\/confirm)$/.test(new URL(r.url()).pathname),
  );
  await page.goto(url);
  const response = await first;
  if (response.status() !== 429) return;
  await page.waitForTimeout((Number(response.headers()['retry-after'] ?? 60) + 1) * 1000);
  await page.goto(url);
}

/** Crée le compte de la personne invitée et rejoint l'organisation ; renvoie le jeton de session. */
export async function acceptInvitation(token: string, password: string = MEMBER_PASSWORD): Promise<string> {
  const anonymous = await createApiClient();
  try {
    const session = await retryWhenThrottled(() =>
      anonymous.post<{ accessToken?: string }>('auth/invitations/accept', {
        token,
        firstName: 'Awa',
        lastName: 'Test',
        password,
      }),
    );
    if (!session.accessToken) throw new Error('[e2e] acceptation sans jeton de session');
    return session.accessToken;
  } finally {
    await anonymous.dispose();
  }
}
