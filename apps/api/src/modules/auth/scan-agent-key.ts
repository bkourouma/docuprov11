import { createHash, randomBytes } from 'node:crypto';

/** Empreinte SHA-256 (hexadécimale) d'une clé d'agent : seule l'empreinte est conservée en base. */
export function hashScanAgentKey(plain: string): string {
  return createHash('sha256').update(plain, 'utf8').digest('hex');
}

export interface GeneratedScanAgentKey {
  /** Clé en clair : montrée UNE fois à l'administrateur, jamais conservée. */
  plain: string;
  /** Préfixe lisible (non secret), conservé pour reconnaître la clé dans la liste. */
  keyPrefix: string;
  /** Empreinte à enregistrer dans `scan_agent_key.key_hash`. */
  keyHash: string;
}

/** Nouvelle clé : préfixe lisible + secret aléatoire (32 octets), sans aucune valeur en dur. */
export function generateScanAgentKey(): GeneratedScanAgentKey {
  const keyPrefix = `sak_${randomBytes(4).toString('hex')}`;
  const secret = randomBytes(32).toString('base64url');
  const plain = `${keyPrefix}.${secret}`;
  return { plain, keyPrefix, keyHash: hashScanAgentKey(plain) };
}
