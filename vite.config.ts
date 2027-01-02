import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'script',
        includeAssets: [
          'apple-touch-icon.png',
          'pwa-192x192.png',
        ],
        manifest: {
          id: '/',
          name: 'Italia Meteo Allerta Live',
          short_name: 'Meteo Allerta',
          description:
            'Meteo locale, allerte ufficiali, sensori regionali, ordinanze comunali e terremoti INGV in tempo reale.',
          theme_color: '#0B4F8C',
          background_color: '#F5F7FA',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'portrait-primary',
          lang: 'it',
          dir: 'ltr',
          start_url: '/',
          scope: '/',
          prefer_related_applications: false,
          launch_handler: {
            client_mode: 'focus-existing',
          },
          handle_links: 'preferred',
          categories: ['weather', 'utilities'],
          shortcuts: [
            {
              name: 'Allerte nazionali',
              short_name: 'Allerte',
              description: 'Apri il riepilogo nazionale delle allerte DPC',
              url: '/?tab=allerte',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Terremoti INGV',
              short_name: 'Sismi',
              description: 'Controlla gli ultimi eventi sismici INGV',
              url: '/?tab=terremoti',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'I miei comuni',
              short_name: 'Comuni',
              description: 'Gestisci i comuni salvati e monitorati',
              url: '/?tab=comuni',
              icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
            },
          ],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          importScripts: ['push-sw.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,woff,woff2}'],
          globIgnores: [
            '**/assets/aistudio/**',
            '**/src/assets/**',
            '**/pwa-512x512.png',
            '**/pwa-maskable-512x512.png',
            '**/privacy-policy.html',
            '**/terms.html',
            '**/.well-known/**',
          ],
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/healthz$/,
            /^\/privacy-policy\.html$/,
            /^\/terms\.html$/,
            /^\/\.well-known\//,
          ],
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
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react') || id.includes('node_modules/react-dom')) {
              return 'vendor-react';
            }
          },
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
