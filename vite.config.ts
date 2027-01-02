import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {execFile} from 'child_process';
import fs from 'fs';
import path from 'path';
import {promisify} from 'util';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const base = process.env.WAYFINDER_BASE || '/';
  return {
    base,
    // A fixed value, so a normal build drops everything behind it.
    define: {'import.meta.env.VITE_LIVE_DM': JSON.stringify(process.env.VITE_LIVE_DM ?? '')},
    plugins: [
      react(),
      tailwindcss(),
      // How much of each option plays, worked out from the app's own code. A child process, so the dev server stays free.
      {
        name: 'option-support',
        resolveId: (id: string) => (id === 'virtual:option-support' ? '\0' + id : undefined),
        async load(id: string) {
          if (id !== '\0virtual:option-support') return;
          const script = path.resolve(__dirname, 'scripts/option-support/generate.mjs');
          const {stdout} = await promisify(execFile)(process.execPath, [script], {maxBuffer: 16 * 1024 * 1024});
          return `export default JSON.parse(${JSON.stringify(stdout)})`;
        },
      },
      // Rules text for names the app shows, opened by holding them. Fetched on first use, in a chunk of its own.
      {
        name: 'rules-glossary',
        resolveId: (id: string) => (id === 'virtual:rules-glossary' ? '\0' + id : undefined),
        async load(id: string) {
          if (id !== '\0virtual:rules-glossary') return;
          const script = path.resolve(__dirname, 'scripts/rules-glossary.mjs');
          const {stdout} = await promisify(execFile)(process.execPath, [script], {maxBuffer: 16 * 1024 * 1024});
          return `export default JSON.parse(${JSON.stringify(stdout)})`;
        },
      },
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'icon.svg'],
        manifest: {
          id: base,
          name: 'Wayfinder Chronicle',
          short_name: 'Wayfinder',
          description:
            'Pathfinder Second Edition Remastered tactical combat and Pathfinder Society solo campaign engine with Pathbuilder 2e import.',
          theme_color: '#11141B',
          background_color: '#11141B',
          display: 'standalone',
          orientation: 'any',
          start_url: base,
          scope: base,
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          // Precache only the app shell and PWA icons; game art (battlemaps, tokens,
          // sprite sheets) is cached strictly on-demand via runtimeCaching to avoid
          // silently downloading hundreds of MB over cellular connections.
          globPatterns: ['**/*.{js,css,html,ico,svg,woff,woff2,webmanifest}', 'pwa-*.png', 'apple-touch-icon.png'],
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          // Standalone diagnostics must load their own page, never the game's app shell.
          navigateFallbackDenylist: [/\/api\//, /\/creature-browser(?:\/|$)/, /\/diagnostics(?:\/|$)/],
          globIgnores: ['**/node_modules/**/*', 'diagnostics/**'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /(?:\/assets\/|\/src\/assets\/images\/|\/sprites\/).*\.(?:png|jpg|jpeg|webp|gif)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'wayfinder-art-cache',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        writeBundle(): void {
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    build: {
      // Short names keep the upload list for a Claude artifact small.
      ...(process.env.VITE_LIVE_DM ? {manifest: 'm.json', assetsDir: 'a'} : {}),
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          ...(process.env.VITE_LIVE_DM ? {assetFileNames: 'a/[hash:7][extname]', chunkFileNames: 'a/[hash:7].js', entryFileNames: 'a/[hash:7].js'} : {}),
          // Keep the generated PF2e rules compendium (feats/spells JSON) in its own
          // long-lived chunk so app code changes don't re-download it.
          codeSplitting: {
            groups: [
              // Source rule and progression inventories are shared by campaigns.
              // Keep them independent of campaign chunks and the offline size gate.
              { name: 'pf2e-owned-rule-inventory', test: /src[\\/]data[\\/]compendium[\\/]owned-rule-inventory\.json/ },
              { name: 'pf2e-content-dni', test: /src[\\/]data[\\/]compendium[\\/]content-dni\.json/ },
              // Grows with every slice that moves content to compiled entries.
              { name: 'pf2e-compiled-entries', test: /src[\\/]data[\\/]compendium[\\/]compiled-entries\.json/ },
              { name: 'pf2e-class-feature-edges', test: /src[\\/]data[\\/]compendium[\\/]class-feature-edges\.json/ },
              // Keep each mechanical supplement independently cacheable offline.
              { name: 'pf2e-creature-facts', test: /src[\\/]data[\\/]compendium[\\/]creature-facts[\\/]/ },
              { name: 'pf2e-creature-rules', test: /src[\\/]data[\\/]compendium[\\/](?:runtime-creature-action-rules|creature-spells)\.json/ },
              { name: 'pf2e-equipment-facts', test: /src[\\/]data[\\/]compendium[\\/]equipment-facts[\\/]/ },
              { name: 'pf2e-spell-facts', test: /src[\\/]data[\\/]compendium[\\/]spell-facts[\\/]/ },
              { name: 'pf2e-feat-facts', test: /src[\\/]data[\\/]compendium[\\/]feat-facts[\\/]/ },
              { name: 'pf2e-source-links', test: /src[\\/]data[\\/]compendium[\\/](?:feats|spells)-source-links\.json/ },
              { name: 'pf2e-equipment', test: /src[\\/]data[\\/]compendium[\\/]equipment\.json/ },
              { name: 'pf2e-creatures', test: /src[\\/]data[\\/]compendium[\\/]creatures\.json/ },
              { name: 'pf2e-feats', test: /src[\\/]data[\\/]compendium[\\/]feats\.json/ },
              { name: 'pf2e-spells', test: /src[\\/]data[\\/]compendium[\\/]spells\.json/ },
              { name: 'pf2e-primitive-spells', test: /src[\\/]data[\\/]compendium[\\/]primitive-spell-actions\.json/ },
              // Split the opening-session payload before the remaining campaign.
              { name: 'starstone-opening-sessions', test: /src[\\/]data[\\/]campaigns[\\/]starstone[\\/]session(?:Zero|One|Two|Three|Four|Five|Six)(?=[A-Z.]|$)/ },
              { name: 'starstone-campaign', test: /src[\\/]data[\\/]campaigns[\\/]starstone[\\/]/ },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: ['**/data/**', '**/docs/**', '**/tests/**', '**/scripts/**', '**/src/data/compendium/**'],
            },
    },
  };
});
