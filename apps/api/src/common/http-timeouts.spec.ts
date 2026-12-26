import { createServer } from 'node:http';
import { applyHttpTimeouts } from './http-timeouts';

describe('applyHttpTimeouts', () => {
  it('pose 65 s de maintien et 66 s pour les en-têtes', () => {
    const server = createServer();
    applyHttpTimeouts(server);
    expect(server.keepAliveTimeout).toBe(65_000);
    expect(server.headersTimeout).toBe(66_000);
  });
});
