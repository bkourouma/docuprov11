/**
 * Serveur IA simulé, compatible avec les clients de l'application (API : modules/ai/providers ;
 * worker : processors/ai-providers) : `/chat/completions`, `/responses` et `/embeddings`.
 *
 * Il tourne dans le processus du test, sur 127.0.0.1 et un port libre. L'application n'est pas
 * modifiée : l'exploitant fixe le point d'accès IA d'un espace (`PUT /platform/tenants/:id/ai-settings`),
 * puis l'administrateur de l'espace choisit le mode (`PUT /ged/ai/settings`).
 *
 * Réponses déterministes, sans réglage :
 * - avec un schéma JSON (sortie structurée) : le plus petit objet conforme au schéma ;
 * - sinon : « Réponse simulée. » ;
 * - vecteurs : sac de mots haché, donc deux textes qui partagent des mots sont proches.
 */
import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApiClient, type ApiClient } from './api-client';
import { AI_KEY_REF } from './env';

/** Dimension attendue par l'application (`GED_EMBEDDING_DIMENSION`, @archivage/types). */
const EMBEDDING_DIMENSION = 1024;

export interface AiRequest {
  kind: 'completion' | 'embeddings';
  model: string;
  /** Consigne système. */
  system: string;
  /** Texte utilisateur (ou textes à vectoriser, un par ligne). */
  text: string;
  /** Nom du schéma JSON demandé, `null` sans sortie structurée. */
  schemaName: string | null;
  /** Nombre d'images ou de fichiers joints. */
  attachments: number;
  /** Une clé d'API accompagnait l'appel (mode cloud). */
  authorized: boolean;
}

export type AiAnswer = string | Record<string, unknown> | unknown[];
export type AiMatcher = RegExp | ((request: AiRequest) => boolean);

interface Rule {
  when?: AiMatcher;
  answer?: AiAnswer | ((request: AiRequest) => AiAnswer);
  status?: number;
}

type JsonSchema = Record<string, unknown>;

/** Plus petite valeur conforme à un schéma JSON (sous-ensemble utilisé par l'application). */
export function sampleFromSchema(schema: JsonSchema, root: JsonSchema = schema): unknown {
  if (typeof schema.$ref === 'string') {
    const target = schema.$ref
      .replace(/^#\//, '')
      .split('/')
      .reduce<unknown>((node, key) => (node as JsonSchema | undefined)?.[key], root);
    return sampleFromSchema((target ?? {}) as JsonSchema, root);
  }
  if ('const' in schema) return schema.const;
  if (Array.isArray(schema.enum)) return schema.enum.find((v) => v !== null) ?? null;
  const alternatives = (schema.anyOf ?? schema.oneOf) as JsonSchema[] | undefined;
  if (alternatives?.length)
    return sampleFromSchema(alternatives.find((s) => s.type !== 'null') ?? alternatives[0]!, root);
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== 'null') : schema.type;
  switch (type) {
    case 'object':
      return Object.fromEntries(
        Object.entries((schema.properties ?? {}) as Record<string, JsonSchema>).map(([k, v]) => [
          k,
          sampleFromSchema(v, root),
        ]),
      );
    case 'array':
      return Array.from({ length: Number(schema.minItems ?? 0) }, () =>
        sampleFromSchema((schema.items ?? {}) as JsonSchema, root),
      );
    case 'boolean':
      return false;
    case 'integer':
    case 'number':
      return schema.maximum ?? schema.minimum ?? 1;
    case 'string':
      if (schema.format === 'date') return '2026-01-15';
      if (schema.format === 'date-time') return '2026-01-15T10:00:00.000Z';
      return 'Valeur simulée'.slice(0, Number(schema.maxLength ?? 100));
    default:
      return null;
  }
}

/** Vecteur unitaire d'un texte : même texte, même vecteur ; mots communs, vecteurs proches. */
export function embedText(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSION).fill(0);
  const words = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .match(/[\p{L}\p{N}]{2,}/gu) ?? ['vide'];
  for (const word of words) {
    const slot =
      crypto.createHash('sha1').update(word).digest().readUInt32BE(0) % EMBEDDING_DIMENSION;
    vector[slot]! += 1;
  }
  const norm = Math.hypot(...vector);
  return vector.map((v) => v / norm);
}

interface Part {
  type?: string;
  text?: string;
}

function parseRequest(
  path: string,
  body: Record<string, unknown>,
  authorized: boolean,
): AiRequest & { schema: JsonSchema | null } {
  const model = String(body.model ?? '');
  if (path.endsWith('/embeddings')) {
    const input = Array.isArray(body.input) ? body.input.map(String) : [String(body.input ?? '')];
    return {
      kind: 'embeddings',
      model,
      system: '',
      text: input.join('\n'),
      schemaName: null,
      attachments: 0,
      authorized,
      schema: null,
    };
  }
  // Chat Completions (local, worker) ou Responses API (cloud).
  const messages = (body.messages ?? body.input ?? []) as Array<{
    role?: string;
    content?: string | Part[];
  }>;
  const parts = messages
    .filter((m) => m.role !== 'system')
    .flatMap((m): Part[] =>
      typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : (m.content ?? []),
    );
  const system = body.instructions ?? messages.find((m) => m.role === 'system')?.content ?? '';
  const chatFormat = (
    body.response_format as { json_schema?: { name?: string; schema?: JsonSchema } } | undefined
  )?.json_schema;
  const format =
    chatFormat ??
    (body.text as { format?: { name?: string; schema?: JsonSchema } } | undefined)?.format;
  return {
    kind: 'completion',
    model,
    system: typeof system === 'string' ? system : JSON.stringify(system),
    text: parts
      .map((p) => p.text ?? '')
      .filter(Boolean)
      .join('\n'),
    schemaName: format?.name ?? null,
    attachments: parts.filter((p) => p.text === undefined).length,
    authorized,
    schema: format?.schema ?? null,
  };
}

/** Espace dont on règle l'IA : `secondTenant`, `await newTenant()`, ou tout `{ tenantId, token }`. */
export interface AiTenant {
  tenantId: number;
  token: string;
}

export class FakeAi {
  /** Appels reçus, dans l'ordre. */
  readonly requests: AiRequest[] = [];
  private rules: Rule[] = [];
  private readonly enabled: AiTenant[] = [];

  private constructor(
    private readonly server: http.Server,
    /** Adresse à donner comme point d'accès (`http://127.0.0.1:<port>/v1`). */
    readonly endpoint: string,
    private readonly operator: ApiClient,
  ) {}

  static async start(operator: ApiClient): Promise<FakeAi> {
    const server = http.createServer();
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const ai = new FakeAi(
      server,
      `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`,
      operator,
    );
    server.on('request', (req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const reply = ai.handle(req, Buffer.concat(chunks).toString('utf8'));
        res.writeHead(reply.status, { 'Content-Type': 'application/json', Connection: 'close' });
        res.end(JSON.stringify(reply.body));
      });
    });
    return ai;
  }

  /**
   * Fixe la réponse des appels suivants (la dernière règle posée l'emporte). `when` restreint la règle
   * à un motif cherché dans la consigne et le texte, ou à une fonction.
   */
  respond(answer: AiAnswer | ((request: AiRequest) => AiAnswer), when?: AiMatcher): void {
    this.rules.unshift({ answer, when });
  }

  /** Fait échouer les appels suivants (statut HTTP), pour tester les états d'erreur. */
  fail(status = 500, when?: AiMatcher): void {
    this.rules.unshift({ status, when });
  }

  /** Oublie les règles et les appels reçus. */
  reset(): void {
    this.rules = [];
    this.requests.length = 0;
  }

  /**
   * Active l'IA simulée pour un espace. `local` (défaut) : serveur compatible OpenAI sans clé ;
   * `cloud` : clé factice et masquage obligatoire. Réglage de TOUT l'espace : préférez un espace
   * propre au test (`await newTenant()`). Désactivé en fin de test par la fixture.
   */
  async enable(tenant: AiTenant, mode: 'local' | 'cloud' = 'local'): Promise<void> {
    await this.operator.put(`platform/tenants/${tenant.tenantId}/ai-settings`, {
      provider: 'simulateur',
      model: 'e2e-modele-simule',
      embeddingModel: 'e2e-vecteurs-simules',
      endpoint: this.endpoint,
      apiKeyRef: mode === 'cloud' ? AI_KEY_REF : null,
      timeoutSeconds: 15,
    });
    this.enabled.push(tenant);
    await this.setMode(tenant, mode === 'cloud' ? 2 : 1);
  }

  /** Coupe l'IA d'un espace et efface son point d'accès. */
  async disable(tenant: AiTenant): Promise<void> {
    await this.setMode(tenant, 0);
    await this.operator.put(`platform/tenants/${tenant.tenantId}/ai-settings`, {
      provider: null,
      model: null,
      embeddingModel: null,
      endpoint: null,
      apiKeyRef: null,
    });
  }

  /** Désactive les espaces activés puis arrête le serveur. */
  async stop(): Promise<void> {
    try {
      for (const tenant of this.enabled.splice(0)) await this.disable(tenant);
    } finally {
      await new Promise<void>((resolve) => {
        this.server.close(() => resolve());
        this.server.closeAllConnections();
      });
    }
  }

  private async setMode(tenant: AiTenant, mode: 0 | 1 | 2): Promise<void> {
    const admin = await createApiClient({ token: tenant.token });
    try {
      await admin.put('ged/ai/settings', mode === 2 ? { mode, maskingEnabled: true } : { mode });
    } finally {
      await admin.dispose();
    }
  }

  private handle(req: http.IncomingMessage, raw: string): { status: number; body: unknown } {
    const path = (req.url ?? '').split('?')[0]!;
    if (req.method !== 'POST' || !/\/(chat\/completions|responses|embeddings)$/.test(path)) {
      return {
        status: 404,
        body: { error: { message: `route inconnue du serveur IA simulé : ${req.method} ${path}` } },
      };
    }
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { status: 400, body: { error: { message: 'JSON invalide' } } };
    }
    const { schema, ...request } = parseRequest(path, parsed, !!req.headers.authorization);
    this.requests.push(request);
    const rule = this.rules.find(({ when }) =>
      when === undefined
        ? true
        : typeof when === 'function'
          ? when(request)
          : when.test(`${request.system}\n${request.text}`),
    );
    if (rule?.status) return { status: rule.status, body: { error: { message: 'panne simulée' } } };
    if (request.kind === 'embeddings') {
      const input = Array.isArray(parsed.input)
        ? parsed.input.map(String)
        : [String(parsed.input ?? '')];
      return {
        status: 200,
        body: {
          object: 'list',
          model: request.model,
          data: input.map((text, index) => ({ index, embedding: embedText(text) })),
        },
      };
    }
    const answer = typeof rule?.answer === 'function' ? rule.answer(request) : rule?.answer;
    const value = answer ?? (schema ? (sampleFromSchema(schema) as AiAnswer) : 'Réponse simulée.');
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    if (path.endsWith('/responses')) {
      return {
        status: 200,
        body: {
          model: request.model,
          status: 'completed',
          output_text: text,
          usage: { input_tokens: 10, output_tokens: 5 },
        },
      };
    }
    return {
      status: 200,
      body: {
        model: request.model,
        choices: [
          { index: 0, finish_reason: 'stop', message: { role: 'assistant', content: text } },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      },
    };
  }
}
