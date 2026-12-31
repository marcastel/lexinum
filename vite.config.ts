import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      manifest: {
        name: 'LexiNum',
        short_name: 'LexiNum',
        description: 'Multilingual offline-first word & mental math trainer',
        start_url: './',
        scope: './',
        display: 'standalone',
        theme_color: '#1e293b',
        background_color: '#f8fafc',
        icons: [
          { src: './icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: './icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        cacheId: 'lexinum-app-shell-v3',
        globPatterns: ['**/*.{js,css,html,png,svg,yaml}', 'dicts/fr-FR.dawg', 'dicts/en-GB.dawg'],
        runtimeCaching: [
          {
            urlPattern: /\/dicts\/[a-zA-Z-]+\.dawg\$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'lexinum-dicts-v1',
              expiration: { maxEntries: 20 }
            }
          }
        ]
      }
    })
  ]
});
