import { fileURLToPath } from 'node:url';

// Valeur de PHASE_DEVELOPMENT_SERVER (next/constants n'est pas résolvable en ESM).
const PHASE_DEVELOPMENT_SERVER = 'phase-development-server';

const LOCKFILE = fileURLToPath(new URL('../../pnpm-lock.yaml', import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Dossier de sortie : `.next` par défaut. La pile E2E (apps/e2e) en donne un par pile
  // (ARCHIVAGE_WEB_DIST_DIR=.next-e2e-<port>) pour ne jamais écrire dans le `.next` du
  // développeur ni dans celui d'une autre pile lancée en parallèle.
  distDir: process.env.ARCHIVAGE_WEB_DIST_DIR || '.next',
  transpilePackages: ['@archivage/ui', '@archivage/types'],
  eslint: { ignoreDuringBuilds: true },
  // La pile E2E (apps/e2e) saute la vérification de types du `next build` (≈ 1 min, et un
  // worker de vérification qui a planté sous charge) : le typage reste vérifié par `pnpm build`.
  ...(process.env.ARCHIVAGE_WEB_SKIP_TYPECHECK === '1' ? { typescript: { ignoreBuildErrors: true } } : {}),
  // Proxy même-origine : le navigateur appelle /api sur l'adresse par laquelle il est arrivé
  // (LAN, Tailscale, Docker, …) et Next route en interne vers l'API.
  // En local : 127.0.0.1:3001. En compose : http://docupro-demo-api:3001 (API_INTERNAL_URL).
  // Next.js 15 sérialise les rewrites au `next build` : poser API_INTERNAL_URL dans l'image web.
  // Pages ouvertes depuis un lien d'e-mail : le jeton du lien ne doit partir dans aucun en-tête Referer.
  async headers() {
    return ['/accept-invitation', '/reset-password', '/confirm-email'].map((source) => ({
      source,
      headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
    }));
  },
  async rewrites() {
    const api = (process.env.API_INTERNAL_URL || 'http://127.0.0.1:3001').replace(/\/$/, '');
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }];
  },
};

// Le dev tourne sous Turbopack (compile ~3× plus vite → la fenêtre de course qui
// causait le ChunkLoadError/spinner au 1er lancement est quasi supprimée). La config
// webpack ci-dessous ne sert donc qu'au `next build` (prod) ou à un éventuel dev
// webpack de secours : sous Turbopack, la définir déclenche l'avertissement
// "Webpack is configured while Turbopack is not" → on ne l'ajoute qu'hors Turbopack.
if (!process.env.TURBOPACK) {
  nextConfig.webpack = (config, { dev }) => {
    if (dev) {
      // Garde-fou si l'on repasse en dev webpack : la 1re compilation à la demande
      // (layout racine : antd + plots + pdfjs) peut dépasser les 120 s du timeout
      // de chunk par défaut → le navigateur abandonne le chunk en plein
      // téléchargement (ChunkLoadError "(timeout)" + fichier tronqué).
      config.output.chunkLoadTimeout = 600_000;
    }
    // Le cache de build reconnaît un paquet à sa seule version. Le lockfile, qui porte aussi l'empreinte
    // des correctifs de `patches/`, le renouvelle dès qu'une dépendance change.
    config.cache?.buildDependencies?.config?.push(LOCKFILE);
    return config;
  };
}

// Verrou anti-doublon : tout `next dev` doit passer par scripts/ensure-single-dev.mjs
// (le script "dev"), qui pose ce marqueur après avoir vérifié qu'aucun autre serveur
// n'écoute. Un `next dev` lancé directement (exec/npx) basculerait sur un port libre
// tout en écrivant dans le même .next que l'instance légitime → build corrompu,
// ChunkLoadError sur tous les chunks de pages.
export default function config(phase) {
  if (phase === PHASE_DEVELOPMENT_SERVER && process.env.ARCHIVAGE_WEB_DEV_GUARD !== '1') {
    throw new Error(
      '[apps/web] `next dev` direct refusé : lancez "pnpm dev" (racine) ou "pnpm --filter @archivage/web dev".',
    );
  }
  return nextConfig;
}
