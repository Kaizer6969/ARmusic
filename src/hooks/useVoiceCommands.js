import { useState, useEffect, useRef, useCallback } from 'react';
import accessibilityAudio from '../services/accessibilityAudio.js';
import {
  parseNaturalTaglishIntent,
  askGeminiVoiceAI,
  checkVoiceAIStatus,
} from '../services/aiVoiceAssistant.js';

const SPEECH_RECOGNITION_CTOR =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition || null
    : null;

export function isVoiceRecognitionSupported() {
  return Boolean(SPEECH_RECOGNITION_CTOR);
}

// Multi-word / unambiguous chord phrases (safe to fire immediately on interim speech)
const CHORD_VOICE_ALIASES = [
  // 7th & Major 7th chords (checked before plain roots so "C major 7" doesn't match "C major")
  { id: 'Cmaj7', patterns: [/\b(?:c|sea|see|si)\s*major\s*(?:7|7th|seven|seventh)\b/, /\bcmaj7\b/] },
  { id: 'A7', patterns: [/\b(?:a|ay|hey)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b/, /\ba7\b/] },
  { id: 'D7', patterns: [/\b(?:d|dee|di)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b/, /\bd7\b/] },
  { id: 'E7', patterns: [/\b(?:e|ee)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b/, /\be7\b/] },
  { id: 'G7', patterns: [/\b(?:g|gee|ji)\s*(?:dominant\s*)?(?:7|7th|seven|seventh)\b/, /\bg7\b/] },

  // Power chords
  { id: 'E5', patterns: [/\b(?:e|ee)\s*(?:5|five)\b(?:\s*power)?/, /\be5\b/] },
  { id: 'A5', patterns: [/\b(?:a|ay)\s*(?:5|five)\b(?:\s*power)?/, /\ba5\b/] },
  { id: 'D5', patterns: [/\b(?:d|dee|di)\s*(?:5|five)\b(?:\s*power)?/, /\bd5\b/] },
  { id: 'G5', patterns: [/\b(?:g|gee|ji)\s*(?:5|five)\b(?:\s*power)?/, /\bg5\b/] },
  { id: 'C5', patterns: [/\b(?:c|sea|see|si)\s*(?:5|five)\b(?:\s*power)?/, /\bc5\b/] },
  { id: 'F5', patterns: [/\b(?:f|ef)\s*(?:5|five)\b(?:\s*power)?/, /\bf5\b/] },
  { id: 'B5', patterns: [/\b(?:b|bee|bi)\s*(?:5|five)\b(?:\s*power)?/, /\bb5\b/] },

  // Minor chords (including common speech-to-text homophones)
  { id: 'Em', patterns: [/\b(?:e|ee|he)\s*minor\b/, /\b(?:chord|play|select)\s+em\b/, /^em$/] },
  { id: 'Am', patterns: [/\b(?:a|ay|hey)\s*minor\b/, /\b(?:chord|play|select)\s+am\b/, /^am$/] },
  { id: 'Dm', patterns: [/\b(?:d|dee|di|the)\s*minor\b/, /\b(?:chord|play|select)\s+dm\b/, /^dm$/] },
  { id: 'Bm', patterns: [/\b(?:b|bee|be|bi)\s*minor\b/, /\b(?:chord|play|select)\s+bm\b/, /^bm$/] },

  // Major chords (explicit "major" or preceded by "chord / play / select / letter")
  { id: 'G', patterns: [/\b(?:g|gee|ji)\s*major\b/, /\b(?:chord|play|select|letter)\s+(?:g|gee|ji)\b/] },
  { id: 'C', patterns: [/\b(?:c|sea|see|si)\s*major\b/, /\b(?:chord|play|select|letter)\s+(?:c|sea|see|si)\b/] },
  { id: 'D', patterns: [/\b(?:d|dee|di)\s*major\b/, /\b(?:chord|play|select|letter)\s+(?:d|dee|di)\b/] },
  { id: 'E', patterns: [/\b(?:e|ee)\s*major\b/, /\b(?:chord|play|select|letter)\s+(?:e|ee)\b/] },
  { id: 'A', patterns: [/\b(?:a|ay)\s*major\b/, /\b(?:chord|play|select|letter)\s+(?:a|ay)\b/] },
  { id: 'F', patterns: [/\b(?:f|ef)\s*major\b/, /\b(?:chord|play|select|letter)\s+(?:f|ef)\b/] },
];

// Bare single-word chord utterances (e.g. user simply says "G", "C", "D", "F")
const BARE_SINGLE_CHORDS = [
  { id: 'G', pattern: /^(?:g|gee|ji)$/ },
  { id: 'C', pattern: /^(?:c|sea|see|si)$/ },
  { id: 'D', pattern: /^(?:d|dee|di)$/ },
  { id: 'E', pattern: /^(?:e|ee)$/ },
  { id: 'A', pattern: /^(?:a|ay)$/ },
  { id: 'F', pattern: /^(?:f|ef)$/ },
];

/**
 * Pure parser that converts a spoken transcript (English, Taglish/Filipino,
 * plus common Google Speech isolated-word homophones like "strong"/"drum" for "strum")
 * into a structured ARmonize command object, or `null` if unrecognized.
 */
export function parseVoiceCommand(rawTranscript) {
  if (!rawTranscript) return null;
  const text = rawTranscript
    .toLowerCase()
    .replace(/[.,!?'"/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;

  // 0. Launch / Start AR Simulator (works from Landing Page & Welcome overlay)
  if (/\b(launch\s*ar|start\s*ar|open\s*ar|start\s*simulator|simulan|umpisahan)\b/.test(text)) {
    return { type: 'START_AR', label: 'Start AR' };
  }

  // 1. Chord navigation (includes common homophone "necks" for isolated "next")
  if (/\b(next\s*chord|next|necks|susunod|sunod|kasunod)\b/.test(text)) {
    return { type: 'NEXT_CHORD', label: 'Next chord' };
  }
  if (/\b(previous\s*chord|prev\s*chord|previous|back\s*chord|go\s*back|balik|nakaraan)\b/.test(text)) {
    return { type: 'PREV_CHORD', label: 'Previous chord' };
  }

  // 2. Conversational Filipino / Taglish / English NLU (handles "patugtugin mo yung G major", "malabo mata ko", etc.)
  const naturalMatch = parseNaturalTaglishIntent(text);
  if (naturalMatch) {
    return naturalMatch;
  }

  // 3. Specific chord selection (e.g. "G major", "E minor", "C major 7", "G5")
  for (const entry of CHORD_VOICE_ALIASES) {
    if (entry.patterns.some((re) => re.test(text))) {
      return { type: 'SELECT_CHORD', chordId: entry.id, label: `Chord ${entry.id}` };
    }
  }

  // 3. Strumming (includes isolated-word homophones "strums", "strumming", "strung", "strong", "storm", "drum", "tram")
  if (/\b(strum\s*up|up\s*strum|pataas)\b/.test(text)) {
    return { type: 'STRUM', direction: 'up', label: 'Strum up' };
  }
  if (
    /\b(strum\s*down|down\s*strum|strum|strums|strumming|strung|play\s*chord|tugtog|kalabit|pababa)\b/.test(text) ||
    /^(?:strong|storm|drum|tram|stream)$/.test(text)
  ) {
    return { type: 'STRUM', direction: 'down', label: 'Strum down' };
  }

  // 4. Drill transport & tempo
  if (/\b(start\s*drill|play\s*drill|start\s*lesson|resume)\b/.test(text)) {
    return { type: 'PLAY_DRILL', label: 'Start drill' };
  }
  if (/\b(pause\s*drill|stop\s*drill|pause|stop|tigil|hinto)\b/.test(text)) {
    return { type: 'PAUSE_DRILL', label: 'Pause drill' };
  }
  if (/\b(faster|speed\s*up|bilisan)\b/.test(text)) {
    return { type: 'TEMPO_DELTA', delta: 10, label: 'Tempo faster' };
  }
  if (/\b(slower|slow\s*down|bagalan)\b/.test(text)) {
    return { type: 'TEMPO_DELTA', delta: -10, label: 'Tempo slower' };
  }

  // 5. Instruments
  if (/\b(electric|electric\s*guitar|rock\s*guitar)\b/.test(text)) {
    return { type: 'SET_INSTRUMENT', instrumentId: 'electric', label: 'Electric guitar' };
  }
  if (/\b(acoustic|acoustic\s*guitar)\b/.test(text)) {
    return { type: 'SET_INSTRUMENT', instrumentId: 'acoustic', label: 'Acoustic guitar' };
  }

  // 6. Volume
  if (/\b(louder|volume\s*up|lakasan)\b/.test(text)) {
    return { type: 'VOLUME_DELTA', delta: 0.15, label: 'Volume up' };
  }
  if (/\b(quieter|softer|volume\s*down|hinaan)\b/.test(text)) {
    return { type: 'VOLUME_DELTA', delta: -0.15, label: 'Volume down' };
  }

  // 7. Accessibility & Readout
  if (/\b(low\s*vision\s*on|enable\s*low\s*vision)\b/.test(text)) {
    return { type: 'SET_LOW_VISION', enabled: true, label: 'Low Vision ON' };
  }
  if (/\b(low\s*vision\s*off|disable\s*low\s*vision)\b/.test(text)) {
    return { type: 'SET_LOW_VISION', enabled: false, label: 'Low Vision OFF' };
  }
  if (/\b(repeat|what\s*chord|current\s*chord|read\s*chord|ulitin|anong\s*chord)\b/.test(text)) {
    return { type: 'REPEAT_STATUS', label: 'Repeat chord' };
  }
  if (/\b(voice\s*commands|help|tulong)\b/.test(text)) {
    return { type: 'HELP', label: 'Voice help' };
  }

  // 9. Bare single-letter chord name (e.g. "G", "C", "D", "F")
  for (const bare of BARE_SINGLE_CHORDS) {
    if (bare.pattern.test(text)) {
      return {
        type: 'SELECT_CHORD',
        chordId: bare.id,
        label: `Chord ${bare.id}`,
        deferIfInterim: true,
      };
    }
  }

  return null;
}

function isLikelySelfEcho(transcript) {
  const info = accessibilityAudio.getLastSpokenInfo();
  if (!info.isActivelySpeaking || !info.text) return false;
  const clean = transcript.toLowerCase().trim();
  if (!clean || clean.length < 3) return false;
  return info.text.includes(clean);
}

/**
 * Hands-Free Voice Command Hook:
 * 1. Primary Mode ('speech'): Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
 *    - StrictMode-safe 100ms startup debounce (prevents double-mount abort/start IPC race)
 *    - Explicit `getUserMedia({ audio: true })` mic permission prime & hardware check
 *    - `en-PH` -> `en-US` automatic fallback
 *    - Accurate `network` error detection (catches Brave / Electron / offline immediately instead of looping)
 * 2. Fallback Mode ('pulse'): 100% Offline Local Web Audio Voice/Clap Trigger
 *    - Works in ANY browser (Brave, Firefox, Electron, Chrome, offline Wi-Fi!)
 *    - 1 voice burst / clap = Strum Down | 2 quick bursts / claps = Next Chord
 */
export function useVoiceCommands({ enabled = false, onCommand, appContext = null }) {
  const isSupported = Boolean(SPEECH_RECOGNITION_CTOR);
  const [mode, setMode] = useState('speech'); // 'speech' | 'ai-auto' | 'pulse'
  const [isListening, setIsListening] = useState(false);
  const [isHearing, setIsHearing] = useState(false);
  const [micLevel, setMicLevel] = useState(0); // 0..1 live meter in offline pulse mode
  const [lastTranscript, setLastTranscript] = useState('');
  const [lastCommandLabel, setLastCommandLabel] = useState('');
  const [error, setError] = useState(null);
  const [canUsePulseFallback, setCanUsePulseFallback] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  // Multimodal Gemini AI state (works for both unrecognized transcripts AND direct audio recording)
  const [aiStatus, setAiStatus] = useState({
    serverConfigured: false,
    clientConfigured: false,
    ready: false,
    model: 'gemini-2.5-flash',
  });
  const [isAIRecording, setIsAIRecording] = useState(false);
  const [isAIThinking, setIsAIThinking] = useState(false);
  const [aiMessage, setAiMessage] = useState('');

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const aiAutoStopTimerRef = useRef(null);
  const aiMessageTimerRef = useRef(null);
  const onCommandRef = useRef(onCommand);
  const appContextRef = useRef(appContext);
  const aiStatusRef = useRef(aiStatus);
  const aiPendingRef = useRef(false);
  const enabledRef = useRef(enabled);
  const langRef = useRef('en-PH');
  const micPrimedRef = useRef(false);
  const mountTimerRef = useRef(null);
  const restartTimerRef = useRef(null);
  const deferredTimerRef = useRef(null);
  const hearingTimerRef = useRef(null);
  const feedbackTimerRef = useRef(null);
  const lastExecRef = useRef({ key: '', time: 0 });
  const consumedResultIdxRef = useRef(-1);
  const fatalErrorRef = useRef(false);
  const networkFailCountRef = useRef(0);

  onCommandRef.current = onCommand;
  appContextRef.current = appContext;
  aiStatusRef.current = aiStatus;
  enabledRef.current = enabled;

  const refreshAIStatus = useCallback(async () => {
    const status = await checkVoiceAIStatus();
    setAiStatus(status);
    return status;
  }, []);

  useEffect(() => {
    refreshAIStatus();
  }, [refreshAIStatus]);

  const showCommandBadge = useCallback((label) => {
    setLastCommandLabel(label);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setLastCommandLabel('');
    }, 3200);
  }, []);

  const showAIMessageBanner = useCallback((msg) => {
    setAiMessage(msg);
    if (aiMessageTimerRef.current) clearTimeout(aiMessageTimerRef.current);
    aiMessageTimerRef.current = setTimeout(() => {
      setAiMessage('');
    }, 5500);
  }, []);

  const pulseHearingIndicator = useCallback(() => {
    setIsHearing(true);
    if (hearingTimerRef.current) clearTimeout(hearingTimerRef.current);
    hearingTimerRef.current = setTimeout(() => {
      setIsHearing(false);
    }, 900);
  }, []);

  const stopRecognition = useCallback(() => {
    if (mountTimerRef.current) {
      clearTimeout(mountTimerRef.current);
      mountTimerRef.current = null;
    }
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (deferredTimerRef.current) {
      clearTimeout(deferredTimerRef.current);
      deferredTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        const active = recognitionRef.current;
        recognitionRef.current = null;
        active.onstart = null;
        active.onaudiostart = null;
        active.onsoundstart = null;
        active.onspeechstart = null;
        active.onresult = null;
        active.onerror = null;
        active.onend = null;
        active.stop();
      } catch {
        /* ignore */
      }
    }
    setIsListening(false);
    setIsHearing(false);
  }, []);

  // Auto-select Hands-Free Gemini AI Audio mode whenever Gemini is ready and enabled
  // (works natively in Brave, Firefox, Chrome, Edge, Safari with Tagalog/Taglish understanding!)
  useEffect(() => {
    if (!enabled) return;
    if (aiStatus.ready && mode !== 'ai-auto') {
      stopRecognition();
      fatalErrorRef.current = false;
      setError(null);
      setMode('ai-auto');
    }
  }, [enabled, aiStatus.ready, mode, stopRecognition]);

  const retry = useCallback(() => {
    fatalErrorRef.current = false;
    networkFailCountRef.current = 0;
    setError(null);
    setMode(aiStatusRef.current.ready ? 'ai-auto' : 'speech');
    setRetryNonce((n) => n + 1);
  }, []);

  const enablePulseFallback = useCallback(() => {
    stopRecognition();
    fatalErrorRef.current = false;
    setError(null);
    setMode('pulse');
  }, [stopRecognition]);

  // ── Direct Audio -> Gemini 2.5 Flash ("Ask AI" Tap-to-Talk Recorder) ───────
  // Works in ANY browser (Chrome, Edge, Brave, Firefox, Safari, Mobile) and hears
  // Filipino, Taglish, and English natively without relying on browser Web Speech!
  const stopAIRecording = useCallback(() => {
    if (aiAutoStopTimerRef.current) {
      clearTimeout(aiAutoStopTimerRef.current);
      aiAutoStopTimerRef.current = null;
    }
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== 'inactive') {
      try {
        mr.stop();
      } catch {
        /* ignore */
      }
    }
  }, []);

  const toggleAIRecording = useCallback(async () => {
    if (isAIRecording) {
      stopAIRecording();
      return;
    }
    if (isAIThinking) return;

    const status = await refreshAIStatus();
    if (!status.ready) {
      setError(
        'Para sa Gemini Voice AI (Direct Audio), maglagay muna ng libreng GEMINI_API_KEY sa Settings → Voice AI o sa .env.local.'
      );
      accessibilityAudio.speak(
        'Please add a Gemini API key in Settings to use direct AI voice.',
        { priority: 'high', force: true }
      );
      return;
    }

    if (!navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Hindi suportado ang audio recording sa browser na ito.');
      return;
    }

    // Pause continuous Web Speech briefly while MediaRecorder owns the microphone
    stopRecognition();
    setError(null);
    setAiMessage('');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });

      const preferredMime =
        typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm')
            ? 'audio/webm'
            : typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/mp4')
              ? 'audio/mp4'
              : '';

      const recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
      const chunks = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        setIsAIRecording(false);
        if (aiAutoStopTimerRef.current) {
          clearTimeout(aiAutoStopTimerRef.current);
          aiAutoStopTimerRef.current = null;
        }

        if (!chunks.length) return;
        const audioBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (audioBlob.size < 400) return;

        setIsAIThinking(true);
        try {
          const res = await askGeminiVoiceAI({
            audioBlob,
            context: appContextRef.current || {},
          });
          if (!res.ok) {
            setError(
              res.needsApiKey
                ? 'Maglagay ng GEMINI_API_KEY sa Settings → Voice AI o sa .env.local.'
                : res.invalidApiKey
                  ? 'Invalid ang Gemini API Key. Paki-check sa Settings → Voice AI.'
                  : res.error || 'Hindi nakasagot ang Gemini AI.'
            );
          } else {
            if (res.transcript) setLastTranscript(res.transcript);
            if (res.command) {
              showCommandBadge(`AI: ${res.command.label}`);
              if (res.command.reply) showAIMessageBanner(res.command.reply);
              if (onCommandRef.current) {
                onCommandRef.current(res.command, res.transcript || '');
              }
            } else {
              showAIMessageBanner('Walang naintindihang utos sa audio. Subukan ulit.');
            }
          }
        } catch (err) {
          setError(`AI Voice error: ${err?.message || 'Network error'}`);
        } finally {
          setIsAIThinking(false);
          if (enabledRef.current) {
            setRetryNonce((n) => n + 1);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsAIRecording(true);
      accessibilityAudio.vibrate('tap', true);

      // Auto-stop after 6 seconds so user never gets stuck recording
      aiAutoStopTimerRef.current = setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 6000);
    } catch (err) {
      setIsAIRecording(false);
      setError(
        err?.name === 'NotAllowedError'
          ? 'Naka-block ang Microphone. I-Allow ang Microphone sa address bar.'
          : `Hindi mabuksan ang microphone (${err?.message || 'Error'}).`
      );
    }
  }, [isAIRecording, isAIThinking, refreshAIStatus, stopAIRecording, stopRecognition, showCommandBadge, showAIMessageBanner]);

  // Reset back to primary mode when user turns voice commands completely off
  useEffect(() => {
    if (!enabled) {
      setMode(aiStatusRef.current.ready ? 'ai-auto' : 'speech');
      setMicLevel(0);
      setCanUsePulseFallback(false);
    }
  }, [enabled]);

  // ── MODE A0: Hands-Free Auto-VAD Gemini 2.5 Flash Voice AI ('ai-auto') ─────
  // Works 100% natively in Brave, Chrome, Edge, Firefox & Mobile!
  // Keeps mic live with a real-time green volume bar, auto-records when you speak,
  // auto-sends after 1s of silence, and executes natural Tagalog/Taglish/English commands!
  useEffect(() => {
    if (!enabled || mode !== 'ai-auto') {
      return undefined;
    }

    if (!navigator?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Hindi suportado ang microphone recording sa browser na ito.');
      return undefined;
    }

    let isMounted = true;
    let stream = null;
    let audioCtx = null;
    let rafId = null;
    let activeRecorder = null;
    let speechStartedAt = 0;
    let lastLoudAt = 0;
    let isCapturingUtterance = false;
    let inFlightAI = false;
    let ttsCooldownUntil = 0;

    const preferredMime =
      typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

    const startAutoVAD = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.5;
        source.connect(analyser);

        const data = new Uint8Array(analyser.fftSize);
        setIsListening(true);
        setError(null);

        const finishUtterance = () => {
          if (!isCapturingUtterance) return;
          isCapturingUtterance = false;
          setIsAIRecording(false);
          if (activeRecorder && activeRecorder.state !== 'inactive') {
            try {
              activeRecorder.stop();
            } catch {
              /* ignore */
            }
          }
        };

        const beginUtterance = (now) => {
          if (isCapturingUtterance || inFlightAI || !stream) return;
          try {
            const rec = preferredMime
              ? new MediaRecorder(stream, { mimeType: preferredMime })
              : new MediaRecorder(stream);
            const chunks = [];

            rec.ondataavailable = (ev) => {
              if (ev.data && ev.data.size > 0) chunks.push(ev.data);
            };

            rec.onstop = async () => {
              const durationMs = performance.now() - speechStartedAt;
              if (!isMounted || !chunks.length || durationMs < 350) return;

              const audioBlob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
              if (audioBlob.size < 600) return;

              inFlightAI = true;
              setIsAIThinking(true);
              try {
                const res = await askGeminiVoiceAI({
                  audioBlob,
                  context: appContextRef.current || {},
                });
                if (!isMounted) return;
                if (!res.ok) {
                  if (res.invalidApiKey) {
                    setError('Invalid ang Gemini API Key. Paki-check sa Settings → Gemini Voice AI.');
                  } else if (res.needsApiKey) {
                    setError('Maglagay ng GEMINI_API_KEY sa Settings → Gemini Voice AI.');
                  }
                } else {
                  if (res.transcript) setLastTranscript(res.transcript);
                  if (res.command) {
                    showCommandBadge(`AI: ${res.command.label}`);
                    if (res.command.reply) showAIMessageBanner(res.command.reply);
                    if (onCommandRef.current) {
                      onCommandRef.current(res.command, res.transcript || '');
                    }
                  }
                }
              } catch {
                /* keep hands-free listener running smoothly */
              } finally {
                inFlightAI = false;
                ttsCooldownUntil = performance.now() + 600;
                if (isMounted) setIsAIThinking(false);
              }
            };

            activeRecorder = rec;
            isCapturingUtterance = true;
            speechStartedAt = now;
            lastLoudAt = now;
            setIsAIRecording(true);
            rec.start();
          } catch {
            isCapturingUtterance = false;
            setIsAIRecording(false);
          }
        };

        const sample = () => {
          if (!isMounted) return;
          analyser.getByteTimeDomainData(data);

          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const level = Math.min(1, rms * 5.2);
          setMicLevel(level);

          const now = performance.now();
          const ttsActive = accessibilityAudio.getLastSpokenInfo().isActivelySpeaking;
          if (ttsActive) {
            ttsCooldownUntil = now + 450;
          }

          const VOICE_START_RMS = 0.042;
          const VOICE_KEEP_RMS = 0.026;
          const SILENCE_END_MS = 1050;
          const MAX_UTTERANCE_MS = 5500;

          if (!ttsActive && now >= ttsCooldownUntil && !inFlightAI) {
            if (!isCapturingUtterance && rms >= VOICE_START_RMS) {
              pulseHearingIndicator();
              beginUtterance(now);
            } else if (isCapturingUtterance) {
              if (rms >= VOICE_KEEP_RMS) {
                lastLoudAt = now;
                pulseHearingIndicator();
              }
              if (now - lastLoudAt >= SILENCE_END_MS || now - speechStartedAt >= MAX_UTTERANCE_MS) {
                finishUtterance();
              }
            }
          } else if (isCapturingUtterance && ttsActive) {
            finishUtterance();
          }

          rafId = requestAnimationFrame(sample);
        };

        rafId = requestAnimationFrame(sample);
      } catch (err) {
        if (!isMounted) return;
        setIsListening(false);
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setError(
            'Naka-block ang Microphone sa browser o Windows. I-click ang Lock icon sa address bar (Allow Microphone) at i-check ang Windows Settings → Privacy → Microphone.'
          );
        } else if (err?.name === 'NotFoundError') {
          setError('Walang nakakonektang microphone sa PC/phone mo.');
        } else {
          setError(`Hindi mabuksan ang microphone (${err?.message || 'Error'}).`);
        }
      }
    };

    startAutoVAD();

    return () => {
      isMounted = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (activeRecorder && activeRecorder.state !== 'inactive') {
        try {
          activeRecorder.stop();
        } catch {
          /* ignore */
        }
      }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
      setIsListening(false);
      setIsAIRecording(false);
      setMicLevel(0);
    };
  }, [enabled, mode, retryNonce, pulseHearingIndicator, showCommandBadge, showAIMessageBanner]);

  // ── MODE A: Primary Web Speech Recognition ('speech') ─────────────────────
  useEffect(() => {
    if (!enabled || mode !== 'speech') {
      stopRecognition();
      if (!enabled) setError(null);
      return undefined;
    }

    const hasLocalAudio = Boolean(navigator?.mediaDevices?.getUserMedia);

    if (!isSupported) {
      stopRecognition();
      setCanUsePulseFallback(hasLocalAudio);
      setError(
        'Hindi suportado ng browser na ito ang Web Speech API (hal. Firefox). Buksan sa Google Chrome / Microsoft Edge, o i-click ang "Offline Voice/Clap Mode" sa kanan.'
      );
      return undefined;
    }

    fatalErrorRef.current = false;
    networkFailCountRef.current = 0;
    let isMounted = true;

    const executeMatched = (matched, rawText, resultIndex) => {
      if (!isMounted || !matched) return;
      const now = performance.now();
      const dedupeKey = `${matched.type}:${matched.chordId || matched.direction || matched.instrumentId || matched.delta || ''}`;
      if (dedupeKey === lastExecRef.current.key && now - lastExecRef.current.time < 850) {
        return;
      }

      consumedResultIdxRef.current = resultIndex;
      lastExecRef.current = { key: dedupeKey, time: now };
      showCommandBadge(matched.label);

      if (onCommandRef.current) {
        onCommandRef.current(matched, rawText);
      }
    };

    const primeMicrophoneOnce = async () => {
      if (micPrimedRef.current) return true;
      if (!navigator?.mediaDevices?.getUserMedia) return true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // Immediately release hardware mic tracks so SpeechRecognition owns the mic cleanly
        stream.getTracks().forEach((t) => t.stop());
        micPrimedRef.current = true;
        return true;
      } catch (err) {
        if (!isMounted) return false;
        fatalErrorRef.current = true;
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setError(
            'Naka-block ang Microphone permission. I-click ang Lock / Site Settings icon sa kaliwa ng URL address bar at piliin ang "Allow" sa Microphone.'
          );
        } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
          setError('Walang nakakonektang microphone sa device mo.');
        } else {
          setError(`Hindi mabuksan ang microphone (${err?.name || 'Error'}). I-check kung ginagamit ito ng ibang app.`);
        }
        setIsListening(false);
        return false;
      }
    };

    const startRecognition = () => {
      if (!isMounted || !enabledRef.current || fatalErrorRef.current) return;
      stopRecognition();

      try {
        const rec = new SPEECH_RECOGNITION_CTOR();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = langRef.current || 'en-PH';
        rec.maxAlternatives = 3;
        consumedResultIdxRef.current = -1;

        rec.onstart = () => {
          if (!isMounted) return;
          // NOTE: Do NOT reset networkFailCountRef here — Chromium fires onstart locally
          // BEFORE connecting to the cloud speech socket! Only reset inside onresult.
          setIsListening(true);
          setError(null);
        };

        rec.onsoundstart = () => {
          if (!isMounted) return;
          pulseHearingIndicator();
        };

        rec.onspeechstart = () => {
          if (!isMounted) return;
          pulseHearingIndicator();
        };

        rec.onresult = (event) => {
          if (!isMounted) return;
          // Confirmed cloud speech transcript arrived — clear network failure counter
          networkFailCountRef.current = 0;
          pulseHearingIndicator();

          for (let i = event.resultIndex; i < event.results.length; i++) {
            const result = event.results[i];
            const isFinal = result.isFinal;

            if (i <= consumedResultIdxRef.current) {
              continue;
            }

            let matched = null;
            let rawText = result[0]?.transcript?.trim() || '';

            for (let a = 0; a < result.length; a++) {
              const altText = result[a]?.transcript?.trim() || '';
              if (!altText) continue;
              if (isLikelySelfEcho(altText)) continue;

              const words = altText.split(/\s+/);
              const tailSlice = words.length > 4 ? words.slice(-4).join(' ') : altText;
              const LastTwo = words.length > 2 ? words.slice(-2).join(' ') : altText;
              const LastOne = words[words.length - 1] || altText;
              const parsed =
                parseVoiceCommand(LastTwo) ||
                parseVoiceCommand(tailSlice) ||
                parseVoiceCommand(LastOne) ||
                parseVoiceCommand(altText);
              if (parsed) {
                matched = parsed;
                rawText = tailSlice;
                break;
              }
            }

            if (rawText && !isLikelySelfEcho(rawText)) {
              setLastTranscript(rawText);
            }

            if (deferredTimerRef.current) {
              clearTimeout(deferredTimerRef.current);
              deferredTimerRef.current = null;
            }

            if (!matched) {
              // Layer 2 AI Fallback: if final speech wasn't matched locally and Gemini AI is ready,
              // let Gemini 2.5 Flash interpret the natural Filipino/Taglish/English sentence!
              if (isFinal && rawText && rawText.length >= 3 && aiStatusRef.current.ready && !aiPendingRef.current) {
                consumedResultIdxRef.current = i;
                aiPendingRef.current = true;
                setIsAIThinking(true);
                askGeminiVoiceAI({
                  transcript: rawText,
                  context: appContextRef.current || {},
                })
                  .then((res) => {
                    if (!isMounted) return;
                    if (res.ok && res.command) {
                      showCommandBadge(`AI: ${res.command.label}`);
                      if (res.command.reply) showAIMessageBanner(res.command.reply);
                      if (onCommandRef.current) {
                        onCommandRef.current(res.command, rawText);
                      }
                    }
                  })
                  .catch(() => {
                    /* keep continuous listening silent on transient AI hiccups */
                  })
                  .finally(() => {
                    aiPendingRef.current = false;
                    if (isMounted) setIsAIThinking(false);
                  });
              }
              continue;
            }

            if (!isFinal && matched.deferIfInterim) {
              const capturedMatch = matched;
              const capturedRaw = rawText;
              const capturedIdx = i;
              deferredTimerRef.current = setTimeout(() => {
                if (isMounted && consumedResultIdxRef.current < capturedIdx) {
                  executeMatched(capturedMatch, capturedRaw, capturedIdx);
                }
              }, 380);
            } else {
              executeMatched(matched, rawText, i);
            }
          }
        };

        rec.onerror = (event) => {
          if (!isMounted) return;
          const code = event?.error || 'unknown';

          if (code === 'language-not-supported' && langRef.current !== 'en-US') {
            langRef.current = 'en-US';
            return; // onend will immediately restart with en-US
          }

          if (code === 'not-allowed' || code === 'service-not-allowed') {
            fatalErrorRef.current = true;
            setCanUsePulseFallback(hasLocalAudio && code === 'service-not-allowed');
            setError(
              code === 'service-not-allowed'
                ? 'Blocked ng browser ang Speech Recognition service (hal. Embedded Preview / Electron / Brave). Buksan sa Google Chrome o Microsoft Edge, o gamitin ang Offline Voice/Clap Mode.'
                : 'Naka-block ang Microphone. I-click ang Lock icon sa address bar at i-Allow ang Microphone.'
            );
            setIsListening(false);
            return;
          }

          if (code === 'audio-capture') {
            fatalErrorRef.current = true;
            setError('Walang ma-detect na microphone, o ginagamit ito ng ibang app.');
            setIsListening(false);
            return;
          }

          if (code === 'network') {
            networkFailCountRef.current += 1;
            if (networkFailCountRef.current >= 1) {
              fatalErrorRef.current = true;
              setCanUsePulseFallback(hasLocalAudio);
              setError(
                'Blocked o offline ang Google Web Speech service sa browser na ito (madalas sa Brave, Embedded Preview, o walang internet). Buksan sa Google Chrome / Microsoft Edge, o gamitin ang "Offline Voice/Clap Mode".'
              );
              setIsListening(false);
            }
          }
        };

        rec.onend = () => {
          if (!isMounted) return;
          setIsListening(false);
          if (enabledRef.current && !fatalErrorRef.current) {
            restartTimerRef.current = setTimeout(() => {
              if (isMounted && enabledRef.current && !fatalErrorRef.current) {
                startRecognition();
              }
            }, 350);
          }
        };

        recognitionRef.current = rec;
        rec.start();
      } catch (err) {
        setIsListening(false);
        setCanUsePulseFallback(hasLocalAudio);
        setError(`Hindi ma-start ang Speech Recognition (${err?.message || 'Browser Error'}).`);
      }
    };

    // 100ms debounce avoids React 18 <StrictMode> double-mount abort/start IPC collision
    mountTimerRef.current = setTimeout(async () => {
      if (!isMounted || !enabledRef.current) return;
      const ok = await primeMicrophoneOnce();
      if (ok && isMounted && enabledRef.current) {
        startRecognition();
      }
    }, 100);

    return () => {
      isMounted = false;
      stopRecognition();
    };
  }, [enabled, mode, isSupported, retryNonce, stopRecognition, pulseHearingIndicator, showCommandBadge]);

  // ── MODE B: 100% Offline Local Web Audio Voice/Clap Pulse Trigger ('pulse') ─
  // Works in Brave, Firefox, Electron, Chrome & Offline Classrooms!
  // 1 voice burst / clap = Strum Down | 2 quick bursts within 520ms = Next Chord
  useEffect(() => {
    if (!enabled || mode !== 'pulse') {
      setMicLevel(0);
      return undefined;
    }

    let isMounted = true;
    let audioCtx = null;
    let stream = null;
    let rafId = null;
    let singlePulseTimer = null;
    let pulseCount = 0;
    let lastTriggerAt = 0;
    let wasAboveThreshold = false;

    const startOfflinePulseListener = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (!isMounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.45;
        source.connect(analyser);

        const data = new Uint8Array(analyser.fftSize);
        setIsListening(true);
        setError(null);
        setLastTranscript('1 boses/clap = Strum • 2 mabilis = Next Chord');

        const sample = () => {
          if (!isMounted) return;
          analyser.getByteTimeDomainData(data);

          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const level = Math.min(1, rms * 4.5);
          setMicLevel(level);

          const now = performance.now();
          const speakingTts = accessibilityAudio.getLastSpokenInfo().isActivelySpeaking;
          const THRESHOLD_HIGH = 0.14;
          const THRESHOLD_LOW = 0.07;

          if (!speakingTts && rms >= THRESHOLD_HIGH && !wasAboveThreshold && now - lastTriggerAt > 210) {
            wasAboveThreshold = true;
            lastTriggerAt = now;
            pulseCount += 1;
            pulseHearingIndicator();

            if (singlePulseTimer) clearTimeout(singlePulseTimer);

            if (pulseCount >= 2) {
              pulseCount = 0;
              showCommandBadge('Next chord (2× Pulse)');
              if (onCommandRef.current) {
                onCommandRef.current({ type: 'NEXT_CHORD', label: 'Next chord' }, '2x pulse');
              }
            } else {
              singlePulseTimer = setTimeout(() => {
                if (!isMounted) return;
                if (pulseCount === 1) {
                  pulseCount = 0;
                  showCommandBadge('Strum (Voice Pulse)');
                  if (onCommandRef.current) {
                    onCommandRef.current({ type: 'STRUM', direction: 'down', label: 'Strum down' }, '1x pulse');
                  }
                }
              }, 360);
            }
          } else if (rms < THRESHOLD_LOW) {
            wasAboveThreshold = false;
          }

          rafId = requestAnimationFrame(sample);
        };

        rafId = requestAnimationFrame(sample);
      } catch (err) {
        if (!isMounted) return;
        setIsListening(false);
        setError(
          err?.name === 'NotAllowedError'
            ? 'Naka-block ang Microphone. I-Allow ang Microphone sa address bar.'
            : `Hindi mabuksan ang microphone (${err?.message || 'Error'}).`
        );
      }
    };

    startOfflinePulseListener();

    return () => {
      isMounted = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (singlePulseTimer) clearTimeout(singlePulseTimer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      setIsListening(false);
      setMicLevel(0);
    };
  }, [enabled, mode, pulseHearingIndicator, showCommandBadge]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
      if (hearingTimerRef.current) clearTimeout(hearingTimerRef.current);
      if (aiAutoStopTimerRef.current) clearTimeout(aiAutoStopTimerRef.current);
      if (aiMessageTimerRef.current) clearTimeout(aiMessageTimerRef.current);
      stopAIRecording();
    };
  }, [stopAIRecording]);

  return {
    isSupported,
    mode,
    isListening,
    isHearing,
    micLevel,
    lastTranscript,
    lastCommandLabel,
    error,
    canUsePulseFallback,
    enablePulseFallback,
    retry,
    aiStatus,
    refreshAIStatus,
    isAIRecording,
    isAIThinking,
    aiMessage,
    toggleAIRecording,
    stopAIRecording,
  };
}

export default useVoiceCommands;
