/**
 * Aide « document indexé » : parcours réel d'acquisition par lot en mode normal (un PDF sans QR),
 * traitement par le worker, puis indexation validée. Seuls les documents validés sont trouvés par
 * la recherche. À utiliser dans un espace neuf (fixture `newTenant`).
 */
import { PDFDocument } from 'pdf-lib';
import { expect, type ApiClient } from '../../../fixtures';

export interface DocumentIndexeOptions {
  /** Libellé du document : repris du nom du fichier déposé (identifiant unique conseillé). */
  label: string;
  documentTypeId?: number;
  confidentialiteId?: number;
}

/** Crée un document avec le compte du client donné (qui en est le créateur) et rend son numéro. */
export async function creerDocumentIndexe(
  client: ApiClient,
  opts: DocumentIndexeOptions,
): Promise<number> {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText(opts.label);
  const buffer = Buffer.from(await pdf.save());

  const { batchId } = await client.post<{ batchId: number }>('batches', {
    ...(opts.documentTypeId !== undefined ? { documentTypeId: opts.documentTypeId } : {}),
    ...(opts.confidentialiteId !== undefined ? { confidentialiteId: opts.confidentialiteId } : {}),
  });
  await client.upload(`batches/${batchId}/files`, {
    field: 'files',
    file: { name: `${opts.label}.pdf`, mimeType: 'application/pdf', buffer },
  });
  // 0 : en cours, 1 : traité, 2 : échec.
  await expect
    .poll(async () => (await client.get<{ status: number }>(`batches/${batchId}`)).status, {
      message: `traitement du lot ${batchId} par le worker`,
      timeout: 60_000,
    })
    .toBe(1);
  const [doc] = await client.get<{ documentId: number }[]>(`batches/${batchId}/documents`);
  if (!doc) throw new Error(`[e2e] lot ${batchId} traité sans document`);
  await client.patch(`documents/${doc.documentId}/indexation`, { validate: true });
  return doc.documentId;
}

/**
 * Retire les droits nominatifs d'un document (dont celui que l'acquisition pose pour son créateur),
 * pour que seuls les réglages du test décident de la visibilité.
 */
export async function retirerDroitsDuDocument(admin: ApiClient, documentId: number): Promise<void> {
  const droits = await admin.get<{ documentPermissionId: number }[]>(
    `documents/${documentId}/permissions`,
  );
  for (const d of droits) {
    await admin.del(`documents/${documentId}/permissions/${d.documentPermissionId}`);
  }
}

/** Le document figure-t-il dans la recherche de ce compte, et que rend sa fiche ? */
export async function visibilite(
  client: ApiClient,
  documentId: number,
): Promise<{ recherche: boolean; fiche: number }> {
  const res = await client.post<{ rows: { documentId: number }[] }>('documents/search', {
    pageSize: 500,
  });
  return {
    recherche: res.rows.some((r) => r.documentId === documentId),
    fiche: (await client.raw.get(`documents/${documentId}`)).status(),
  };
}
