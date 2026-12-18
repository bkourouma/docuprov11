<!-- SPECKIT START -->
## Active feature: Reprise « Archivage par QR » (`001-archivage-qr`)

For technologies, project structure, shell commands, and other context, read the
implementation plan and its design artifacts:

- Plan: `specs/001-archivage-qr/plan.md`
- Spec: `specs/001-archivage-qr/spec.md`
- Research (tech decisions): `specs/001-archivage-qr/research.md`
- Data model (21 tables): `specs/001-archivage-qr/data-model.md`
- Contracts: `specs/001-archivage-qr/contracts/` (`openapi.yaml`, `qr-payload.md`)
- Quickstart (validation): `specs/001-archivage-qr/quickstart.md`

Stack: TypeScript monorepo (pnpm + Turborepo). Frontend Next.js + React + Ant Design +
Tailwind. Backend NestJS (REST). PostgreSQL + Prisma (multi-file schema + raw-SQL for
partial uniques / CHECK / tsvector-GIN full-text). Async via Redis + BullMQ worker for
batch ingestion. 100% OSS libs: qrcode, zxing-wasm, pdf-lib, pdfjs-dist, Tesseract
(CLI/.js), ExcelJS, docx, fast-csv, PDFKit. Auth JWT + bcrypt. Logs Pino. Docker Compose.
Binaries on disk under ARCHIVES; timestamps UTC; QR contract ASCII delimited+versioned;
P3 access deny-by-default. (Replaces the original .NET proposal from PRD §13.)
<!-- SPECKIT END -->

<!-- MULTITENANT START -->
## Socle multi-tenant (003)

À lire : `specs/003-socle-multi-tenant/spec.md`, `runbook-reprise.md` (reprise d'une installation existante) et
`quickstart.md` (validation pas à pas) dans le même dossier.

Règles de code :
- Jamais de `$queryRaw` / `$executeRaw` sur une table à tenant sans `sqlTenantFilter` / `withTenantId`.
- Jamais `new PrismaClient` : utiliser `createPrismaClient` (`@archivage/db`).
- Jamais de requête hors contexte : tâches de fond (workers, `@Cron`, consommateurs de files) en `runAsTenant` avec le `tenantId` du job ; les balayages globaux parcourent les tenants actifs.
- Les clés étrangères venues du client sont vérifiées par l'extension (`TenantForeignKeyError` rendu en 404 générique).
- Tout nouveau point d'accès est classé (`@PlatformRoute`, `@Public`, etc.) et inventorié dans `apps/api/src/common/tenant-guards/route-inventory.ts`.
- Tout nouveau module complète les tests d'étanchéité de `apps/api/src/common/tenancy-campaign`.
- Les tests d'intégration lisent `MT_TEST_DATABASE_URL` (base jetable, jamais la production) ; sans elle ils sont ignorés.
<!-- MULTITENANT END -->
