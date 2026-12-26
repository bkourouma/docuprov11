/**
 * `GET /batches/:id/documents` ne renvoie que les documents que l'appelant peut ouvrir, alors que
 * `GET /batches/:id` compte tous ceux du lot : l'écart se dit, sans rien détailler.
 */
export function hiddenDocumentCount(
  status: { status: number; documentCount: number } | null,
  visible: number,
): number {
  if (status?.status !== 1) return 0;
  return Math.max(0, status.documentCount - visible);
}

/** Le lot n'est annoncé terminé que si TOUS ses documents sont visibles et validés. */
export function batchFinalized(s: {
  ready: boolean;
  visible: number;
  validated: number;
  hidden: number;
}): boolean {
  return s.ready && s.hidden === 0 && s.visible > 0 && s.validated === s.visible;
}
