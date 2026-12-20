import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  OPERATOR_AI_FIELDS,
  TENANT_ADMIN_AI_FIELDS,
  assertTenantAdminAiUpdate,
  isInternalNetworkAddress,
  resolveCommonKeyAllowed,
  validateTenantAdminMode,
} from './tenant-ai-policy';

describe('tenant-ai-policy', () => {
  it('sépare les champs exploitant et administrateur', () => {
    expect(OPERATOR_AI_FIELDS).toHaveLength(8);
    expect(TENANT_ADMIN_AI_FIELDS).toEqual(['mode', 'maskingEnabled']);
    for (const f of TENANT_ADMIN_AI_FIELDS) expect(OPERATOR_AI_FIELDS as readonly string[]).not.toContain(f);
  });

  describe('assertTenantAdminAiUpdate', () => {
    it('accepte mode et masquage, et un corps vide', () => {
      expect(() => assertTenantAdminAiUpdate({ mode: 1, maskingEnabled: true })).not.toThrow();
      expect(() => assertTenantAdminAiUpdate({})).not.toThrow();
    });

    it.each(OPERATOR_AI_FIELDS)('refuse le champ réservé %s (403)', (field) => {
      try {
        assertTenantAdminAiUpdate({ mode: 1, [field]: 'x' });
        throw new Error('aurait dû lever');
      } catch (e) {
        expect(e).toBeInstanceOf(ForbiddenException);
        const body = (e as ForbiddenException).getResponse() as { code: string; issues: { field: string }[] };
        expect(body.code).toBe('AI_FIELD_OPERATOR_ONLY');
        expect(body.issues).toEqual([{ field }]);
      }
    });

    it('liste tous les champs réservés fournis', () => {
      try {
        assertTenantAdminAiUpdate({ endpoint: 'x', provider: 'y' });
      } catch (e) {
        const body = (e as ForbiddenException).getResponse() as { issues: { field: string }[] };
        expect(body.issues.map((i) => i.field).sort()).toEqual(['endpoint', 'provider']);
      }
    });

    it('refuse un champ inconnu (400)', () => {
      expect(() => assertTenantAdminAiUpdate({ mode: 0, foo: 1 })).toThrow(BadRequestException);
    });
  });

  describe('validateTenantAdminMode', () => {
    const none = { provider: null, endpoint: null, maskingEnabled: true };
    it('mode 0 toujours permis', () => {
      expect(() => validateTenantAdminMode(0, none)).not.toThrow();
      expect(() => validateTenantAdminMode(0, null)).not.toThrow();
    });
    it('mode 1 exige un endpoint fixé', () => {
      expect(() => validateTenantAdminMode(1, none)).toThrow(BadRequestException);
      expect(() => validateTenantAdminMode(1, null)).toThrow(BadRequestException);
      expect(() => validateTenantAdminMode(1, { ...none, endpoint: 'http://llm.example.org' })).not.toThrow();
    });
    it('mode 2 exige un fournisseur fixé et le masquage', () => {
      expect(() => validateTenantAdminMode(2, none)).toThrow(BadRequestException);
      const row = { ...none, provider: 'openai' };
      expect(() => validateTenantAdminMode(2, row)).not.toThrow();
      expect(() => validateTenantAdminMode(2, row, false)).toThrow(BadRequestException);
      expect(() => validateTenantAdminMode(2, { ...row, maskingEnabled: false })).toThrow(BadRequestException);
    });
    it('refuse un mode inconnu', () => {
      expect(() => validateTenantAdminMode(3, none)).toThrow(BadRequestException);
    });
  });

  describe('isInternalNetworkAddress', () => {
    it.each([
      'http://localhost:11434',
      'http://127.0.0.1',
      'http://127.8.8.8:80/v1',
      'http://10.1.2.3',
      'http://172.16.0.1',
      'http://172.31.255.255',
      'http://192.168.1.10:8080',
      'http://169.254.169.254/latest',
      'http://[::1]:8080',
      'http://[fc00::1]',
      'http://[fd12:3456::1]',
      'http://[fe80::1]',
      'http://[::ffff:10.0.0.1]',
      'http://[::ffff:7f00:1]',
      'http://0.0.0.0',
      'http://2130706433', // forme décimale de 127.0.0.1
      'ollama',
      'http://ollama:11434',
      'http://llm.local',
      'http://svc.internal',
      'http://app.localhost',
      '10.0.0.5',
      '',
    ])('%s est interne', (value) => {
      expect(isInternalNetworkAddress(value)).toBe(true);
    });

    it.each([
      'https://api.openai.com',
      'https://llm.example.org:8443/v1',
      'http://8.8.8.8',
      'http://172.15.0.1',
      'http://172.32.0.1',
      'http://192.169.0.1',
      'http://[2001:4860:4860::8888]',
      'api.mistral.ai',
    ])('%s est externe', (value) => {
      expect(isInternalNetworkAddress(value)).toBe(false);
    });
  });

  describe('resolveCommonKeyAllowed', () => {
    const env = { GED_AI_API_KEY: 'valeur-commune', GED_AI_ACME: 'autre' };
    it('jamais sans fournisseur et endpoint fixés', () => {
      expect(resolveCommonKeyAllowed(null, env)).toBe(false);
      expect(resolveCommonKeyAllowed({ provider: null, endpoint: 'https://a.example.org' }, env)).toBe(false);
      expect(resolveCommonKeyAllowed({ provider: 'openai', endpoint: null }, env)).toBe(false);
    });
    it('permis quand l’exploitant a tout fixé et qu’une clé existe', () => {
      const row = { provider: 'openai', endpoint: 'https://api.openai.com', apiKeyRef: null };
      expect(resolveCommonKeyAllowed(row, env)).toBe(true);
      expect(resolveCommonKeyAllowed({ ...row, apiKeyRef: 'GED_AI_ACME' }, {})).toBe(false);
      expect(resolveCommonKeyAllowed({ ...row, apiKeyRef: 'GED_AI_ACME' }, { GED_AI_ACME: 'x' })).toBe(true);
    });
    it('refuse une référence hors liste blanche', () => {
      const row = { provider: 'openai', endpoint: 'https://api.openai.com', apiKeyRef: 'JWT_SECRET' };
      expect(resolveCommonKeyAllowed(row, { JWT_SECRET: 'x', GED_AI_API_KEY: 'y' })).toBe(false);
    });
    it('faux sans aucune clé dans l’environnement', () => {
      expect(resolveCommonKeyAllowed({ provider: 'openai', endpoint: 'https://api.openai.com' }, {})).toBe(false);
    });
  });
});
