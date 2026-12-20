import type { ConfigService } from '@nestjs/config';
import { requireTenantContext } from '@archivage/db';
import { tenantIncomingDir, TenantFileStore } from '@archivage/storage';

/**
 * Coffre de fichiers du tenant courant : ARCHIVES_PATH/<tenantId>/{fileId}{ext}.
 *
 * Doit être appelé DANS le contexte tenant de la requête (`TenantContextMissingError` sinon) : le
 * dossier n'est jamais déduit d'une donnée fournie par le client. Le premier tenant relit aussi
 * l'ancien rangement à plat tant que `relocateLegacyFiles` n'a pas déplacé son contenu.
 */
export function tenantFileStore(config: ConfigService): TenantFileStore {
  return new TenantFileStore(
    config.getOrThrow<string>('ARCHIVES_PATH'),
    requireTenantContext().tenantId,
  );
}

/** Dossier de dépôt d'un lot d'acquisition du tenant courant. */
export function tenantBatchIncomingDir(config: ConfigService, batchId: number): string {
  return tenantIncomingDir(
    config.getOrThrow<string>('ARCHIVES_PATH'),
    requireTenantContext().tenantId,
    batchId,
  );
}
