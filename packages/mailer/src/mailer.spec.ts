const sendMail = jest.fn(async () => ({}));
jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({ sendMail, close: jest.fn() })),
}));

import { createMailer, sanitizeFromName } from './index';

const mail = { to: 'a@x.ci', title: 'Titre', body: 'Corps' };

async function sendWith(
  config: { from?: string; user?: string },
  extra: Record<string, unknown> = {},
) {
  sendMail.mockClear();
  const mailer = createMailer({ host: 'smtp.test', ...config });
  await mailer.send({ ...mail, ...extra });
  return (sendMail.mock.calls[0] as unknown as [Record<string, unknown>])[0];
}

describe('createMailer : expéditeur par tenant', () => {
  it('sans fromName ni replyTo, expéditeur inchangé et pas de Reply-To', async () => {
    const msg = await sendWith({ from: 'DocuPro <noreply@x.ci>' });
    expect(msg.from).toBe('DocuPro <noreply@x.ci>');
    expect(msg).not.toHaveProperty('replyTo');
  });

  it('applique le nom d’affichage sur l’adresse de configuration', async () => {
    const msg = await sendWith({ from: 'noreply@x.ci' }, { fromName: 'Mairie de Test' });
    expect(msg.from).toBe('"Mairie de Test" <noreply@x.ci>');
  });

  it('ne retient que l’adresse quand la configuration contient déjà un nom', async () => {
    const msg = await sendWith({ from: 'DocuPro <noreply@x.ci>' }, { fromName: 'Org A' });
    expect(msg.from).toBe('"Org A" <noreply@x.ci>');
  });

  it('retombe sur user puis no-reply comme adresse', async () => {
    expect((await sendWith({ user: 'u@x.ci' }, { fromName: 'Org' })).from).toBe('"Org" <u@x.ci>');
    expect((await sendWith({}, { fromName: 'Org' })).from).toBe('"Org" <no-reply>');
  });

  it('assainit le nom : retours à la ligne, guillemets, chevrons, longueur', async () => {
    const msg = await sendWith(
      { from: 'noreply@x.ci' },
      { fromName: 'Org\r\nBcc: z@x.ci "<evil>"' },
    );
    expect(msg.from).toBe('"Org Bcc: z@x.ci evil" <noreply@x.ci>');
    expect(sanitizeFromName('a'.repeat(300))).toHaveLength(100);
  });

  it('retire aussi l’antislash du nom', () => {
    expect(sanitizeFromName('Org\\ "A"\\')).toBe('Org A');
  });

  it('un nom vide ou blanc laisse l’expéditeur d’origine', async () => {
    const msg = await sendWith({ from: 'DocuPro <noreply@x.ci>' }, { fromName: '  <> ' });
    expect(msg.from).toBe('DocuPro <noreply@x.ci>');
  });

  it('pose replyTo seulement s’il ressemble à une adresse valide', async () => {
    expect((await sendWith({ from: 'n@x.ci' }, { replyTo: 'contact@org.ci' })).replyTo).toBe(
      'contact@org.ci',
    );
    for (const bad of ['pas une adresse', 'a@x.ci\r\nBcc: b@x.ci', 'a@x', '']) {
      expect(await sendWith({ from: 'n@x.ci' }, { replyTo: bad })).not.toHaveProperty('replyTo');
    }
  });
});
