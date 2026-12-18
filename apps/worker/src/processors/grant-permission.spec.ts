// Consultation accordée seulement si le groupe appartient au tenant courant.
const groups: Array<{ tenantId: number; userGroupId: number }> = [
  { tenantId: 1, userGroupId: 3 },
  { tenantId: 2, userGroupId: 8 },
];
const upsert = jest.fn(async () => ({}));
let tenant = 1;

jest.mock('../db', () => ({
  prisma: {
    appUserGroup: {
      findUnique: jest.fn(
        async ({ where }: { where: { userGroupId: number } }) =>
          groups.find((g) => g.tenantId === tenant && g.userGroupId === where.userGroupId) ?? null,
      ),
    },
    documentPermission: {
      upsert: (...a: unknown[]) => (upsert as (...x: unknown[]) => unknown)(...a),
    },
  },
}));

import { grantConsultation } from './grant-permission';

beforeEach(() => upsert.mockClear());

describe('grantConsultation', () => {
  it('pose le droit pour un groupe du tenant', async () => {
    tenant = 1;
    await expect(grantConsultation(50, 3)).resolves.toBe(true);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('ne pose rien pour un groupe d’un autre tenant', async () => {
    tenant = 1;
    await expect(grantConsultation(50, 8)).resolves.toBe(false);
    expect(upsert).not.toHaveBeenCalled();
    tenant = 2;
    await expect(grantConsultation(51, 3)).resolves.toBe(false);
    expect(upsert).not.toHaveBeenCalled();
  });
});
