import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Vite = Build-Tool: startet den Dev-Server und bündelt den Code für die Produktion.
// VitePWA erzeugt Manifest + Service Worker, damit die App offline läuft
// und sich auf iPhone/iPad/Windows "installieren" lässt.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Life OS 2.0',
        short_name: 'Life OS',
        description: 'Zeit und Fokus für deine Ziele',
        lang: 'de',
        theme_color: '#0e0e10',
        background_color: '#0e0e10',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { navigateFallback: '/index.html', globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
  },
} as never);
