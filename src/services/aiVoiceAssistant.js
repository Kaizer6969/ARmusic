/**
 * ARmonize – Hybrid AI Voice Assistant (Local Taglish/English NLU + Gemini 2.5 Flash)
 *
 * Layer 1 (0ms, 100% Offline): Conversational Filipino/Taglish/English intent classifier.
 * Layer 2 (Multimodal Gemini 2.5 Flash via `/api/voice-ai`):
 *   - Accepts raw recorded audio (`MediaRecorder` -> Base64) so Gemini directly hears
 *     Filipino, Taglish, and English in ANY browser (Chrome, Edge, Brave, Firefox, Safari).
 *   - Also acts as smart fallback for unrecognized transcripts from continuous Web Speech.
 */

const LOCAL_KEY_STORAGE = 'armonize_gemini_api_key';

// Chord extractor for natural Tagalog/Taglish sentences like "ilipat mo sa E minor" or "tugtugin yung C major 7"
const NATURAL_CHORD_EXTRACTORS = [
  { id: 'Cmaj7', re: /\b(?:c|sea|see|si)\s*major\s*(?:7|7th|seven|seventh)\b|\bcmaj7\b/i },
  { id: 'A7', re: /\b(?:a|ay)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b|\ba7\b/i },
  { id: 'D7', re: /\b(?:d|dee|di)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b|\bd7\b/i },
  { id: 'E7', re: /\b(?:e|ee)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b|\be7\b/i },
  { id: 'G7', re: /\b(?:g|gee|ji)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b|\bg7\b/i },
  { id: 'E5', re: /\b(?:e|ee)\s*(?:5|five)\b|\be5\b/i },
  { id: 'A5', re: /\b(?:a|ay)\s*(?:5|five)\b|\ba5\b/i },
  { id: 'D5', re: /\b(?:d|dee|di)\s*(?:5|five)\b|\bd5\b/i },
  { id: 'G5', re: /\b(?:g|gee|ji)\s*(?:5|five)\b|\bg5\b/i },
  { id: 'C5', re: /\b(?:c|sea|see|si)\s*(?:5|five)\b|\bc5\b/i },
  { id: 'F5', re: /\b(?:f|ef)\s*(?:5|five)\b|\bf5\b/i },
  { id: 'B5', re: /\b(?:b|bee|bi)\s*(?:5|five)\b|\bb5\b/i },
  { id: 'Em', re: /\b(?:e|ee|he)\s*minor\b|\bem\b/i },
  { id: 'Am', re: /\b(?:a|ay|hey)\s*minor\b|\bam\b/i },
  { id: 'Dm', re: /\b(?:d|dee|di|the)\s*minor\b|\bdm\b/i },
  { id: 'Bm', re: /\b(?:b|bee|be|bi)\s*minor\b|\bbm\b/i },
  { id: 'G', re: /\b(?:g|gee|ji)\s*major\b|\b(?:sa|ng|yung|ang|to|chord|play|lipat|palit\w*|tugtog\w*|patugtug\w*)\s+(?:na\s+)?(?:g|gee|ji)\b/i },
  { id: 'C', re: /\b(?:c|sea|see|si)\s*major\b|\b(?:sa|ng|yung|ang|to|chord|play|lipat|palit\w*|tugtog\w*|patugtug\w*)\s+(?:na\s+)?(?:c|sea|see|si)\b/i },
  { id: 'D', re: /\b(?:d|dee|di)\s*major\b|\b(?:sa|ng|yung|ang|to|chord|play|lipat|palit\w*|tugtog\w*|patugtug\w*)\s+(?:na\s+)?(?:d|dee|di)\b/i },
  { id: 'E', re: /\b(?:e|ee)\s*major\b|\b(?:sa|ng|yung|ang|to|chord|play|lipat|palit\w*|tugtog\w*|patugtug\w*)\s+(?:na\s+)?(?:e|ee)\b/i },
  { id: 'A', re: /\b(?:a|ay)\s*major\b|\b(?:sa|ng|yung|ang|to|chord|play|lipat|palit\w*|tugtog\w*|patugtug\w*)\s+(?:na\s+)?(?:a|ay)\b/i },
  { id: 'F', re: /\b(?:f|ef)\s*major\b|\b(?:sa|ng|yung|ang|to|chord|play|lipat|palit\w*|tugtog\w*|patugtug\w*)\s+(?:na\s+)?(?:f|ef)\b/i },
];

/**
 * Layer 1 Local Natural Taglish / Filipino / English NLU.
 * Understands conversational sentences instantly with 0ms latency and zero API dependency.
 */
export function parseNaturalTaglishIntent(rawTranscript) {
  if (!rawTranscript) return null;
  const text = rawTranscript
    .toLowerCase()
    .replace(/[.,!?'"/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;

  // 1. Check if sentence mentions a specific chord
  let matchedChordId = null;
  for (const item of NATURAL_CHORD_EXTRACTORS) {
    if (item.re.test(text)) {
      matchedChordId = item.id;
      break;
    }
  }

  const wantsToPlaySound = /\b(play|strum|tugtog|tugtugin|patugtugin|patunugin|pakinggan|kalabit|kalabitin|hear|sound)\b/.test(text);
  const wantsToSwitchChord = /\b(lipat|ilipat|palit|palitan|change|switch|select|choose|pili|piliin|punta|gusto|gamit|gamitin|chord)\b/.test(text);

  if (matchedChordId) {
    if (wantsToPlaySound) {
      return {
        type: 'SELECT_AND_STRUM',
        chordId: matchedChordId,
        direction: /\b(up|pataas)\b/.test(text) ? 'up' : 'down',
        label: `Play ${matchedChordId}`,
        reply: `Playing chord ${matchedChordId}.`,
      };
    }
    if (wantsToSwitchChord || text.split(' ').length <= 3) {
      return {
        type: 'SELECT_CHORD',
        chordId: matchedChordId,
        label: `Chord ${matchedChordId}`,
      };
    }
  }

  // 2. Conversational Low Vision / Accessibility requests
  if (/\b(malabo|hindi ko makita|di ko makita|blind|low vision on|buksan.*low vision|i on.*low vision|lakihan.*text)\b/.test(text)) {
    return {
      type: 'SET_LOW_VISION',
      enabled: true,
      label: 'Low Vision ON',
      reply: 'Binuksan na ang Low Vision Mode.',
    };
  }
  if (/\b(patayin.*low vision|i off.*low vision|low vision off|alisin.*low vision|normal mode)\b/.test(text)) {
    return {
      type: 'SET_LOW_VISION',
      enabled: false,
      label: 'Low Vision OFF',
    };
  }

  // 3. Conversational Instrument switching
  if (/\b(electric|kuryente|rock|distort|pedal)\b/.test(text)) {
    return {
      type: 'SET_INSTRUMENT',
      instrumentId: 'electric',
      label: 'Electric guitar',
    };
  }
  if (/\b(acoustic|akustik|kahoy|normal na gitara)\b/.test(text)) {
    return {
      type: 'SET_INSTRUMENT',
      instrumentId: 'acoustic',
      label: 'Acoustic guitar',
    };
  }

  // 4. Conversational Volume & Tempo
  if (/\b(mas malakas|lakasan|taasan.*volume|hindi ko marinig|di ko marinig|hina ng tunog|louder|volume up)\b/.test(text)) {
    return { type: 'VOLUME_DELTA', delta: 0.15, label: 'Volume up' };
  }
  if (/\b(mas mahina|hinaan|babaan.*volume|masyadong malakas|ang lakas|quieter|softer|volume down)\b/.test(text)) {
    return { type: 'VOLUME_DELTA', delta: -0.15, label: 'Volume down' };
  }
  if (/\b(mas mabilis|bilisan|pabilisin|faster|speed up)\b/.test(text)) {
    return { type: 'TEMPO_DELTA', delta: 10, label: 'Tempo faster' };
  }
  if (/\b(mas mabagal|bagalan|pabagalin|slower|slow down)\b/.test(text)) {
    return { type: 'TEMPO_DELTA', delta: -10, label: 'Tempo slower' };
  }

  // 5. Conversational Chord Navigation
  if (/\b(susunod|sunod|kasunod|ibang chord|next|palit chord|lipat chord)\b/.test(text)) {
    return { type: 'NEXT_CHORD', label: 'Next chord' };
  }
  if (/\b(balik|bumalik|nakaraan|previous|prev|dating chord)\b/.test(text)) {
    return { type: 'PREV_CHORD', label: 'Previous chord' };
  }

  // 6. Conversational Strumming
  if (/\b(pataas|strum up|up strum)\b/.test(text)) {
    return { type: 'STRUM', direction: 'up', label: 'Strum up' };
  }
  if (wantsToPlaySound || /\b(pababa|isang strum)\b/.test(text)) {
    return { type: 'STRUM', direction: 'down', label: 'Strum down' };
  }

  // 7. Finger placement / current chord readout
  if (/\b(anong chord|ano.*chord|paano pindutin|saan.*daliri|anong daliri|ulitin|sabihin ulit|what chord|how to play|finger)\b/.test(text)) {
    return { type: 'REPEAT_STATUS', label: 'Read chord & tip' };
  }

  // 8. Start AR / Drill controls
  if (/\b(buksan.*ar|simulan.*ar|launch|start na|buksan.*gitara|open guitar)\b/.test(text)) {
    return { type: 'START_AR', label: 'Start AR' };
  }
  if (/\b(simulan.*drill|start.*drill|play.*drill|umpisahan.*lesson)\b/.test(text)) {
    return { type: 'PLAY_DRILL', label: 'Start drill' };
  }
  if (/\b(tigil|itigil|hinto|ihinto|stop|pause)\b/.test(text)) {
    return { type: 'PAUSE_DRILL', label: 'Pause drill' };
  }

  return null;
}

// ── Optional Client Key Helpers (for quick local testing if .env.local isn't set) ──

export function getSavedClientGeminiKey() {
  try {
    return localStorage.getItem(LOCAL_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveClientGeminiKey(key) {
  try {
    const trimmed = String(key || '').trim();
    if (trimmed) {
      localStorage.setItem(LOCAL_KEY_STORAGE, trimmed);
    } else {
      localStorage.removeItem(LOCAL_KEY_STORAGE);
    }
  } catch {
    /* ignore */
  }
}

export async function checkVoiceAIStatus() {
  const clientKey = getSavedClientGeminiKey();
  try {
    const res = await fetch('/api/voice-ai', { method: 'GET' });
    if (res.ok) {
      const data = await res.json();
      return {
        serverConfigured: Boolean(data?.configured),
        clientConfigured: Boolean(clientKey),
        ready: Boolean(data?.configured || clientKey),
        model: data?.model || 'gemini-2.5-flash',
      };
    }
  } catch {
    /* offline or static preview */
  }
  return {
    serverConfigured: false,
    clientConfigured: Boolean(clientKey),
    ready: Boolean(clientKey),
    model: 'gemini-2.5-flash',
  };
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      resolve(commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl);
    };
    reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Sends either a spoken text transcript OR a recorded audio Blob directly
 * to Gemini 2.5 Flash via `/api/voice-ai` and returns a structured ARmonize action.
 */
export async function askGeminiVoiceAI({ transcript = '', audioBlob = null, context = {} }) {
  const headers = { 'Content-Type': 'application/json' };
  const clientKey = getSavedClientGeminiKey();
  if (clientKey) {
    headers['x-gemini-api-key'] = clientKey;
  }

  let audioBase64 = '';
  let mimeType = 'audio/webm';
  if (audioBlob) {
    mimeType = (audioBlob.type || 'audio/webm').split(';')[0];
    audioBase64 = await blobToBase64(audioBlob);
  }

  const res = await fetch('/api/voice-ai', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      transcript,
      audioBase64,
      mimeType,
      context,
    }),
  });

  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid AI response' }));

  if (!data?.ok) {
    return {
      ok: false,
      needsApiKey: Boolean(data?.needsApiKey),
      invalidApiKey: Boolean(data?.invalidApiKey),
      error: data?.error || 'Gemini AI request failed.',
    };
  }

  const r = data.result || {};
  return {
    ok: true,
    transcript: r.transcript || transcript,
    command:
      r.action && r.action !== 'NONE'
        ? {
            type: r.action,
            chordId: r.chordId || undefined,
            direction: r.direction || undefined,
            instrumentId: r.instrumentId || undefined,
            delta: r.delta ?? undefined,
            bpm: r.bpm ?? undefined,
            enabled: r.enabled ?? undefined,
            reply: r.reply || undefined,
            label: r.reply || r.action.replace(/_/g, ' '),
            fromAI: true,
          }
        : null,
  };
}
