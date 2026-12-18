// Création du PREMIER compte exploitant de la plateforme (FR-051), sans lancer le seed complet.
// Crée UNIQUEMENT un compte (qualité exploitant, changement de mot de passe imposé, aucune
// appartenance, aucune adresse, aucun e-mail ni notification) et une ligne du journal de la plateforme.
// Le mot de passe est lu dans une variable d'environnement (jamais en argument, jamais affiché ni journalisé).
// Usage : pnpm --filter @archivage/api create-operator [--confirm] --login <id> --password-env <VARIABLE>
//         [--first-name <prénom>] [--last-name <nom>] [--database-url <url>]
import bcrypt from 'bcrypt';

import { createPrismaClient, runAsPlatform } from '@archivage/db';

import { EXIT } from './report';
import { OPERATOR_PASSWORD_MAX, OPERATOR_PASSWORD_MIN, createOperatorSchema } from '../../modules/platform/operators.dto';

const BCRYPT_ROUNDS = 12;

export interface CreateOperatorArgs {
  mode: 'dry-run' | 'confirm';
  login: string;
  firstName: string;
  lastName: string;
  passwordEnv: string;
  databaseUrl: string;
  help: boolean;
}

export const CREATE_OPERATOR_USAGE = `Création du premier compte exploitant (aucune appartenance, aucun e-mail).

Usage : create-operator [--dry-run | --confirm] --login <identifiant> --password-env <VARIABLE>
                        [--first-name <prénom>] [--last-name <nom>] [--database-url <url> | DATABASE_URL]

  --password-env  Nom de la variable d'environnement qui contient le mot de passe (${OPERATOR_PASSWORD_MIN} à ${OPERATOR_PASSWORD_MAX} caractères).
                  Le mot de passe n'est jamais passé en argument ni affiché.
  --dry-run       (défaut) vérifie sans rien écrire. --confirm écrit.
Codes de sortie : 0 créé ou déjà exploitant ; 1 erreur ; 2 refus (arguments, identifiant pris par un compte non exploitant).
`;

export class OperatorUsageError extends Error {}

export function parseCreateOperatorArgs(argv: string[], env: NodeJS.ProcessEnv = process.env): CreateOperatorArgs {
  const out: CreateOperatorArgs = { mode: 'dry-run', login: '', firstName: 'Exploitant', lastName: 'Plateforme', passwordEnv: '', databaseUrl: '', help: false };
  let url: string | undefined;
  const value = (i: number, flag: string): string => {
    const v = argv[i + 1];
    if (v === undefined || v.startsWith('--')) throw new OperatorUsageError(`Valeur manquante pour ${flag}.`);
    return v;
  };
  let dry = false;
  let confirm = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (arg === '--') continue;
    else if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--dry-run') dry = true;
    else if (arg === '--confirm') confirm = true;
    else if (arg === '--login') {
      out.login = value(i, arg);
      i += 1;
    }
    else if (arg === '--first-name') {
      out.firstName = value(i, arg);
      i += 1;
    }
    else if (arg === '--last-name') {
      out.lastName = value(i, arg);
      i += 1;
    }
    else if (arg === '--password-env') {
      out.passwordEnv = value(i, arg);
      i += 1;
    }
    else if (arg === '--database-url') {
      url = value(i, arg);
      i += 1;
    }
    else if (arg === '--password' || arg.startsWith('--password=')) throw new OperatorUsageError('Le mot de passe ne se passe jamais en argument : utiliser --password-env.');
    else throw new OperatorUsageError(`Option inconnue : ${arg}`);
  }
  if (out.help) return out;
  if (dry && confirm) throw new OperatorUsageError('--dry-run et --confirm sont exclusifs.');
  out.mode = confirm ? 'confirm' : 'dry-run';
  out.databaseUrl = (url ?? env.DATABASE_URL ?? '').trim();
  if (out.databaseUrl === '') throw new OperatorUsageError('Aucune base désignée : --database-url ou DATABASE_URL (aucun défaut).');
  if (out.login === '') throw new OperatorUsageError('--login est obligatoire.');
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(out.passwordEnv)) throw new OperatorUsageError('--password-env doit nommer une variable d\'environnement.');
  return out;
}

export interface ExistingAccount {
  accountId: number;
  isOperator: boolean;
}

/** Accès aux données (remplaçable en test). */
export interface OperatorStore {
  /** Compte portant cet identifiant, sans égard à la casse. */
  findByLogin(login: string): Promise<ExistingAccount | null>;
  /** Crée le compte et la ligne du journal de la plateforme (action operator.create, acteur nul) en une transaction. */
  createOperator(input: { login: string; firstName: string; lastName: string; passwordHash: string }): Promise<number>;
  close(): Promise<void>;
}

export type OperatorOutcome =
  | { status: 'cree'; exitCode: 0; accountId: number; message: string }
  | { status: 'apercu'; exitCode: 0; message: string }
  | { status: 'rien-a-faire'; exitCode: 0; accountId: number; message: string }
  | { status: 'refuse'; exitCode: 2; message: string };

/** Exécute la création (ou son aperçu). `env` fournit le mot de passe ; il n'apparaît dans aucun résultat. */
export async function runCreateOperator(
  args: CreateOperatorArgs,
  store: OperatorStore,
  env: NodeJS.ProcessEnv = process.env,
  hash: (password: string) => Promise<string> = (p) => bcrypt.hash(p, BCRYPT_ROUNDS),
): Promise<OperatorOutcome> {
  const password = env[args.passwordEnv];
  if (password === undefined) return { status: 'refuse', exitCode: EXIT.REFUSED, message: `La variable d'environnement ${args.passwordEnv} n'est pas définie.` };
  const parsed = createOperatorSchema.safeParse({ login: args.login, firstName: args.firstName, lastName: args.lastName, password });
  if (!parsed.success) {
    // Seuls les champs en cause sont nommés : jamais la valeur du mot de passe.
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0] ?? '')))].join(', ');
    return { status: 'refuse', exitCode: EXIT.REFUSED, message: `Valeur invalide pour : ${fields} (identifiant 3 à 100 caractères sans espace ni forme d'adresse e-mail ; mot de passe ${OPERATOR_PASSWORD_MIN} à ${OPERATOR_PASSWORD_MAX} caractères).` };
  }
  const dto = parsed.data;
  const existing = await store.findByLogin(dto.login);
  if (existing) {
    if (existing.isOperator) return { status: 'rien-a-faire', exitCode: 0, accountId: existing.accountId, message: 'Le compte exploitant existe déjà : rien à faire.' };
    return { status: 'refuse', exitCode: EXIT.REFUSED, message: 'Cet identifiant est déjà pris par un compte qui n\'est pas exploitant : en choisir un autre.' };
  }
  if (args.mode === 'dry-run') return { status: 'apercu', exitCode: 0, message: 'Aperçu : le compte exploitant serait créé (relancer avec --confirm).' };
  const accountId = await store.createOperator({ login: dto.login, firstName: dto.firstName, lastName: dto.lastName, passwordHash: await hash(dto.password) });
  return { status: 'cree', exitCode: 0, accountId, message: 'Compte exploitant créé ; changement de mot de passe imposé à la première connexion.' };
}

/** Implémentation réelle : client Prisma étendu, contexte plateforme (écriture du compte et du journal). */
export function createPrismaOperatorStore(databaseUrl: string): OperatorStore {
  const prisma = createPrismaClient({ datasources: { db: { url: databaseUrl } } });
  const reason = 'création du premier compte exploitant (FR-051)';
  const platform = <T>(fn: () => Promise<T>): Promise<T> => runAsPlatform(fn, { unscoped: true, reason });
  return {
    findByLogin: (login) =>
      platform(() => prisma.account.findFirst({ where: { login: { equals: login, mode: 'insensitive' } }, select: { accountId: true, isOperator: true } })),
    createOperator: (input) =>
      platform(() =>
        prisma.$transaction(async (tx) => {
          const row = await tx.account.create({
            data: { login: input.login, firstName: input.firstName, lastName: input.lastName, passwordHash: input.passwordHash, mustChangePwd: true, isOperator: true },
            select: { accountId: true },
          });
          await tx.platformAudit.create({
            data: { actorAccountId: null, action: 'operator.create', objectType: 'account', objectId: String(row.accountId), reason, details: { login: input.login, origine: 'create-operator' } },
          });
          return row.accountId;
        }),
      ),
    close: () => prisma.$disconnect(),
  };
}

export async function mainCreateOperator(argv: string[]): Promise<number> {
  let args: CreateOperatorArgs;
  try {
    args = parseCreateOperatorArgs(argv);
  } catch (error) {
    if (error instanceof OperatorUsageError) {
      process.stderr.write(`${error.message}\n\n${CREATE_OPERATOR_USAGE}`);
      return EXIT.REFUSED;
    }
    throw error;
  }
  if (args.help) {
    process.stdout.write(CREATE_OPERATOR_USAGE);
    return 0;
  }
  const store = createPrismaOperatorStore(args.databaseUrl);
  try {
    const outcome = await runCreateOperator(args, store);
    process.stdout.write(`${outcome.message}\n`);
    return outcome.exitCode;
  } finally {
    await store.close();
  }
}

if (require.main === module) {
  mainCreateOperator(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (error: unknown) => {
      process.stderr.write(`Erreur : ${error instanceof Error ? error.message : String(error)}\n`);
      process.exit(EXIT.FAILURE);
    },
  );
}
