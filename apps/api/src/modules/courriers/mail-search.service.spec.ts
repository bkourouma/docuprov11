import { BadRequestException } from '@nestjs/common';
import { runAsTenant } from '@archivage/db';
import { MailSearchService } from './mail-search.service';

describe('MailSearchService — bornes de date', () => {
  let prisma: { $queryRaw: jest.Mock };
  let service: MailSearchService;

  beforeEach(() => {
    prisma = { $queryRaw: jest.fn().mockResolvedValue([]) };
    service = new MailSearchService(prisma as never);
  });

  it.each(['abc', '2026-13-01', '2026-02-31', '01/02/2026'])(
    'refuse la borne « %s » avant toute requête',
    async (valeur) => {
      for (const params of [{ dateFrom: valeur }, { dateTo: valeur }]) {
        await expect(runAsTenant(1, () => service.search(params))).rejects.toBeInstanceOf(
          BadRequestException,
        );
      }
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it('plage inversée ou chaîne vide : acceptées, la recherche s’exécute', async () => {
    await runAsTenant(1, () => service.search({ dateFrom: '2026-05-01', dateTo: '2026-01-01' }));
    await runAsTenant(1, () => service.search({ dateFrom: '', dateTo: '' }));
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(4);
  });
});
