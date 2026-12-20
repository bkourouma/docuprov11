import { runAsTenant } from '@archivage/db';
import { MailAiExtractionService } from './mail-ai-extraction.service';

// Isolation des tenants : seuls les correspondants et rôles du tenant courant sont proposés au
// modèle, et tout identifiant renvoyé hors de ces listes est écarté.
const A = 1;
const B = 2;

const entities: Record<number, { externalEntityId: number; label: string }[]> = {
  [A]: [{ externalEntityId: 5, label: 'Entité A' }],
  [B]: [{ externalEntityId: 50, label: 'Entité B' }],
};
const roles: Record<number, { roleId: number; label: string }[]> = {
  [A]: [{ roleId: 7, label: 'Rôle A' }],
  [B]: [{ roleId: 70, label: 'Rôle B' }],
};

function setup() {
  const ai = { status: jest.fn().mockResolvedValue({ enabled: true }), run: jest.fn() };
  let tenant = 0;
  const mails = { listDestinataireRoles: jest.fn(() => Promise.resolve(roles[tenant])) };
  const refs = { listExternalEntities: jest.fn(() => Promise.resolve(entities[tenant])) };
  const extractor = {
    isOperational: jest.fn().mockReturnValue(true),
    extractText: jest.fn().mockResolvedValue('Objet : test'),
  };
  const service = new MailAiExtractionService(
    ai as never,
    mails as never,
    refs as never,
    extractor as never,
  );
  const run = (t: number, modelAnswer: Record<string, unknown>) => {
    tenant = t;
    ai.run.mockImplementation(async (opts: { parse: (r: string) => unknown }) => ({
      disabled: false,
      data: opts.parse(JSON.stringify(modelAnswer)),
    }));
    return runAsTenant(t, () =>
      service.extract({ originalname: 'a.pdf', buffer: Buffer.from('x'), size: 1 }),
    );
  };
  return { ai, run };
}

const answer = (externalEntityId: number, destinataireRoleId: number) => ({
  title: 'T',
  date: null,
  reference: null,
  externalEntityId,
  externalEntityLabel: 'L',
  destinataireRoleId,
  description: null,
});

describe('MailAiExtractionService — isolation des tenants', () => {
  it('n’envoie au modèle que les correspondants et rôles du tenant courant', async () => {
    const { ai, run } = setup();
    await run(A, answer(5, 7));
    const text = ai.run.mock.calls[0][0].request.text as string;
    expect(text).toContain('Entité A');
    expect(text).toContain('Rôle A');
    expect(text).not.toContain('Entité B');
    expect(text).not.toContain('Rôle B');
  });

  it('écarte un identifiant renvoyé qui n’appartient pas au tenant courant', async () => {
    const { run } = setup();
    const out = await run(A, answer(50, 70));
    expect(out.externalEntityId).toBeNull();
    expect(out.destinataireRoleId).toBeNull();
    const own = await run(B, answer(50, 70));
    expect(own.externalEntityId).toBe(50);
    expect(own.destinataireRoleId).toBe(70);
  });
});
