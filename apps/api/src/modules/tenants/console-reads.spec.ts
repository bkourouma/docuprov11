import {
  readTenantAdmins,
  readTenantUsageCounters,
  runAsPlatform,
  runAsTenant,
  TENANT_ADMINS_SQL,
  TENANT_COUNTERS_SQL,
  TenantContextMissingError,
} from '@archivage/db';

type Client = Parameters<typeof readTenantUsageCounters>[0];

const fake = (rows: unknown[] = []) => {
  const $queryRaw = jest.fn().mockResolvedValue(rows);
  return { client: { $queryRaw } as unknown as Client, $queryRaw };
};

/** Colonnes et mots de contenu qu'une lecture de console ne doit jamais citer. */
const CONTENT_WORDS = [
  'ocr_text',
  'title',
  'label',
  'password',
  'password_hash',
  'contact_email',
  'token',
  'token_hash',
  'file_name',
  'description',
  'content',
  'body',
  'phone',
  'address',
];

const sqlText = (sql: { sql: string }): string => sql.sql.toLowerCase();

describe('lectures de console (@archivage/db)', () => {
  describe('contexte exigé', () => {
    it('refuse hors de tout contexte', async () => {
      const { client, $queryRaw } = fake();
      await expect(readTenantUsageCounters(client, [1])).rejects.toBeInstanceOf(TenantContextMissingError);
      await expect(readTenantAdmins(client, 1)).rejects.toBeInstanceOf(TenantContextMissingError);
      expect($queryRaw).not.toHaveBeenCalled();
    });

    it('refuse en contexte tenant', async () => {
      const { client, $queryRaw } = fake();
      await runAsTenant({ tenantId: 1, userId: 1, accountId: 1, isOperator: false }, async () => {
        await expect(readTenantUsageCounters(client, [1])).rejects.toBeInstanceOf(TenantContextMissingError);
        await expect(readTenantAdmins(client, 1)).rejects.toBeInstanceOf(TenantContextMissingError);
      });
      expect($queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('readTenantUsageCounters', () => {
    it('convertit les bigint en nombres et indexe par tenant', async () => {
      const { client } = fake([
        { tenantId: 1, activeMembers: 3n, totalMembers: 4n, documents: 120n, files: 130n, fileBytes: 9_007_199n },
        { tenantId: 2, activeMembers: 0n, totalMembers: 0n, documents: 0n, files: 0n, fileBytes: '0' },
      ]);
      const map = await runAsPlatform(() => readTenantUsageCounters(client, [1, 2]));
      expect(map.get(1)).toEqual({
        tenantId: 1,
        activeMembers: 3,
        totalMembers: 4,
        documents: 120,
        files: 130,
        fileBytes: 9_007_199,
      });
      expect(map.get(2)).toMatchObject({ totalMembers: 0, fileBytes: 0 });
      expect(typeof map.get(1)!.documents).toBe('number');
    });

    it('liste vide : Map vide sans interroger la base', async () => {
      const { client, $queryRaw } = fake();
      const map = await runAsPlatform(() => readTenantUsageCounters(client, []));
      expect(map.size).toBe(0);
      expect($queryRaw).not.toHaveBeenCalled();
    });

    it('sans liste : tous les tenants (pas de filtre), avec liste : identifiants en paramètre', async () => {
      const all = fake();
      await runAsPlatform(() => readTenantUsageCounters(all.client));
      expect(sqlText(all.$queryRaw.mock.calls[0]![0] as { sql: string })).not.toContain('where t.tenant_id');

      const some = fake();
      await runAsPlatform(() => readTenantUsageCounters(some.client, [7, 8]));
      const query = some.$queryRaw.mock.calls[0]![0] as { sql: string; values: unknown[] };
      expect(sqlText(query)).toContain('where t.tenant_id = any(');
      expect(query.values).toContainEqual([7, 8]);
    });
  });

  describe('readTenantAdmins', () => {
    it('renvoie les lignes et passe l’identifiant en paramètre', async () => {
      const row = { userId: 1, accountId: 2, login: 'a', fullName: null, membershipDisabled: false, accountDisabled: false, addressProven: true, lastLoginAt: null, createdAt: new Date() };
      const { client, $queryRaw } = fake([row]);
      await expect(runAsPlatform(() => readTenantAdmins(client, 5))).resolves.toEqual([row]);
      expect(($queryRaw.mock.calls[0]![0] as { values: unknown[] }).values).toEqual([5]);
    });

    it.each([0, -1, 1.5, Number.NaN])('refuse l’identifiant invalide %s', async (id) => {
      const { client, $queryRaw } = fake();
      await expect(runAsPlatform(() => readTenantAdmins(client, id))).rejects.toBeInstanceOf(TypeError);
      expect($queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('SQL figé : aucune colonne de contenu', () => {
    const texts = {
      compteurs: sqlText(TENANT_COUNTERS_SQL),
      administrateurs: sqlText(TENANT_ADMINS_SQL(1)),
    };

    it.each(Object.entries(texts))('%s : liste noire respectée', (_name, text) => {
      for (const word of CONTENT_WORDS) {
        expect({ word, found: new RegExp(`\\b${word}\\b`).test(text) }).toEqual({ word, found: false });
      }
    });

    it('les compteurs ne sélectionnent que des agrégats', () => {
      expect(texts.compteurs).toContain('count(*)');
      expect(texts.compteurs).not.toMatch(/select\s+(d|f)\./);
    });

    it('les administrateurs sont limités à l’identité de connexion et à l’état', () => {
      expect(texts.administrateurs).toContain('m.is_admin');
      expect(texts.administrateurs).toContain('where m.tenant_id =');
    });
  });
});
