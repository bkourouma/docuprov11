// Aides communes aux tests d'intégration du module des comptes (base jetable, JAMAIS DATABASE_URL).
import type { SendMailInput } from '@archivage/mailer';
import type { EmailService } from '../notifications/email.service';

/** E-mail factice : capture les messages et leur lien ; `send` ne rejette jamais. */
export class FakeEmailService {
  readonly sent: SendMailInput[] = [];
  async send(input: SendMailInput): Promise<boolean> {
    this.sent.push(input);
    return true;
  }
  asService(): EmailService {
    return this as unknown as EmailService;
  }
  /** Jeton du dernier message envoyé à `to`. */
  lastTokenFor(to: string): string | null {
    const mail = [...this.sent].reverse().find((m) => m.to === to);
    if (!mail?.link) return null;
    return new URL(mail.link, 'http://exemple.test').searchParams.get('token');
  }
  countFor(to: string): number {
    return this.sent.filter((m) => m.to === to).length;
  }
}
