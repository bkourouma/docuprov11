// Mesure du coût du contrôle des clés étrangères entre tenants (écritures avec clé étrangère).
//
// Usage (base PostgreSQL JETABLE et MIGRÉE, jamais la base de développement ni de production) :
//   MT_TEST_DATABASE_URL=postgresql://postgres@127.0.0.1:<port>/<base> \
//     pnpm --filter @archivage/db exec tsx scripts/fk-check-benchmark.ts [N] [LIGNES]
//
// N (défaut 1000) : nombre de `create` mesurés ; LIGNES (défaut 1000) : taille du `createMany`.
//  - « avec contrôle » : contexte tenant, l'extension vérifie la clé étrangère ;
//  - « sans contrôle » : contexte plateforme `unscoped` (seeds, reprise), qui n'est pas contrôlé ;
//    il ne filtre pas non plus les arguments, ce qui ajoute un écart négligeable (microsecondes).
// Les lignes créées portent une étiquette unique et sont supprimées en fin d'exécution.
import { createPrismaClient, runAsPlatform, runAsTenant } from '../src';

const url = process.env.MT_TEST_DATABASE_URL;
if (!url) throw new Error('Définir MT_TEST_DATABASE_URL vers une base jetable migrée.');
if (url === process.env.DATABASE_URL) {
  throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
}
const N = Math.max(1, Number(process.argv[2] ?? 1000));
const ROWS = Math.max(1, Number(process.argv[3] ?? 1000));
const TAG = `mt-bench-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'mesure du contrôle des clés étrangères' } as const;

const prisma = createPrismaClient({ datasourceUrl: url });

async function timed(fn: () => Promise<void>): Promise<number> {
  const start = process.hrtime.bigint();
  await fn();
  return Number(process.hrtime.bigint() - start) / 1e6;
}

async function main(): Promise<void> {
  const tenant = await runAsPlatform(
    () => prisma.tenant.create({ data: { name: TAG, slug: TAG } }),
    unscoped,
  );
  const tenantId = tenant.tenantId;
  try {
    const dossier = await runAsTenant(tenantId, () =>
      prisma.dossier.create({ data: { label: `${TAG} dossier`, path: `/${TAG}` } }),
    );
    const dossierId = dossier.dossierId;
    const withCheck = (i: number) =>
      runAsTenant(tenantId, () =>
        prisma.document.create({ data: { label: `${TAG} c ${i}`, dossierId } }),
      );
    const withoutCheck = (i: number) =>
      runAsPlatform(
        () => prisma.document.create({ data: { label: `${TAG} u ${i}`, tenantId, dossierId } }),
        unscoped,
      );

    for (let i = 0; i < 50; i += 1) {
      await withCheck(-i - 1);
      await withoutCheck(-i - 1);
    }
    // Séries entrelacées par blocs pour limiter l'effet du cache et de la dérive de la base.
    const blocks = 5;
    const per = Math.ceil(N / blocks);
    let totalWith = 0;
    let totalWithout = 0;
    let done = 0;
    for (let b = 0; b < blocks; b += 1) {
      const count = Math.min(per, N - done);
      if (count <= 0) break;
      totalWith += await timed(async () => {
        for (let i = 0; i < count; i += 1) await withCheck(done + i);
      });
      totalWithout += await timed(async () => {
        for (let i = 0; i < count; i += 1) await withoutCheck(done + i);
      });
      done += count;
    }
    const meanWith = totalWith / N;
    const meanWithout = totalWithout / N;

    const rows = (prefix: string, round: number) =>
      Array.from({ length: ROWS }, (_, i) => ({
        label: `${TAG} ${prefix} ${round} ${i}`,
        dossierId,
      }));
    const manyWith = (round: number) =>
      runAsTenant(tenantId, () => prisma.document.createMany({ data: rows('mw', round) }));
    const manyWithout = (round: number) =>
      runAsPlatform(
        () =>
          prisma.document.createMany({ data: rows('mu', round).map((r) => ({ ...r, tenantId })) }),
        unscoped,
      );
    // Un tour de chauffe, puis 5 tours entrelacés : moyenne par tour.
    await manyWith(-1);
    await manyWithout(-1);
    const ROUNDS = 5;
    let sumManyWith = 0;
    let sumManyWithout = 0;
    for (let r = 0; r < ROUNDS; r += 1) {
      sumManyWith += await timed(async () => void (await manyWith(r)));
      sumManyWithout += await timed(async () => void (await manyWithout(r)));
    }
    const manyWithMs = sumManyWith / ROUNDS;
    const manyWithoutMs = sumManyWithout / ROUNDS;

    const fmt = (v: number) => v.toFixed(3);
    console.log(`create avec clé étrangère, N=${N} :`);
    console.log(`  sans contrôle : ${fmt(meanWithout)} ms en moyenne`);
    console.log(`  avec contrôle : ${fmt(meanWith)} ms en moyenne`);
    console.log(`  surcoût       : ${fmt(meanWith - meanWithout)} ms (${fmt(((meanWith - meanWithout) / meanWithout) * 100)} %)`);
    console.log(`createMany de ${ROWS} lignes (une même clé), moyenne de ${ROUNDS} tours :`);
    console.log(`  sans contrôle : ${fmt(manyWithoutMs)} ms`);
    console.log(`  avec contrôle : ${fmt(manyWithMs)} ms`);
    console.log(`  surcoût       : ${fmt(manyWithMs - manyWithoutMs)} ms`);
  } finally {
    await runAsPlatform(async () => {
      await prisma.document.deleteMany({ where: { tenantId } });
      await prisma.dossier.deleteMany({ where: { tenantId } });
      await prisma.tenant.deleteMany({ where: { tenantId } });
    }, unscoped);
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
