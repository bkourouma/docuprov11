import { generateScanAgentKey, hashScanAgentKey } from './scan-agent-key';

describe('clés d’agent de numérisation', () => {
  it('hashScanAgentKey : SHA-256 hexadécimal, déterministe, sans rapport lisible avec la clé', () => {
    const h = hashScanAgentKey('valeur-quelconque');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(hashScanAgentKey('valeur-quelconque')).toBe(h);
    expect(hashScanAgentKey('valeur-quelconque ')).not.toBe(h);
    expect(h).not.toContain('valeur');
  });

  it('generateScanAgentKey : préfixe lisible, secret aléatoire, empreinte cohérente', () => {
    const a = generateScanAgentKey();
    const b = generateScanAgentKey();
    expect(a.plain).not.toBe(b.plain);
    expect(a.keyPrefix).toMatch(/^sak_[0-9a-f]{8}$/);
    expect(a.keyPrefix.length).toBeLessThanOrEqual(16); // colonne key_prefix VarChar(16)
    expect(a.plain.startsWith(`${a.keyPrefix}.`)).toBe(true);
    expect(a.plain.length).toBeGreaterThanOrEqual(32); // même plancher que la clé historique
    expect(a.keyHash).toBe(hashScanAgentKey(a.plain));
    expect(a.keyHash).not.toContain(a.plain);
  });
});
