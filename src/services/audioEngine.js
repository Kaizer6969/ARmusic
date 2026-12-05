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
const ACOUSTIC_SAMPLE_FILES = ['E2.mp3', 'A2.mp3', 'D3.mp3', 'G3.mp3', 'B3.mp3', 'E4.mp3'];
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
    this._loggedSampleHint = false;

    // Percussive muted string-slap ("chk") nodes
    this._muteNoise = null;
    this._muteFilter = null;
    this._muteClick = null;
    this._muteGain = null;

    // Crisp drill metronome click nodes (bypass instrument pedals)
    this._metroSynth = null;
    this._metroGain = null;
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

    // Percussive fret-muted string rake ("chk") chain
    this._muteGain = new Tone.Gain(0.55);
    this._muteFilter = new Tone.Filter({
      type: 'bandpass',
      frequency: 1350,
      Q: 2.2,
    });
    this._muteNoise = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: {
        attack: 0.001,
        decay: 0.042,
        sustain: 0,
        release: 0.018,
      },
    });
    this._muteClick = new Tone.MembraneSynth({
      pitchDecay: 0.012,
      octaves: 1.8,
      envelope: {
        attack: 0.001,
        decay: 0.032,
        sustain: 0,
        release: 0.015,
      },
    });
    this._muteNoise.connect(this._muteFilter);
    this._muteFilter.connect(this._muteGain);
    this._muteClick.connect(this._muteGain);
    this._muteGain.connect(this._masterCompressor);

    // Crisp woodblock-style metronome click routed straight to master gain (bypasses guitar pedals)
    this._metroGain = new Tone.Gain(0.32);
    this._metroSynth = new Tone.MembraneSynth({
      pitchDecay: 0.006,
      octaves: 1.4,
      envelope: {
        attack: 0.001,
        decay: 0.028,
        sustain: 0,
        release: 0.01,
      },
    });
    this._metroSynth.connect(this._metroGain);
    this._metroGain.connect(this._masterGain);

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

    for (const node of [
      this._muteNoise,
      this._muteClick,
      this._muteFilter,
      this._muteGain,
      this._metroSynth,
      this._metroGain,
    ]) {
      if (node) node.dispose();
    }
    this._muteNoise = null;
    this._muteClick = null;
    this._muteFilter = null;
    this._muteGain = null;
    this._metroSynth = null;
    this._metroGain = null;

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
    const prevTuning = [...this._tuning];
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

    // Preserve user's custom 6-string tuning when switching between 6-string guitars
    if (this._stringCount === 6 && prevTuning.length === 6 && prevTuning.every((n) => !n.endsWith('1'))) {
      this._tuning = prevTuning;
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
   * Strum across strings with velocity-adaptive acoustic stagger (15ms–25ms),
   * scheduled sample-accurately on the audio clock.
   * Down-strum plays low-to-high (E2 → E4); up-strum plays high-to-low (E4 → E2).
   * @param {string[]} notes        Array of note names (one per string, null = muted)
   * @param {'down'|'up'} direction 'down' = low→high, 'up' = high→low
   * @param {number}  velocity      0 – 1
   * @param {number|null} [strumDelay=null] ms between strings; defaults to 15–25ms by velocity
   */
  playStrum(notes, direction = 'down', velocity = 0.8, strumDelay = null) {
    const clampedVel = Math.max(0, Math.min(1, velocity));
    const effectiveDelay = typeof strumDelay === 'number'
      ? strumDelay
      : 25 - clampedVel * 10; // 15ms (fast sweep) to 25ms (gentle sweep)

    const indices = direction === 'up'
      ? Array.from({ length: notes.length }, (_, i) => notes.length - 1 - i)
      : Array.from({ length: notes.length }, (_, i) => i);

    const start = Tone.now();
    let step = 0;
    indices.forEach((stringIndex) => {
      const note = notes[stringIndex];
      if (!note) return;
      // Slight human micro-accent on the leading string of the stroke
      const stringVel = step === 0 ? Math.min(1, clampedVel * 1.06) : clampedVel * 0.96;
      this.playString(stringIndex, note, stringVel, start + (step * effectiveDelay) / 1000);
      step++;
    });
  }

  /**
   * Play a muted / percussive acoustic string-slap ("chk") when strumming
   * with a closed fist or no fretting chord held.
   * @param {'down'|'up'} direction
   * @param {number} velocity 0 – 1
   */
  playMutedStrum(direction = 'down', velocity = 0.75) {
    if (!this._ready || !this._muteNoise || !this._muteClick) return;
    const vel = Math.max(0.25, Math.min(1, velocity));
    const now = Tone.now();

    try {
      // Silence any ringing open strings like palm/left-hand muting on a real guitar
      for (const s of this._strings) {
        if (s.sampler && typeof s.sampler.releaseAll === 'function') {
          s.sampler.releaseAll(now);
        }
        s.gain.gain.rampTo(0.08, 0.025);
      }

      // Shift bandpass center slightly higher on up-strums (treble strings first)
      this._muteFilter.frequency.setValueAtTime(direction === 'up' ? 1680 : 1220, now);
      this._muteGain.gain.setValueAtTime(0.35 + vel * 0.45, now);

      // Tight percussive string-rake burst + subtle woody soundboard tap
      this._muteNoise.triggerAttackRelease(0.038, now, vel);
      this._muteClick.triggerAttackRelease(direction === 'up' ? 'G2' : 'D2', 0.025, now + 0.006, vel * 0.55);
    } catch (err) {
      console.warn('AudioEngine: failed to play muted strum:', err);
    }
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

  /**
   * Play a crisp metronome click for rhythm drills.
   * @param {boolean} [isAccent=false] Downbeat accent on beat 1
   */
  playMetronomeClick(isAccent = false) {
    if (!this._ready || !this._metroSynth || !this._metroGain) return;
    try {
      const now = Tone.now();
      this._metroGain.gain.setValueAtTime(isAccent ? 0.42 : 0.24, now);
      this._metroSynth.triggerAttackRelease(isAccent ? 'C6' : 'G5', 0.02, now, isAccent ? 0.95 : 0.65);
    } catch (err) {
      console.warn('AudioEngine: failed to play metronome click:', err);
    }
  }

  /**
   * Transpose a standard-tuning chord note on `stringIndex` to match the active tuning
   * (e.g., Drop D, Half Step Down, Open G, or 4-string Bass octave shift).
   * @param {number} stringIndex
   * @param {string|null} baseNote
   * @returns {string|null}
   */
  transposeChordNote(stringIndex, baseNote) {
    if (!baseNote || stringIndex < 0 || stringIndex >= this._stringCount) return null;
    const refOpen = TUNING_PRESETS.standard[stringIndex];
    const targetOpen = this._tuning[stringIndex];
    if (!refOpen || !targetOpen) return baseNote;

    try {
      const refMidi = Tone.Frequency(refOpen).toMidi();
      const targetMidi = Tone.Frequency(targetOpen).toMidi();
      const delta = Math.round(targetMidi - refMidi);
      if (!delta) return baseNote;
      return Tone.Frequency(baseNote).transpose(delta).toNote();
    } catch {
      return baseNote;
    }
  }

  /**
   * Convert an array of chord string definitions into tuning-transposed note names.
   * @param {Array<{fret: number, note: string|null}>} chordStrings
   * @returns {Array<string|null>}
   */
  transposeChordNotes(chordStrings = []) {
    return chordStrings
      .slice(0, this._stringCount)
      .map((s, idx) => (s && s.fret !== -1 && s.note ? this.transposeChordNote(idx, s.note) : null));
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
      this._sampleManifest = {};
    }

    const acousticSpec = this._getSampleSpec('acoustic');
    if (!acousticSpec && !this._loggedSampleHint) {
      this._loggedSampleHint = true;
      const missingList =
        this._sampleManifest?.missingAcousticSamples?.length > 0
          ? this._sampleManifest.missingAcousticSamples.join(', ')
          : ACOUSTIC_SAMPLE_FILES.join(', ');
      console.info(
        `[ARmonize Audio] Using warm Tone.PluckSynth + Body Resonance EQ acoustic fallback. ` +
          `To enable real Tone.Sampler acoustic guitar recordings, add these files to public/samples/acoustic/: ${missingList}`
      );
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
        // Tone.Sampler is polyphonic, pitch-shifting across strings & frets cleanly
        s.sampler = new Tone.Sampler({ urls, release: 1.1 }).connect(s.gain);
      }
      if (instrumentId === 'acoustic') {
        console.info(
          `[ARmonize Audio] Loaded Tone.Sampler real acoustic samples from /samples/acoustic/ (${Object.keys(urls).join(', ')})`
        );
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

    // Warm progressive string voices (wound phosphor-bronze bass -> bright plain steel treble).
    // Automatically upgraded per-string to Tone.Sampler when /samples/acoustic/{E2..E4}.mp3 exist.
    const stringDampening = [3200, 3500, 3800, 4200, 4600, 5000];
    const stringResonance = [0.968, 0.965, 0.962, 0.958, 0.954, 0.950];

    for (let i = 0; i < 6; i++) {
      const synth = new Tone.PluckSynth({
        attackNoise: i < 3 ? 1.5 : 1.1,
        dampening: stringDampening[i],
        resonance: stringResonance[i],
        release: 1.5,
      });
      this._strings.push(this._makeStringVoice(synth));
    }

    // Dreadnought spruce body resonance EQ + light studio room reverb + subtle chorus
    const bodyEQ = new Tone.EQ3({
      low: 2.8,
      mid: 1.3,
      high: -0.8,
      lowFrequency: 185,
      highFrequency: 3600,
    });

    const reverb = new Tone.Reverb({ decay: 1.45, preDelay: 0.012, wet: 0.22 });

    const chorus = new Tone.Chorus({
      frequency: 1.4,
      delayTime: 3.2,
      depth: 0.12,
      wet: 0.10,
    }).start();

    // Register as pedal effects
    this._effects.set('reverb', {
      node: reverb,
      enabled: true,
      params: { roomSize: 0.3, wet: 0.22 },
    });
    this._effects.set('chorus', {
      node: chorus,
      enabled: true,
      params: { frequency: 1.4, delayTime: 3.2, depth: 0.12, wet: 0.10 },
    });

    const gains = this._strings.map((s) => s.gain);
    this._chainToMaster(gains, [bodyEQ, reverb, chorus]);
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
