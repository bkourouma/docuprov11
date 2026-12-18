// Contrôle des scellés (FR-046, FR-049) : la charge signée de chaque scellé contient l'empreinte
// SHA-256 de ses fichiers ; elle doit rester identique avant et après le déplacement, et la signature
// doit rester valide (clé de l'installation sous ARCHIVES/.keys, si elle est présente).
import { existsSync, readFileSync } from 'node:fs';

import { keyFingerprint, loadSealingKey, parseSealPayload, resolveKeyPath, verifyPayload } from '@archivage/sealing';

import type { SealRow } from './catalog-sql';

export interface SealCheckResult {
  total: number;
  signatureChecked: boolean;
  signatureValid: number;
  contentValidBefore: number;
  contentValidAfter: number;
  notVerifiable: number;
  /** Scellés dont le contenu était conforme avant et ne l'est plus après (régression). */
  regressions: number[];
}

/** Identifiants des fichiers cités par les scellés (charges lisibles). */
export function sealedFileIds(seals: readonly SealRow[]): Set<number> {
  const ids = new Set<number>();
  for (const seal of seals) {
    const parsed = parseSealPayload(seal.payload);
    if (parsed) for (const file of parsed.files) ids.add(file.fileId);
  }
  return ids;
}

/**
 * `hashes` : empreintes SHA-256 des fichiers avant/après (absent = fichier introuvable ou non
 * mesuré : contenu non conforme). Fonction pure, testable sans disque.
 */
export function checkSeals(
  seals: readonly SealRow[],
  hashes: { before: ReadonlyMap<number, string>; after: ReadonlyMap<number, string> },
  privateKeyPem?: string,
): SealCheckResult {
  let publicKey: ReturnType<typeof loadSealingKey>['publicKey'] | undefined;
  if (privateKeyPem !== undefined) {
    try {
      publicKey = loadSealingKey(privateKeyPem).publicKey;
    } catch {
      publicKey = undefined;
    }
  }
  const result: SealCheckResult = {
    total: seals.length,
    signatureChecked: publicKey !== undefined,
    signatureValid: 0,
    contentValidBefore: 0,
    contentValidAfter: 0,
    notVerifiable: 0,
    regressions: [],
  };
  const fingerprint = publicKey ? keyFingerprint(publicKey) : undefined;
  for (const seal of seals) {
    const parsed = parseSealPayload(seal.payload);
    if (!parsed) {
      result.notVerifiable += 1;
      continue;
    }
    const matches = (map: ReadonlyMap<number, string>): boolean =>
      parsed.files.every((file) => map.get(file.fileId) === file.hash);
    const okBefore = matches(hashes.before);
    const okAfter = matches(hashes.after);
    if (okBefore) result.contentValidBefore += 1;
    if (okAfter) result.contentValidAfter += 1;
    if (okBefore && !okAfter) result.regressions.push(seal.documentId);
    if (publicKey && fingerprint === seal.keyFingerprint) {
      if (verifyPayload(seal.payload, seal.signature, publicKey)) result.signatureValid += 1;
    } else {
      result.notVerifiable += 1;
    }
  }
  return result;
}

/** Clé de scellement de l'installation (SEALING_KEY_PATH, sinon ARCHIVES/.keys), ou `undefined` si absente. Jamais créée ici. */
export function readInstallationKeyPem(archivesRoot: string): string | undefined {
  const file = resolveKeyPath({ SEALING_KEY_PATH: process.env.SEALING_KEY_PATH, ARCHIVES_PATH: archivesRoot });
  if (!existsSync(file)) return undefined;
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}
