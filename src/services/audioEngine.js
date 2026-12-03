import * as Tone from 'tone';

// ─── Tuning Presets ────────────────────────────────────────────────────────────
const TUNING_PRESETS = {
  standard:     ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
  dropD:        ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'],
  openG:        ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'],
  halfStepDown: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'],
};

const BASS_TUNING_STANDARD = ['E1', 'A1', 'D2', 'G2'];

// Optional real-instrument samples live in public/samples/ and are served at /samples/.
// public/samples/manifest.json lists which files exist per instrument, so nothing is
// requested that isn't there (no 404s). Instruments without samples use the synth voices.
const SAMPLES_BASE_URL = '/samples/';
const SAMPLE_MANIFEST_URL = '/samples/manifest.json';
// How long a sampled note rings before its release starts (seconds)
const SAMPLE_SUSTAIN_S = 2.5;
// Electric/bass MonoSynth note length so notes release instead of sustaining forever
const MONO_NOTE_S = 1.6;
// Low scheduling latency for real-time strumming
const LOOK_AHEAD_S = 0.01;

// ─── AudioEngine ───────────────────────────────────────────────────────────────
class AudioEngine {
  constructor() {
    this._ready = false;
    this._currentInstrumentId = null;
    this._strings = [];          // Array of { synth, gain } per string
    this._stringCount = 6;
    this._tuning = [...TUNING_PRESETS.standard];

    // Master chain nodes (created in init)
    this._masterCompressor = null;
    this._masterGain = null;

    // Instrument-level effect chain nodes
    this._instrumentEffects = [];

    // Virtual pedal effects: Map<name, { node, enabled, params }>
    this._effects = new Map();

    // Sample support: manifest + decoded buffers cached per instrument id
    this._sampleManifest = null;
    this._sampleBuffers = new Map(); // instrumentId -> Tone.ToneAudioBuffers | 'failed'
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  /**
   * Must be called from a user gesture (click/tap) the first time so the browser
   * allows the AudioContext to start.
   */
  async init() {
    // Tone.start() resumes the AudioContext; safe to call repeatedly.
    await Tone.start();

    const context = Tone.getContext();
    // Minimal scheduling look-ahead => strums sound as soon as the hand crosses a string
    context.lookAhead = LOOK_AHEAD_S;

    if (context.state !== 'running') {
      try {
        await context.resume();
      } catch {
        /* reported below */
      }
    }
    if (context.state !== 'running') {
      console.warn(`AudioEngine: AudioContext state is "${context.state}" (expected "running").`);
    }

    if (this._ready) return;

    // Master chain: Compressor -> Gain -> Destination
    this._masterCompressor = new Tone.Compressor({
      threshold: -20,
      ratio: 4,
    });
    this._masterGain = new Tone.Gain(1);

    this._masterCompressor.connect(this._masterGain);
    this._masterGain.connect(Tone.getDestination());

    this._ready = true;

    // Fire-and-forget: synth voices work immediately; samples attach once decoded.
    this._loadSampleManifest();
  }

  /** @returns {'running'|'suspended'|'closed'} */
  getContextState() {
    return Tone.getContext().state;
  }

  dispose() {
    this._disposeCurrentInstrument();
    this._disposeEffects();

    if (this._masterCompressor) {
      this._masterCompressor.dispose();
      this._masterCompressor = null;
    }
    if (this._masterGain) {
      this._masterGain.dispose();
      this._masterGain = null;
    }

    this._ready = false;
  }

  get isReady() {
    return this._ready;
  }

  // ── Master Volume ──────────────────────────────────────────────────────────

  /** @param {number} value 0 – 1 */
  setMasterVolume(value) {
    if (this._masterGain) {
      this._masterGain.gain.rampTo(Math.max(0, Math.min(1, value)), 0.05);
    }
  }

  // ── Instrument Management ──────────────────────────────────────────────────

  /**
   * Load an instrument by id. Disposes the previous instrument first.
   * @param {'acoustic'|'electric'|'classical'|'bass'} instrumentId
   */
  loadInstrument(instrumentId) {
    this._disposeCurrentInstrument();

    switch (instrumentId) {
      case 'acoustic':
        this._buildAcousticGuitar();
        break;
      case 'electric':
        this._buildElectricGuitar();
        break;
      case 'classical':
        this._buildClassicalGuitar();
        break;
      case 'bass':
        this._buildBassGuitar();
        break;
      default:
        throw new Error(`Unknown instrument: ${instrumentId}`);
    }

    this._currentInstrumentId = instrumentId;
    this._attachSamples(instrumentId);
  }

  getCurrentInstrument() {
    return this._currentInstrumentId;
  }

  getStringCount() {
    return this._stringCount;
  }

  // ── Playing Notes ──────────────────────────────────────────────────────────

  /**
   * Trigger a single string. Each string owns its own voice, so notes on different
   * strings never cut each other off (full chords ring out together).
   * @param {number}  stringIndex  0-based
   * @param {string}  note         Tone.js note name, e.g. 'E2'
   * @param {number}  velocity     0 – 1
   * @param {number}  [time]       Tone.js audio-context time (defaults to now)
   */
  playString(stringIndex, note, velocity = 0.8, time) {
    const s = this._strings[stringIndex];
    if (!s || !note) return;

    const when = typeof time === 'number' ? time : Tone.now();
    const vel = Math.max(0, Math.min(1, velocity));
    // Map velocity to volume range 0.3 – 1.0
    const vol = 0.3 + vel * 0.7;

    try {
      if (s.sampler && s.sampler.loaded) {
        s.gain.gain.setValueAtTime(1, when);
        s.sampler.triggerAttackRelease(note, SAMPLE_SUSTAIN_S, when, vol);
        return;
      }

      s.gain.gain.setValueAtTime(vol, when);
      const { synth } = s;
      if (synth instanceof Tone.PluckSynth) {
        // Karplus-Strong pluck decays naturally
        synth.triggerAttack(note, when);
      } else {
        // MonoSynth: explicit duration so the note releases instead of sustaining forever
        synth.triggerAttackRelease(note, MONO_NOTE_S, when, vol);
      }
    } catch (err) {
      console.warn(`AudioEngine: failed to play string ${stringIndex} (${note}):`, err);
    }
  }

  /**
   * Strum across strings with a realistic delay, scheduled on the audio clock
   * (sample-accurate, unlike setTimeout).
   * @param {string[]} notes        Array of note names (one per string, null = muted)
   * @param {'down'|'up'} direction 'down' = low→high, 'up' = high→low
   * @param {number}  velocity      0 – 1
   * @param {number}  strumDelay    ms between each string trigger (default 30)
   */
  playStrum(notes, direction = 'down', velocity = 0.8, strumDelay = 30) {
    const indices = direction === 'up'
      ? Array.from({ length: notes.length }, (_, i) => notes.length - 1 - i)
      : Array.from({ length: notes.length }, (_, i) => i);

    const start = Tone.now();
    let step = 0;
    indices.forEach((stringIndex) => {
      const note = notes[stringIndex];
      if (!note) return;
      this.playString(stringIndex, note, velocity, start + (step * strumDelay) / 1000);
      step++;
    });
  }

  /**
   * Immediately silence a single string.
   * @param {number} stringIndex 0-based
   */
  muteString(stringIndex) {
    const s = this._strings[stringIndex];
    if (!s) return;

    const { synth } = s;
    if (typeof synth.triggerRelease === 'function') {
      synth.triggerRelease();
    }
    if (s.sampler && typeof s.sampler.releaseAll === 'function') {
      s.sampler.releaseAll();
    }
    s.gain.gain.rampTo(0, 0.02);
  }

  /** Silence all strings. */
  muteAll() {
    for (let i = 0; i < this._strings.length; i++) {
      this.muteString(i);
    }
  }

  // ── Effects System (Virtual Pedals) ────────────────────────────────────────

  /**
   * Update parameters on a named effect.
   * @param {string} name   One of 'reverb','delay','distortion','chorus','tremolo'
   * @param {object} params Key/value pairs matching Tone effect properties
   */
  setEffect(name, params) {
    const entry = this._effects.get(name);
    if (!entry) return;

    const { node } = entry;

    for (const [key, value] of Object.entries(params)) {
      if (key === 'wet') {
        node.wet.rampTo(value, 0.05);
      } else if (node[key] !== undefined) {
        // Handle Tone.Signal properties vs plain values
        if (node[key] && typeof node[key].rampTo === 'function') {
          node[key].rampTo(value, 0.05);
        } else {
          node[key] = value;
        }
      }
    }

    entry.params = { ...entry.params, ...params };
  }

  /**
   * Bypass or enable a named effect.
   * @param {string}  name
   * @param {boolean} enabled
   */
  toggleEffect(name, enabled) {
    const entry = this._effects.get(name);
    if (!entry) return;

    entry.enabled = enabled;
    entry.node.wet.rampTo(enabled ? (entry.params.wet ?? 0.5) : 0, 0.05);
  }

  /**
   * @returns {Object} Map of effect name -> { enabled, params }
   */
  getEffects() {
    const result = {};
    for (const [name, entry] of this._effects) {
      result[name] = { enabled: entry.enabled, params: { ...entry.params } };
    }
    return result;
  }

  // ── Tuning ─────────────────────────────────────────────────────────────────

  /**
   * Override string tuning with an array of note names.
   * @param {string[]} tuningArray e.g. ['D2','A2','D3','G3','B3','D4']
   */
  setTuning(tuningArray) {
    this._tuning = [...tuningArray];
  }

  getTuning() {
    return [...this._tuning];
  }

  /**
   * @param {'standard'|'dropD'|'openG'|'halfStepDown'} presetName
   */
  loadTuningPreset(presetName) {
    const preset = TUNING_PRESETS[presetName];
    if (!preset) throw new Error(`Unknown tuning preset: ${presetName}`);
    this._tuning = [...preset];
  }

  // ═══════════════════════════════════════════════════════════════════════════
  //  PRIVATE — Instrument Builders
  // ═══════════════════════════════════════════════════════════════════════════

  _disposeCurrentInstrument() {
    for (const s of this._strings) {
      s.synth.dispose();
      if (s.sampler) s.sampler.dispose();
      s.gain.dispose();
    }
    this._strings = [];

    for (const fx of this._instrumentEffects) {
      fx.dispose();
    }
    this._instrumentEffects = [];
    // Pedal entries point at the nodes disposed above; drop them so a later
    // setEffect/toggleEffect never touches a disposed node (or double-disposes it).
    this._effects.clear();

    this._currentInstrumentId = null;
  }

  // ── Samples (optional, /samples/...) with synth fallback ──

  async _loadSampleManifest() {
    try {
      const res = await fetch(SAMPLE_MANIFEST_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      this._sampleManifest = json && typeof json === 'object' ? json : {};
    } catch (err) {
      console.info('AudioEngine: no sample manifest, using synth voices.', err?.message || err);
      this._sampleManifest = {};
    }
    if (this._currentInstrumentId) {
      this._attachSamples(this._currentInstrumentId);
    }
  }

  /** Returns { baseUrl, urls } for an instrument, or null if it has no samples. */
  _getSampleSpec(instrumentId) {
    const entry = this._sampleManifest?.instruments?.[instrumentId];
    if (!entry || !entry.urls || Object.keys(entry.urls).length === 0) return null;

    // All sample paths resolve under /samples/ (served from public/samples/)
    let sub = String(entry.path ?? `${instrumentId}/`).replace(/^\/+/, '').replace(/^samples\//, '');
    if (sub && !sub.endsWith('/')) sub += '/';
    return { baseUrl: `${SAMPLES_BASE_URL}${sub}`, urls: entry.urls };
  }

  _attachSamples(instrumentId) {
    if (!this._sampleManifest) return; // manifest still loading; it re-calls us when ready
    const spec = this._getSampleSpec(instrumentId);
    if (!spec) return; // synth fallback

    const cached = this._sampleBuffers.get(instrumentId);
    if (cached === 'failed') return;

    const apply = (buffers) => {
      if (this._currentInstrumentId !== instrumentId) return; // instrument changed meanwhile
      const urls = {};
      for (const note of Object.keys(spec.urls)) {
        if (buffers.has(note)) urls[note] = buffers.get(note);
      }
      if (Object.keys(urls).length === 0) return;
      for (const s of this._strings) {
        if (s.sampler) continue;
        // Tone.Sampler is polyphonic, so repeated hits on one string can overlap naturally
        s.sampler = new Tone.Sampler({ urls, release: 0.8 }).connect(s.gain);
      }
    };

    if (cached) {
      if (cached.loaded) apply(cached);
      return;
    }

    const buffers = new Tone.ToneAudioBuffers({
      urls: spec.urls,
      baseUrl: spec.baseUrl,
      onload: () => apply(buffers),
      onerror: (err) => {
        console.warn(`AudioEngine: samples for "${instrumentId}" failed to load; using synth fallback.`, err);
        this._sampleBuffers.set(instrumentId, 'failed');
      },
    });
    this._sampleBuffers.set(instrumentId, buffers);
  }

  _disposeEffects() {
    for (const [, entry] of this._effects) {
      entry.node.dispose();
    }
    this._effects.clear();
  }

  /**
   * Connect an array of string gain nodes through an effects chain into the
   * master compressor.  Returns the array of instrument-level effect nodes
   * (stored in this._instrumentEffects for later disposal).
   *
   * @param {Tone.ToneAudioNode[]} gainNodes
   * @param {Tone.ToneAudioNode[]} effectNodes  Ordered effect chain
   */
  _chainToMaster(gainNodes, effectNodes) {
    if (effectNodes.length === 0) {
      // Straight into the master compressor
      for (const g of gainNodes) g.connect(this._masterCompressor);
      return;
    }

    // gainNodes -> first effect
    for (const g of gainNodes) g.connect(effectNodes[0]);

    // Chain effects together
    for (let i = 0; i < effectNodes.length - 1; i++) {
      effectNodes[i].connect(effectNodes[i + 1]);
    }

    // Last effect -> master compressor
    effectNodes[effectNodes.length - 1].connect(this._masterCompressor);

    this._instrumentEffects.push(...effectNodes);
  }

  /**
   * Create a per-string { synth, gain } entry.
   * The synth connects to its own gain node.
   */
  _makeStringVoice(synth) {
    const gain = new Tone.Gain(1);
    synth.connect(gain);
    return { synth, gain, sampler: null };
  }

  // ── Acoustic Guitar ────────────────────────────────────────────────────────

  _buildAcousticGuitar() {
    this._stringCount = 6;
    this._tuning = [...TUNING_PRESETS.standard];
    this._strings = [];

    // ► SWAP POINT: Replace PluckSynth with Tone.Sampler loaded from
    //   real acoustic guitar .mp3/.wav samples to upgrade sound fidelity.
    for (let i = 0; i < 6; i++) {
      const synth = new Tone.PluckSynth({
        attackNoise: 2,
        dampening: 4000,
        resonance: 0.95,
        release: 1.2,
      });
      this._strings.push(this._makeStringVoice(synth));
    }

    // Effects chain: Reverb -> Chorus
    const reverb = new Tone.Reverb({ decay: 1.5, wet: 0.2 });
    reverb.roomSize = undefined; // PlateReverb uses 'decay'; see note below
    // Tone.Reverb exposes `decay` (seconds) rather than `roomSize`.
    // We set decay to approximate a 0.3-sized room.
    reverb.set({ decay: 1.5, preDelay: 0.01, wet: 0.2 });

    const chorus = new Tone.Chorus({
      frequency: 1.5,
      delayTime: 3.5,
      depth: 0.15,
      wet: 0.15,
    }).start();

    // Register as pedal effects
    this._effects.set('reverb', {
      node: reverb,
      enabled: true,
      params: { roomSize: 0.3, wet: 0.2 },
    });
    this._effects.set('chorus', {
      node: chorus,
      enabled: true,
      params: { frequency: 1.5, delayTime: 3.5, depth: 0.15, wet: 0.15 },
    });

    const gains = this._strings.map((s) => s.gain);
    this._chainToMaster(gains, [reverb, chorus]);
  }

  // ── Electric Guitar ────────────────────────────────────────────────────────

  _buildElectricGuitar() {
    this._stringCount = 6;
    this._tuning = [...TUNING_PRESETS.standard];
    this._strings = [];

    // ► SWAP POINT: Replace MonoSynth with Tone.Sampler loaded from
    //   real electric guitar .mp3/.wav samples to upgrade sound fidelity.
    for (let i = 0; i < 6; i++) {
      const synth = new Tone.MonoSynth({
        oscillator: { type: 'fatsawtooth', spread: 20 },
        filterEnvelope: {
          attack: 0.01,
          decay: 0.2,
          sustain: 0.5,
          release: 0.8,
        },
        envelope: {
          attack: 0.005,
          decay: 0.1,
          sustain: 0.8,
          release: 0.5,
        },
      });
      this._strings.push(this._makeStringVoice(synth));
    }

    // Effects chain: Distortion -> FeedbackDelay -> Reverb
    const distortion = new Tone.Distortion({
      distortion: 0.4,
      wet: 0.3,
    });

    const delay = new Tone.FeedbackDelay({
      delayTime: '8n',
      feedback: 0.15,
      wet: 0.1,
    });

    const reverb = new Tone.Reverb({ decay: 2.0, wet: 0.15 });

    this._effects.set('distortion', {
      node: distortion,
      enabled: true,
      params: { distortion: 0.4, wet: 0.3 },
    });
    this._effects.set('delay', {
      node: delay,
      enabled: true,
      params: { delayTime: '8n', feedback: 0.15, wet: 0.1 },
    });
    this._effects.set('reverb', {
      node: reverb,
      enabled: true,
      params: { roomSize: 0.4, wet: 0.15 },
    });

    const gains = this._strings.map((s) => s.gain);
    this._chainToMaster(gains, [distortion, delay, reverb]);
  }

  // ── Classical Guitar ───────────────────────────────────────────────────────

  _buildClassicalGuitar() {
    this._stringCount = 6;
    this._tuning = [...TUNING_PRESETS.standard];
    this._strings = [];

    // ► SWAP POINT: Replace PluckSynth with Tone.Sampler loaded from
    //   real classical guitar .mp3/.wav samples to upgrade sound fidelity.
    for (let i = 0; i < 6; i++) {
      const synth = new Tone.PluckSynth({
        attackNoise: 0.8,
        dampening: 5000,
        resonance: 0.98,
        release: 1.8,
      });
      this._strings.push(this._makeStringVoice(synth));
    }

    // Effects chain: Reverb
    const reverb = new Tone.Reverb({ decay: 2.5, wet: 0.3 });

    this._effects.set('reverb', {
      node: reverb,
      enabled: true,
      params: { roomSize: 0.5, wet: 0.3 },
    });

    const gains = this._strings.map((s) => s.gain);
    this._chainToMaster(gains, [reverb]);
  }

  // ── Bass Guitar ────────────────────────────────────────────────────────────

  _buildBassGuitar() {
    this._stringCount = 4;
    this._tuning = [...BASS_TUNING_STANDARD];
    this._strings = [];

    // ► SWAP POINT: Replace MonoSynth with Tone.Sampler loaded from
    //   real bass guitar .mp3/.wav samples to upgrade sound fidelity.
    for (let i = 0; i < 4; i++) {
      const synth = new Tone.MonoSynth({
        oscillator: { type: 'triangle' },
        filter: {
          type: 'lowpass',
          frequency: 800,
          rolloff: -24,
        },
        envelope: {
          attack: 0.02,
          decay: 0.3,
          sustain: 0.7,
          release: 1.0,
        },
      });
      this._strings.push(this._makeStringVoice(synth));
    }

    // Effects chain: Compressor -> Reverb
    const compressor = new Tone.Compressor({
      threshold: -15,
      ratio: 6,
    });

    const reverb = new Tone.Reverb({ decay: 1.0, wet: 0.1 });

    this._effects.set('compressor', {
      node: compressor,
      enabled: true,
      params: { threshold: -15, ratio: 6 },
    });
    this._effects.set('reverb', {
      node: reverb,
      enabled: true,
      params: { roomSize: 0.2, wet: 0.1 },
    });

    const gains = this._strings.map((s) => s.gain);
    this._chainToMaster(gains, [compressor, reverb]);
  }
}

// ─── Singleton & Named Export ──────────────────────────────────────────────────
const audioEngine = new AudioEngine();

export { AudioEngine };
export default audioEngine;
