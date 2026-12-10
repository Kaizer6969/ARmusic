import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { processVoiceAIRequest } from './api/voice-ai.js';

const ACOUSTIC_NOTES = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

function filenameToNoteName(fileName) {
  const base = fileName.replace(/\.mp3$/i, '');
  return base.replace(/^([A-G])s(\d)$/i, (_, letter, oct) => `${letter.toUpperCase()}#${oct}`);
}

function scanSampleDir(instrumentId) {
  const dir = path.resolve(process.cwd(), `public/samples/${instrumentId}`);
  const urls = {};
  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.mp3'));
    for (const fileName of files) {
      const noteName = filenameToNoteName(fileName);
      urls[noteName] = fileName;
    }
  }
  return urls;
}

function samplesManifestPlugin() {
  return {
    name: 'armonize-samples-manifest',
    configureServer(server) {
      server.middlewares.use('/samples/manifest.json', (_req, res) => {
        const instruments = {};
        const acousticUrls = scanSampleDir('acoustic');
        const electricUrls = scanSampleDir('electric');
        const missing = [];

        if (Object.keys(acousticUrls).length > 0) {
          instruments.acoustic = { path: 'acoustic/', urls: acousticUrls };
        }
        if (Object.keys(electricUrls).length > 0) {
          instruments.electric = { path: 'electric/', urls: electricUrls };
        }

        for (const note of ACOUSTIC_NOTES) {
          if (!acousticUrls[note]) {
            missing.push(`${note}.mp3`);
          }
        }

        const payload = {
          instruments,
          missingAcousticSamples: missing,
        };

        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(payload));
      });
    },
  };
}

function voiceAiDevPlugin(env) {
  return {
    name: 'armonize-voice-ai-dev',
    configureServer(server) {
      server.middlewares.use('/api/voice-ai', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');

        if (req.method === 'GET') {
          const configured = Boolean((env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY || '').trim());
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, configured, model: 'gemini-2.5-flash' }));
          return;
        }

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
          return;
        }

        try {
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const body = rawBody ? JSON.parse(rawBody) : {};

          const { status, payload } = await processVoiceAIRequest({
            body,
            headers: req.headers,
            env,
          });
          res.statusCode = status;
          res.end(JSON.stringify(payload));
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: err?.message || 'Invalid JSON body' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
  plugins: [
    react(),
    samplesManifestPlugin(),
    voiceAiDevPlugin(env),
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
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/tone')) return 'vendor-tone';
          if (id.includes('node_modules/@mediapipe')) return 'vendor-mediapipe';
          if (id.includes('node_modules/react')) return 'vendor-react';
          if (id.includes('node_modules/lucide-react')) return 'vendor-icons';
        },
      },
    },
  },
  server: {
    host: true,
    watch: {
      ignored: ['**/*.docx', '**/~$*'],
    },
  },
  };
});
