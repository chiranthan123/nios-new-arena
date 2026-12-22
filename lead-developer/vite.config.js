import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon-192.png', 'icon-512.png', 'offline.html'],
      manifest: {
        name: 'NIOS Progress PWA — Flow OS Bento',
        short_name: 'NIOS PWA',
        description:
          'Offline-first Patashala A/B/C/D progress, attendance, and targeted study notes tracker.',
        theme_color: '#09090b',
        background_color: '#09090b',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,png,svg,ico,json,webmanifest}'],
        navigateFallback: '/index.html',
        // Exclude serverless API endpoints and local Cache Storage note blobs from SPA fallback
        navigateFallbackDenylist: [/^\/api\//, /^\/__offline-notes\//],
        runtimeCaching: [
          {
            // Keep offline study-note blobs strictly managed by nios-note-blobs-v1 (never intercept via Workbox)
            urlPattern: /^\/__offline-notes\//i,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: /^\/api\/auth/i,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: /^\/api\/sync/i,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: /^\/api\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'nios-api-cache-v1',
              networkTimeoutSeconds: 4,
              cacheableResponse: {
                statuses: [200]
              },
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 86400
              }
            }
          }
        ]
      }
    })
  ],
  server: {
    port: 5173
  }
});
