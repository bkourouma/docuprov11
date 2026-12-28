/**
 * État que ni l'API ni les fixtures ne produisent (invitation vieillie) : la seule voie hermétique est d'écrire dans la base jetable de la pile,
 * par `docker exec` sur son conteneur. Hors de ce cas (PostgreSQL local ou base fournie),
 * `canExpireInvitation` est faux.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { EXTERNAL_DATABASE_URL, PG_CONTAINER, PG_DATABASE, PG_MODE } from '../../../support/env';

export const canExpireInvitation = PG_MODE === 'docker' && EXTERNAL_DATABASE_URL === undefined;

export async function expireInvitation(invitationId: number): Promise<void> {
  if (!Number.isInteger(invitationId) || invitationId <= 0) throw new Error('[e2e] identifiant d’invitation invalide');
  const sql = `UPDATE tenant_invitation SET created_at = now() - interval '8 days', expires_at = now() - interval '1 day' WHERE tenant_invitation_id = ${invitationId}`;
  await updateOneRow(sql, `invitation ${invitationId} non vieillie`);
}

async function updateOneRow(sql: string, failure: string): Promise<void> {
  const { stdout } = await promisify(execFile)('docker', [
    'exec', PG_CONTAINER, 'psql', '-U', 'postgres', '-d', PG_DATABASE, '-v', 'ON_ERROR_STOP=1', '-c', sql,
  ]);
  if (!stdout.includes('UPDATE 1')) throw new Error(`[e2e] ${failure} : ${stdout}`);
}
