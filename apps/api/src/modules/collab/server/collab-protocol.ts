import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';

/**
 * Validation stricte de ce qui arrive sur le WebSocket, AVANT de le confier à Hocuspocus.
 * Format Hocuspocus : `varString(nom de salle[\0session]) · varUint(type) · charge`.
 */

/** Types de message (miroir de `MessageType` de Hocuspocus, figé ici pour la validation). */
export const CollabMessageType = {
  Sync: 0,
  Awareness: 1,
  Auth: 2,
  QueryAwareness: 3,
  SyncReply: 4,
  Stateless: 5,
  BroadcastStateless: 6,
  Close: 7,
  SyncStatus: 8,
  Ping: 9,
  Pong: 10,
} as const;

/**
 * Seuls types qu'un client légitime (`@hocuspocus/provider` 4.x) envoie. `BroadcastStateless`
 * (opcode interne au serveur), `SyncReply`/`SyncStatus` (sens serveur -> client) et tout type
 * inconnu ferment la connexion.
 */
export const CLIENT_MESSAGE_TYPES: ReadonlySet<number> = new Set([
  CollabMessageType.Sync,
  CollabMessageType.Awareness,
  CollabMessageType.Auth,
  CollabMessageType.QueryAwareness,
  CollabMessageType.Stateless,
  CollabMessageType.Close,
]);

/** Plus grand `document_id` adressable (colonne INT4). */
export const COLLAB_MAX_DOCUMENT_ID = 2_147_483_647;

/** Nom de salle = id du document en décimal strict. */
const ROOM_NAME_RE = /^[1-9]\d{0,9}$/;
/** Identifiant de session du provider (`sessionAwareness`) : court, alphanumérique. */
const SESSION_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_RAW_KEY_LENGTH = 96;

/** `"42"` -> 42 ; tout le reste (zéro initial, signe, espace, hors INT4…) -> `null`. */
export function parseRoomName(name: unknown): number | null {
  if (typeof name !== 'string' || !ROOM_NAME_RE.test(name)) return null;
  const id = Number(name);
  return id <= COLLAB_MAX_DOCUMENT_ID ? id : null;
}

export interface CollabMessageHeader {
  /** Clé brute d'adressage (`nom` ou `nom\0session`). */
  rawKey: string;
  documentName: string;
  sessionId: string | null;
  type: number;
}

/** Lit l'en-tête d'un message client ; `null` s'il est malformé. Ne jette jamais. */
export function readMessageHeader(bytes: Uint8Array): CollabMessageHeader | null {
  try {
    const decoder = decoding.createDecoder(bytes);
    const rawKey = decoding.readVarString(decoder);
    if (rawKey.length === 0 || rawKey.length > MAX_RAW_KEY_LENGTH) return null;
    if (!decoding.hasContent(decoder)) return null;
    const type = decoding.readVarUint(decoder);
    const sep = rawKey.indexOf('\0');
    const documentName = sep === -1 ? rawKey : rawKey.slice(0, sep);
    const sessionId = sep === -1 ? null : rawKey.slice(sep + 1);
    if (sessionId !== null && !SESSION_ID_RE.test(sessionId)) return null;
    return { rawKey, documentName, sessionId, type };
  } catch {
    return null;
  }
}

/** Pong/Ping applicatifs du provider : un seul octet, sans nom de salle. */
export function isHeartbeat(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength === 1 &&
    (bytes[0] === CollabMessageType.Pong || bytes[0] === CollabMessageType.Ping)
  );
}

/** Paramètres d'URL qui trahissent un jeton : refusés à l'upgrade (le jeton passe par le protocole). */
const TOKEN_QUERY_KEYS = new Set(['token', 'access_token', 'accesstoken', 'jwt', 'auth', 'authorization', 'bearer']);

export function urlCarriesToken(search: URLSearchParams): boolean {
  for (const key of search.keys()) {
    if (TOKEN_QUERY_KEYS.has(key.toLowerCase())) return true;
  }
  return false;
}

// ------------------------------------------------------------------ salons cloisonnés par tenant

/**
 * Nom INTERNE d'une salle : `t<tenantId>:<documentId>`. Le client ne connaît que l'identifiant du
 * document ; le préfixe est posé par le serveur d'après le tenant du jeton, si bien que deux tenants
 * dont les documents portent le même identifiant n'ont jamais la même salle.
 */
const INTERNAL_ROOM_RE = /^t([1-9]\d{0,9}):([1-9]\d{0,9})$/;
/** Plus grand identifiant de tenant adressable (colonne INT4). */
const MAX_TENANT_ID = 2_147_483_647;

export interface CollabRoomRef {
  tenantId: number;
  documentId: number;
}

/** Préfixe interne d'un tenant (`t5:`). Le tenant 0 (aucun tenant exploitable) ne donne jamais de salle valide. */
export function roomPrefix(tenantId: number): string {
  return `t${tenantId}:`;
}

/** `(5, 42)` -> `"t5:42"` ; jette si l'un des deux identifiants est hors norme. */
export function formatRoomName(tenantId: number, documentId: number): string {
  if (!Number.isSafeInteger(tenantId) || tenantId < 1 || tenantId > MAX_TENANT_ID) {
    throw new Error('Identifiant de tenant invalide');
  }
  if (!Number.isSafeInteger(documentId) || documentId < 1 || documentId > COLLAB_MAX_DOCUMENT_ID) {
    throw new Error('Identifiant de document invalide');
  }
  return `t${tenantId}:${documentId}`;
}

/** `"t5:42"` -> `{ tenantId: 5, documentId: 42 }` ; tout le reste (dont un nom brut du client) -> `null`. */
export function parseInternalRoomName(name: unknown): CollabRoomRef | null {
  if (typeof name !== 'string') return null;
  const match = INTERNAL_ROOM_RE.exec(name);
  if (!match) return null;
  const tenantId = Number(match[1]);
  const documentId = Number(match[2]);
  if (tenantId > MAX_TENANT_ID || documentId > COLLAB_MAX_DOCUMENT_ID) return null;
  return { tenantId, documentId };
}

/**
 * Réécrit la clé de salle (premier `varString`) d'un message, le reste des octets étant conservé
 * tel quel. `null` si le message est malformé.
 */
export function rewriteRoomKey(bytes: Uint8Array, transform: (rawKey: string) => string): Uint8Array | null {
  try {
    const decoder = decoding.createDecoder(bytes);
    const rawKey = decoding.readVarString(decoder);
    const rest = bytes.subarray(decoder.pos);
    const encoder = encoding.createEncoder();
    encoding.writeVarString(encoder, transform(rawKey));
    encoding.writeUint8Array(encoder, rest);
    return encoding.toUint8Array(encoder);
  } catch {
    return null;
  }
}

/** Jeton porté par un message d'authentification (`clé · Auth · Token · jeton`), `null` sinon. Ne jette jamais. */
export function peekAuthToken(bytes: Uint8Array): string | null {
  try {
    const decoder = decoding.createDecoder(bytes);
    decoding.readVarString(decoder);
    if (decoding.readVarUint(decoder) !== CollabMessageType.Auth) return null;
    if (decoding.readVarUint(decoder) !== 0) return null;
    return decoding.readVarString(decoder);
  } catch {
    return null;
  }
}
