import {
  createDocumentTypeSchema,
  createTreeNodeSchema,
  grantTypePermissionSchema,
} from './referentials.dto';

const grant = { documentTypeId: 1, permissionLevelId: 2, roleId: 3 };

describe('referentials.dto : contrôles de saisie', () => {
  it('refuse un libellé fait d’espaces à la création', () => {
    expect(createDocumentTypeSchema.safeParse({ label: '   ' }).success).toBe(false);
    expect(createTreeNodeSchema.safeParse({ label: '   ' }).success).toBe(false);
    expect(createDocumentTypeSchema.parse({ label: '  Facture ' }).label).toBe('Facture');
  });

  it('refuse une date inexistante ou mal formée et une période inversée', () => {
    for (const startDate of ['2026-02-31', '2026-13-01', 'demain']) {
      expect(grantTypePermissionSchema.safeParse({ ...grant, startDate }).success).toBe(false);
    }
    expect(
      grantTypePermissionSchema.safeParse({ ...grant, startDate: '2026-03-02', endDate: '2026-03-01' }).success,
    ).toBe(false);
    expect(
      grantTypePermissionSchema.safeParse({ ...grant, startDate: '2026-03-01', endDate: '2026-03-01' }).success,
    ).toBe(true);
  });
});
