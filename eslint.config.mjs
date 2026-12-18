import base from '@archivage/config/eslint';

/** Root ESLint flat config — delegates to the shared base in packages/config. */
export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
      'packages/db/generated/**',
      'storage/**',
    ],
  },
  ...base,
  {
    // Le client Prisma non étendu ne filtre rien par tenant : on passe par `createPrismaClient()`
    // (@archivage/db). Garde équivalent en test : apps/api/src/common/tenant-guards.
    files: ['**/*.{ts,tsx,mts,cts,js,mjs,cjs}'],
    ignores: [
      'packages/db/**',
      'apps/api/src/common/tenant/tenant-extension.spec.ts',
      'apps/api/src/common/tenant/tenant-auth-lookup.spec.ts',
      'apps/api/src/common/tenant/tenant-fk.integration.spec.ts',
      'apps/api/src/modules/platform/platform.integration.spec.ts',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='PrismaClient'], NewExpression[callee.property.name='PrismaClient']",
          message: "Utiliser createPrismaClient() de @archivage/db : le client non étendu contourne le cloisonnement par tenant.",
        },
      ],
    },
  },
];
