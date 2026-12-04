import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const ACOUSTIC_NOTES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

function acousticSamplesManifestPlugin() {
  return {
    name: 'armonize-acoustic-samples-manifest',
    configureServer(server) {
      server.middlewares.use('/samples/manifest.json', (_req, res) => {
        const acousticDir = path.resolve(process.cwd(), 'public/samples/acoustic');
        const urls = {};
        const missing = [];

        for (const note of ACOUSTIC_NOTES) {
          const fileName = `${note}.mp3`;
          if (fs.existsSync(path.join(acousticDir, fileName))) {
            urls[note] = fileName;
          } else {
            missing.push(fileName);
          }
        }

        const payload = {
          instruments: Object.keys(urls).length > 0
            ? { acoustic: { path: 'acoustic/', urls } }
            : {},
          missingAcousticSamples: missing,
        };

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(payload));
      });
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    acousticSamplesManifestPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true,
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,wasm,task,json}'],
      },
      manifest: {
        name: 'ARmonize – AR Guitar Simulator',
        short_name: 'ARmonize',
        description: 'Augmented Reality 6-String Acoustic Guitar Simulator powered by MediaPipe & Tone.js',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'landscape',
        theme_color: '#050508',
        background_color: '#050508',
        categories: ['music', 'education', 'entertainment'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
  },
});
