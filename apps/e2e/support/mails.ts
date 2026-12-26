/**
 * Lecture des e-mails envoyés par la pile (API et worker), reçus par le Mailpit de la pile. Rien ne
 * part à l'extérieur. La boîte est commune à tous les tests : utilisez une adresse unique par test
 * (`${uniq('dest')}@docupro-e2e.test`) et cherchez toujours par destinataire.
 */
import { MAIL_URL } from './env';

export interface Mail {
  id: string;
  subject: string;
  from: { name: string; address: string };
  to: string[];
  replyTo: string[];
  /** Version texte. */
  text: string;
  html: string;
  /** Liens http(s) du message, sans doublon, dans l'ordre du texte puis du HTML. */
  links: string[];
}

export interface MailFilter {
  /** Adresse exacte d'un destinataire. */
  to: string;
  /** Sujet attendu (sous-chaîne ou motif). */
  subject?: string | RegExp;
}

interface RawAddress {
  Name: string;
  Address: string;
}
interface RawMessage {
  ID: string;
  Subject: string;
  From: RawAddress | null;
  To: RawAddress[] | null;
  ReplyTo: RawAddress[] | null;
  Text: string;
  HTML: string;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${MAIL_URL}/api/v1/${path}`, {
    ...init,
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok)
    throw new Error(
      `[e2e] Mailpit ${init.method ?? 'GET'} ${path} → ${res.status} ${text.slice(0, 300)}`,
    );
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined as T;
  }
}

const addresses = (list: RawAddress[] | null) => (list ?? []).map((a) => a.Address.toLowerCase());

function linksOf(text: string, html: string): string[] {
  const found = [
    ...(text.match(/https?:\/\/[^\s<>"')\]]+/g) ?? []),
    ...[...html.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]!.replace(/&amp;/g, '&')),
  ];
  return [...new Set(found)];
}

export class MailClient {
  /** Messages reçus par ce destinataire, du plus ancien au plus récent. */
  async list(filter: MailFilter): Promise<Mail[]> {
    const to = filter.to.toLowerCase();
    const query = new URLSearchParams({ query: `to:"${to}"`, limit: '200' });
    const found = await call<{ messages: Array<{ ID: string }> }>(`search?${query}`);
    const mails = await Promise.all(
      found.messages.map(async ({ ID }): Promise<Mail> => {
        const m = await call<RawMessage>(`message/${ID}`);
        return {
          id: m.ID,
          subject: m.Subject,
          from: { name: m.From?.Name ?? '', address: m.From?.Address ?? '' },
          to: addresses(m.To),
          replyTo: addresses(m.ReplyTo),
          text: m.Text,
          html: m.HTML,
          links: linksOf(m.Text, m.HTML),
        };
      }),
    );
    const { subject } = filter;
    return mails
      .reverse()
      .filter((m) => m.to.includes(to))
      .filter((m) =>
        subject === undefined
          ? true
          : typeof subject === 'string'
            ? m.subject.includes(subject)
            : subject.test(m.subject),
      );
  }

  /**
   * Attend un message et le renvoie (le plus récent s'il y en a plusieurs). `ignore` : messages déjà
   * vus (résultat d'un `list` fait avant l'action testée).
   */
  async wait(filter: MailFilter & { ignore?: Mail[]; timeoutMs?: number }): Promise<Mail> {
    const { ignore = [], timeoutMs = 15_000 } = filter;
    const seen = new Set(ignore.map((m) => m.id));
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const fresh = (await this.list(filter)).filter((m) => !seen.has(m.id));
      if (fresh.length > 0) return fresh[fresh.length - 1]!;
      if (Date.now() > deadline) {
        const others = (await this.list({ to: filter.to })).map((m) => m.subject);
        throw new Error(
          `[e2e] aucun nouvel e-mail pour ${filter.to}${filter.subject ? ` (sujet ${filter.subject})` : ''} en ${timeoutMs / 1000} s ; ` +
            `reçus par cette adresse : ${others.length ? others.join(' | ') : 'aucun'}`,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  /** Premier lien du message dont le chemin commence par `pathPrefix` (ex. `/reset-password`). */
  link(mail: Mail, pathPrefix: string): string {
    const link = mail.links.find((l) => new URL(l).pathname.startsWith(pathPrefix));
    if (!link)
      throw new Error(
        `[e2e] aucun lien ${pathPrefix} dans « ${mail.subject} » : ${mail.links.join(', ') || 'aucun lien'}`,
      );
    return link;
  }

  /** Paramètre `token` de ce lien. */
  token(mail: Mail, pathPrefix: string): string {
    const token = new URL(this.link(mail, pathPrefix)).searchParams.get('token');
    if (!token) throw new Error(`[e2e] lien ${pathPrefix} sans jeton dans « ${mail.subject} »`);
    return token;
  }

  /**
   * Fait refuser tous les envois par le serveur SMTP, puis les rétablit (`false`). État GLOBAL de la
   * pile : réservé aux specs `*.global.spec.ts`, à rétablir dans un `finally`.
   */
  async setOutage(active: boolean): Promise<void> {
    await call('chaos', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(active ? { Recipient: { ErrorCode: 451, Probability: 100 } } : {}),
    });
  }
}
