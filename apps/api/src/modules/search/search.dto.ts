import { z } from 'zod';

export const sortFieldEnum = z.enum([
  'label',
  'documentType',
  'cote',
  'documentDate',
  'createdAt',
  'dossier',
  'plan',
  'location',
]);

/** Date AAAA-MM-JJ qui existe au calendrier (ANO-ARC-T2) : la base refuserait « 2026-02-30 ». */
const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date attendue au format AAAA-MM-JJ')
  .superRefine((s, ctx) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return; // déjà signalé par le format
    const [y = 0, m = 0, d = 0] = s.split('-').map(Number);
    const date = new Date(Date.UTC(2000, m - 1, d));
    date.setUTCFullYear(y, m - 1, d);
    const exists =
      y > 0 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
    if (!exists) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Date inexistante' });
  });

const searchFields = z.object({
  fullText: z.string().optional(),
  documentTypeId: z.number().int().positive().optional(),
  dossierId: z.number().int().positive().optional(),
  planId: z.number().int().positive().optional(),
  locationId: z.number().int().positive().optional(),
  fileTypeId: z.number().int().positive().optional(), // « Type de fichier » (legacy Recherche_multicriteres)
  createdByUserId: z.number().int().positive().optional(), // « Ajouté par » (legacy Recherche_multicriteres)
  documentDateFrom: calendarDate.optional(),
  documentDateTo: calendarDate.optional(),
  sort: z.array(z.object({ field: sortFieldEnum, dir: z.enum(['asc', 'desc']) })).optional(),
  groupBy: z.array(z.string()).optional(),
  page: z.number().int().positive().default(1),
  pageSize: z.number().int().positive().max(500).default(50),
});

/** Plage inversée : refusée plutôt que de rendre une liste vide sans explication (décision H37). */
function checkDateRange(
  v: { documentDateFrom?: string; documentDateTo?: string },
  ctx: z.RefinementCtx,
): void {
  if (v.documentDateFrom && v.documentDateTo && v.documentDateFrom > v.documentDateTo) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['documentDateTo'],
      message: 'La date de fin doit être postérieure ou égale à la date de début',
    });
  }
}

export const searchSchema = searchFields.superRefine(checkDateRange);

export const exportSchema = searchFields
  .extend({
    format: z.enum(['xlsx', 'pdf', 'docx', 'csv']),
  })
  .superRefine(checkDateRange);

export type SearchDto = z.infer<typeof searchSchema>;
export type ExportDto = z.infer<typeof exportSchema>;
