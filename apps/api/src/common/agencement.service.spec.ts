import type { PrismaService } from '../modules/prisma/prisma.service';
import { AgencementService, type DefinitionWidget } from './agencement.service';

const def: DefinitionWidget = { id: 'a', titre: 'A', description: '', w: 4, h: 2, minW: 3, minH: 2 };

async function saved(x: number, w: number) {
  const upsert = jest.fn().mockResolvedValue({});
  const service = new AgencementService({ userSetting: { upsert } } as unknown as PrismaService);
  await service.enregistrer(1, [{ id: 'a', x, y: 0, w, h: 2 }], {
    cle: 'k',
    parDefaut: [],
    widgetsParId: new Map([['a', def]]),
    autorise: () => true,
  });
  return upsert.mock.calls[0][0].update.value[0] as { x: number; w: number };
}

describe('AgencementService.enregistrer : position dans la grille de 12 colonnes', () => {
  it.each([
    [11, 4, 8, 4],
    [8, 4, 8, 4],
    [5, 12, 0, 12],
    [11, 1, 9, 3],
    [3, 99, 0, 12],
    [-2, 4, 0, 4],
  ])('x=%i w=%i -> x=%i w=%i', async (x, w, expectedX, expectedW) => {
    expect(await saved(x, w)).toMatchObject({ x: expectedX, w: expectedW });
  });
});
