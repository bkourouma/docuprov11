import type { Server } from 'node:http';

/** Durée de maintien d'une connexion inactive. */
export const KEEP_ALIVE_TIMEOUT_MS = 65_000;
/** Doit dépasser `KEEP_ALIVE_TIMEOUT_MS`. */
export const HEADERS_TIMEOUT_MS = 66_000;

export function applyHttpTimeouts(server: Pick<Server, 'keepAliveTimeout' | 'headersTimeout'>): void {
  server.keepAliveTimeout = KEEP_ALIVE_TIMEOUT_MS;
  server.headersTimeout = HEADERS_TIMEOUT_MS;
}
