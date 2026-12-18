import { validateEnv } from './env';

describe('validateEnv — SCAN_AGENT_TENANT_ID', () => {
  const base = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
    REDIS_URL: 'redis://127.0.0.1:6379',
    ARCHIVES_PATH: 'archives',
    JWT_SECRET: 's'.repeat(32),
  };

  it('absente ou vide : tenant 1 (installation unique)', () => {
    expect(validateEnv(base).SCAN_AGENT_TENANT_ID).toBe(1);
    expect(validateEnv({ ...base, SCAN_AGENT_TENANT_ID: '' }).SCAN_AGENT_TENANT_ID).toBe(1);
  });

  it('accepte un entier positif', () => {
    expect(validateEnv({ ...base, SCAN_AGENT_TENANT_ID: '7' }).SCAN_AGENT_TENANT_ID).toBe(7);
  });

  it.each(['0', '-2', '1.5', 'abc'])('refuse la valeur %s', (value) => {
    expect(() => validateEnv({ ...base, SCAN_AGENT_TENANT_ID: value })).toThrow(
      /SCAN_AGENT_TENANT_ID/,
    );
  });
});
