import { parseCreateOperatorArgs, runCreateOperator, OperatorUsageError, type CreateOperatorArgs, type OperatorStore } from './create-operator';

const PASSWORD = 'mot-de-passe-solide-1';
const ENV = { OP_PWD: PASSWORD } as NodeJS.ProcessEnv;

function store(existing: { accountId: number; isOperator: boolean } | null = null) {
  const created: Array<{ login: string; firstName: string; lastName: string; passwordHash: string }> = [];
  const impl: OperatorStore = {
    findByLogin: async () => existing,
    createOperator: async (input) => (created.push(input), 7),
    close: async () => undefined,
  };
  return { impl, created };
}

const base: CreateOperatorArgs = { mode: 'confirm', login: 'operateur', firstName: 'Exploitant', lastName: 'Plateforme', passwordEnv: 'OP_PWD', databaseUrl: 'postgresql://x/y', help: false };
const fakeHash = async (p: string): Promise<string> => `hash(${p.length})`;

describe('create-operator : arguments', () => {
  it('dry-run par défaut, base obligatoire, mot de passe jamais en argument', () => {
    expect(parseCreateOperatorArgs(['--login', 'op', '--password-env', 'OP_PWD', '--database-url', 'u'], {}).mode).toBe('dry-run');
    expect(() => parseCreateOperatorArgs(['--login', 'op', '--password-env', 'OP_PWD'], {})).toThrow(/Aucune base/);
    expect(() => parseCreateOperatorArgs(['--login', 'op', '--password', 'secret', '--database-url', 'u'], {})).toThrow(OperatorUsageError);
    expect(() => parseCreateOperatorArgs(['--login', 'op', '--password=secret', '--database-url', 'u'], {})).toThrow(/jamais en argument/);
    expect(() => parseCreateOperatorArgs(['--password-env', 'OP_PWD', '--database-url', 'u'], {})).toThrow(/--login/);
    expect(() => parseCreateOperatorArgs(['--login', 'op', '--password-env', 'a b', '--database-url', 'u'], {})).toThrow(OperatorUsageError);
  });
});

describe('create-operator : exécution', () => {
  it('crée le compte avec le mot de passe haché, sans l\'exposer', async () => {
    const { impl, created } = store();
    const out = await runCreateOperator(base, impl, ENV, fakeHash);
    expect(out).toMatchObject({ status: 'cree', exitCode: 0, accountId: 7 });
    expect(created).toEqual([{ login: 'operateur', firstName: 'Exploitant', lastName: 'Plateforme', passwordHash: `hash(${PASSWORD.length})` }]);
    expect(JSON.stringify(out)).not.toContain(PASSWORD);
  });

  it('aperçu par défaut : rien n\'est écrit', async () => {
    const { impl, created } = store();
    expect((await runCreateOperator({ ...base, mode: 'dry-run' }, impl, ENV, fakeHash)).status).toBe('apercu');
    expect(created).toHaveLength(0);
  });

  it('idempotent : compte exploitant existant = rien à faire (code 0)', async () => {
    const { impl, created } = store({ accountId: 3, isOperator: true });
    expect(await runCreateOperator(base, impl, ENV, fakeHash)).toMatchObject({ status: 'rien-a-faire', exitCode: 0, accountId: 3 });
    expect(created).toHaveLength(0);
  });

  it('refuse (code 2) un identifiant pris par un compte non exploitant', async () => {
    const { impl, created } = store({ accountId: 3, isOperator: false });
    expect(await runCreateOperator(base, impl, ENV, fakeHash)).toMatchObject({ status: 'refuse', exitCode: 2 });
    expect(created).toHaveLength(0);
  });

  it.each([
    ['variable absente', {}, base],
    ['mot de passe trop court', { OP_PWD: 'court' }, base],
    ['mot de passe trop long', { OP_PWD: 'x'.repeat(73) }, base],
    ['identifiant en forme d\'adresse', ENV, { ...base, login: 'a@b.test' }],
    ['identifiant avec espace', ENV, { ...base, login: 'deux mots' }],
  ])('refuse : %s, sans afficher le mot de passe', async (_n, env, args) => {
    const { impl, created } = store();
    const out = await runCreateOperator(args, impl, env as NodeJS.ProcessEnv, fakeHash);
    expect(out).toMatchObject({ status: 'refuse', exitCode: 2 });
    expect(out.message).not.toContain('x'.repeat(20));
    expect(created).toHaveLength(0);
  });
});
