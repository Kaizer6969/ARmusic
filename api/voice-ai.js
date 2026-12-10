/**
 * ARmonize – Multimodal Gemini Voice AI Endpoint (`/api/voice-ai`)
 *
 * Works identically on:
 *  - Vercel Serverless Functions (production deployment)
 *  - Local Vite Dev Server (via middleware in `vite.config.js`)
 *
 * Accepts either:
 *  - `audioBase64` + `mimeType` (raw mic audio -> native Gemini 2.5 Flash speech + intent understanding!)
 *  - `transcript` (text from browser Web Speech -> Gemini 2.5 Flash natural Tagalog/Taglish/English NLU)
 */

const VALID_CHORDS = [
  'G', 'C', 'D', 'Em', 'Am', 'E', 'A', 'Dm', 'F', 'Bm',
  'A7', 'D7', 'E7', 'G7', 'Cmaj7',
  'E5', 'A5', 'D5', 'G5', 'C5', 'F5', 'B5',
];

const GEMINI_MODEL = 'gemini-2.5-flash';

function buildSystemInstruction(context = {}) {
  return [
    'You are the built-in hands-free Voice AI Assistant for ARmonize, an Augmented Reality Guitar Simulator designed with HCI inclusivity for legally blind and low-vision players.',
    'You natively understand Filipino/Tagalog, Taglish, and English speech (including casual phrasing and Philippine accents).',
    '',
    'Current App State:',
    `- Active Chord: ${context.activeChordId || 'G'} (${context.activeChordName || 'G Major'})`,
    `- Active Chord Tip: ${context.activeChordTip || 'Place fingers on highlighted frets'}`,
    `- Instrument: ${context.instrumentId || 'acoustic'}`,
    `- Tempo: ${context.bpm || 80} BPM`,
    `- Volume: ${Math.round((context.volume ?? 0.85) * 100)}%`,
    `- Low Vision Mode: ${context.lowVisionMode ? 'ON' : 'OFF'}`,
    `- View: ${context.viewMode || 'simulator'}`,
    `- Valid chordId values: ${VALID_CHORDS.join(', ')}`,
    '',
    'Analyze the user voice audio or transcript and return ONLY a valid JSON object matching this exact schema:',
    '{',
    '  "transcript": "brief transcription of what the user said",',
    '  "action": "START_AR | NEXT_CHORD | PREV_CHORD | SELECT_CHORD | SELECT_AND_STRUM | STRUM | PLAY_DRILL | PAUSE_DRILL | TEMPO_DELTA | SET_TEMPO | SET_INSTRUMENT | VOLUME_DELTA | SET_LOW_VISION | REPEAT_STATUS | HELP | SPEAK_ONLY | NONE",',
    '  "chordId": "exact string from Valid chordId values, or null",',
    '  "direction": "down | up | null",',
    '  "instrumentId": "acoustic | electric | null",',
    '  "delta": number or null,',
    '  "bpm": number (40..220) or null,',
    '  "enabled": boolean or null,',
    '  "reply": "Short, warm, spoken reply (max 18 words) in the same language (Taglish or English) as the user, or null if action is NONE"',
    '}',
    '',
    'Rules:',
    '1. If the user asks to switch to a chord AND play/hear/strum it (e.g. "patugtugin mo yung C", "play G major"), use action "SELECT_AND_STRUM" with that chordId.',
    '2. If the user just wants to select/switch a chord (e.g. "palitan ng E minor", "lipat sa D", "chord Am"), use "SELECT_CHORD".',
    '3. If the user wants to strum the current chord (e.g. "tugtog", "kalabit", "strum", "patunugin mo", "pataas"), use "STRUM" with direction "down" or "up".',
    '4. If the user asks a guitar question (e.g. "paano pindutin to?", "anong daliri sa G?", "what chord sounds good next?"), use "SPEAK_ONLY" and put a clear, helpful spoken coaching answer in "reply" (max 25 words).',
    '5. For louder/lakasan use VOLUME_DELTA with delta 0.15; quieter/hinaan use -0.15. For faster/bilisan use TEMPO_DELTA with delta 10; slower/bagalan use -10.',
    '6. If the audio is silence, background noise, or completely unrelated chatter, return action "NONE" and reply null.',
  ].join('\n');
}

export async function processVoiceAIRequest({ body = {}, headers = {}, env = process.env }) {
  const headerKey = headers?.['x-gemini-api-key'] || headers?.['X-Gemini-Api-Key'] || '';
  const apiKey = (env?.GEMINI_API_KEY || env?.VITE_GEMINI_API_KEY || headerKey || '').trim();

  if (!apiKey) {
    return {
      status: 200,
      payload: {
        ok: false,
        needsApiKey: true,
        error: 'GEMINI_API_KEY is not configured yet.',
      },
    };
  }

  const { transcript = '', audioBase64 = '', mimeType = 'audio/webm', context = {} } = body || {};
  if (!transcript && !audioBase64) {
    return {
      status: 400,
      payload: { ok: false, error: 'Provide either audioBase64 or transcript.' },
    };
  }

  const parts = [];
  if (audioBase64) {
    parts.push({
      inlineData: {
        mimeType: mimeType || 'audio/webm',
        data: audioBase64,
      },
    });
    parts.push({
      text: 'Listen to this user voice command for the ARmonize AR guitar app and output the JSON action.',
    });
  } else {
    parts.push({
      text: `User said: "${transcript}"\nInterpret their intent for ARmonize and output the JSON action.`,
    });
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction(context) }],
        },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.15,
          maxOutputTokens: 260,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      return {
        status: response.status === 401 || response.status === 403 ? 401 : 502,
        payload: {
          ok: false,
          invalidApiKey: response.status === 400 || response.status === 401 || response.status === 403,
          error: `Gemini API error (${response.status}): ${errText.slice(0, 180)}`,
        },
      };
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let parsed = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
    }

    if (!parsed || typeof parsed !== 'object') {
      return {
        status: 200,
        payload: { ok: false, error: 'AI returned an unreadable response.' },
      };
    }

    // Sanitize chordId against our exact chord list
    if (parsed.chordId && !VALID_CHORDS.includes(parsed.chordId)) {
      const caseMatch = VALID_CHORDS.find((c) => c.toLowerCase() === String(parsed.chordId).toLowerCase());
      parsed.chordId = caseMatch || null;
    }

    return {
      status: 200,
      payload: {
        ok: true,
        result: {
          transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : transcript,
          action: parsed.action || 'NONE',
          chordId: parsed.chordId || null,
          direction: parsed.direction === 'up' ? 'up' : parsed.direction === 'down' ? 'down' : null,
          instrumentId:
            parsed.instrumentId === 'electric' || parsed.instrumentId === 'acoustic'
              ? parsed.instrumentId
              : null,
          delta: typeof parsed.delta === 'number' ? parsed.delta : null,
          bpm: typeof parsed.bpm === 'number' ? Math.max(40, Math.min(220, Math.round(parsed.bpm))) : null,
          enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : null,
          reply: typeof parsed.reply === 'string' ? parsed.reply.trim() : null,
        },
      },
    };
  } catch (err) {
    return {
      status: 500,
      payload: {
        ok: false,
        error: err?.message || 'Network error contacting Gemini AI.',
      },
    };
  }
}

// Vercel Serverless Function default handler
export default async function handler(req, res) {
  if (req.method === 'GET') {
    const configured = Boolean((process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim());
    return res.status(200).json({ ok: true, configured, model: GEMINI_MODEL });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { status, payload } = await processVoiceAIRequest({
    body: req.body,
    headers: req.headers,
    env: process.env,
  });

  return res.status(status).json(payload);
}
