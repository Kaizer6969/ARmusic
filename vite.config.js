import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const ACOUSTIC_NOTES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

function filenameToNoteName(fileName) {
  const base = fileName.replace(/\.mp3$/i, '');
  return base.replace(/^([A-G])s(\d)$/i, (_, letter, oct) => `${letter.toUpperCase()}#${oct}`);
}

function acousticSamplesManifestPlugin() {
  return {
    name: 'armonize-acoustic-samples-manifest',
    configureServer(server) {
      server.middlewares.use('/samples/manifest.json', (_req, res) => {
        const acousticDir = path.resolve(process.cwd(), 'public/samples/acoustic');
        const urls = {};
        const missing = [];

        if (fs.existsSync(acousticDir)) {
          const files = fs.readdirSync(acousticDir).filter((f) => f.toLowerCase().endsWith('.mp3'));
          for (const fileName of files) {
            const noteName = filenameToNoteName(fileName);
            urls[noteName] = fileName;
          }
        }

        for (const note of ACOUSTIC_NOTES) {
          if (!urls[note]) {
            missing.push(`${note}.mp3`);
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
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,wasm,task,json,mp3}'],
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
