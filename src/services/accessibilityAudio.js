/**
 * ARmonize – Multi-Modal Accessibility Audio & Haptic Service (Phase 2 HCI)
 *
 * Provides three coordinated non-visual channels for legally blind / low-vision players:
 *  1. Spoken Voice Guidance (Web Speech API `window.speechSynthesis`) with cooldown throttling
 *     and priority interruption so AR feedback is clear and never chatters.
 *  2. Spatial Audio Radar & Earcons (Tone.js stereo-panned synth bypassing guitar pedals) for
 *     strum-zone entry/exit chimes, horizontal left/right alignment pings, and success/warning cues.
 *  3. Mobile Haptic Feedback (`navigator.vibrate`) with distinct tactile patterns on Android,
 *     gracefully no-oping on unsupported browsers (e.g., iOS Safari) where earcons compensate.
 */

import * as Tone from 'tone';

const HAPTIC_PATTERNS = {
  tap: [22],
  strum: [14],
  zoneEnter: [28, 36, 28],
  zoneExit: [16],
  success: [35, 45, 55],
  warning: [80, 45, 80],
};

class AccessibilityAudioService {
  constructor() {
    this._voiceEnabled = false;
    this._earconsEnabled = false;
    this._hapticsEnabled = true;
    this._voiceRate = 1.05;

    // Cooldown map: key -> last timestamp (ms)
    this._cooldowns = new Map();

    // Track recent TTS output for echo filtering (avoids relying on Chromium's buggy speechSynthesis.speaking)
    this._lastSpokenText = '';
    this._speakingUntil = 0;

    // Tone.js lightweight earcon chain (created lazily when AudioContext is running)
    this._synth = null;
    this._panner = null;
    this._gain = null;
    this._preferredVoice = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this._pickPreferredVoice();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', () => this._pickPreferredVoice());
      }
    }
  }

  // ── Configuration ──────────────────────────────────────────────────────────

  configure({ voiceEnabled, earconsEnabled, hapticsEnabled, voiceRate } = {}) {
    if (typeof voiceEnabled === 'boolean') {
      const wasEnabled = this._voiceEnabled;
      this._voiceEnabled = voiceEnabled;
      if (wasEnabled && !voiceEnabled) {
        this.cancelSpeech();
      }
    }
    if (typeof earconsEnabled === 'boolean') {
      this._earconsEnabled = earconsEnabled;
    }
    if (typeof hapticsEnabled === 'boolean') {
      this._hapticsEnabled = hapticsEnabled;
    }
    if (typeof voiceRate === 'number' && !Number.isNaN(voiceRate)) {
      this._voiceRate = Math.max(0.75, Math.min(1.5, voiceRate));
    }
  }

  isVoiceSupported() {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  isHapticsSupported() {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  // ── Internal Helpers ───────────────────────────────────────────────────────

  _canFire(key, cooldownMs) {
    if (!key || !cooldownMs) return true;
    const now = performance.now();
    const last = this._cooldowns.get(key) ?? -Infinity;
    if (now - last < cooldownMs) return false;
    this._cooldowns.set(key, now);
    return true;
  }

  _pickPreferredVoice() {
    if (!this.isVoiceSupported()) return;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      if (!voices.length) return;
      this._preferredVoice =
        voices.find((v) => /en[-_]PH/i.test(v.lang)) ||
        voices.find((v) => /en[-_]US/i.test(v.lang) && /natural|google|samantha|zira|aria/i.test(v.name)) ||
        voices.find((v) => /en[-_]US/i.test(v.lang)) ||
        voices.find((v) => /^en/i.test(v.lang)) ||
        voices[0];
    } catch {
      this._preferredVoice = null;
    }
  }

  _ensureEarconChain() {
    if (this._synth) return true;
    try {
      const ctx = Tone.getContext();
      if (!ctx || ctx.state !== 'running') return false;

      this._gain = new Tone.Gain(0.24);
      this._panner = new Tone.Panner(0);
      this._synth = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: {
          attack: 0.008,
          decay: 0.14,
          sustain: 0.08,
          release: 0.22,
        },
      });

      this._synth.connect(this._panner);
      this._panner.connect(this._gain);
      this._gain.connect(Tone.getDestination());
      return true;
    } catch {
      return false;
    }
  }

  async unlockAudioForTest() {
    try {
      await Tone.start();
      const ctx = Tone.getContext();
      if (ctx && ctx.state !== 'running') {
        await ctx.resume();
      }
      return this._ensureEarconChain();
    } catch {
      return false;
    }
  }

  // ── 1. Spoken Voice Guidance (Web Speech API) ──────────────────────────────

  cancelSpeech() {
    this._speakingUntil = 0;
    if (!this.isVoiceSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }

  getLastSpokenInfo() {
    return {
      text: this._lastSpokenText,
      isActivelySpeaking: performance.now() < this._speakingUntil,
    };
  }

  speak(text, { priority = 'normal', key = null, cooldownMs = 2500, force = false } = {}) {
    if (!text || (!this._voiceEnabled && !force)) return false;
    if (!this.isVoiceSupported()) return false;
    if (!force && !this._canFire(key, cooldownMs)) return false;

    try {
      const synth = window.speechSynthesis;
      const now = performance.now();
      const stillSpeakingBounded = synth.speaking && now < this._speakingUntil;

      if (priority === 'high' || force || (synth.speaking && now >= this._speakingUntil)) {
        // Also clears hung Chromium speechSynthesis queue if bounded timer expired
        synth.cancel();
      } else if (stillSpeakingBounded) {
        return false;
      }

      const cleanText = String(text);
      const wordCount = cleanText.trim().split(/\s+/).length || 1;
      const estDurationMs = Math.min(4200, Math.max(900, (wordCount * 420) / (this._voiceRate || 1)));
      this._lastSpokenText = cleanText.toLowerCase();
      this._speakingUntil = now + estDurationMs;

      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.rate = this._voiceRate;
      utter.pitch = 1.0;
      utter.volume = 1.0;
      if (this._preferredVoice) {
        utter.voice = this._preferredVoice;
        utter.lang = this._preferredVoice.lang;
      } else {
        utter.lang = 'en-US';
      }
      utter.onend = () => {
        this._speakingUntil = 0;
      };
      utter.onerror = () => {
        this._speakingUntil = 0;
      };
      synth.speak(utter);
      return true;
    } catch {
      this._speakingUntil = 0;
      return false;
    }
  }

  // ── 2. Tone.js Spatial Audio Radar & Earcons ───────────────────────────────

  _playNotes(sequence, { pan = 0, force = false } = {}) {
    if (!this._earconsEnabled && !force) return false;
    if (!this._ensureEarconChain()) return false;

    try {
      const clampedPan = Math.max(-0.85, Math.min(0.85, pan));
      this._panner.pan.rampTo(clampedPan, 0.02);
      const baseTime = Tone.now() + 0.01;
      for (const step of sequence) {
        this._synth.triggerAttackRelease(
          step.note,
          step.duration || '16n',
          baseTime + (step.offset || 0),
          step.velocity ?? 0.65
        );
      }
      return true;
    } catch {
      return false;
    }
  }

  playClick(force = false) {
    return this._playNotes([{ note: 'A5', duration: '32n', offset: 0, velocity: 0.38 }], { pan: 0, force });
  }

  playZoneEnter(force = false) {
    return this._playNotes(
      [
        { note: 'C5', duration: '16n', offset: 0, velocity: 0.55 },
        { note: 'G5', duration: '16n', offset: 0.085, velocity: 0.65 },
      ],
      { pan: 0, force }
    );
  }

  playZoneExit(force = false) {
    return this._playNotes([{ note: 'E4', duration: '32n', offset: 0, velocity: 0.34 }], { pan: 0, force });
  }

  playAligned(force = false) {
    return this._playNotes(
      [
        { note: 'C5', duration: '16n', offset: 0, velocity: 0.5 },
        { note: 'E5', duration: '16n', offset: 0.08, velocity: 0.58 },
        { note: 'G5', duration: '8n', offset: 0.16, velocity: 0.68 },
      ],
      { pan: 0, force }
    );
  }

  playSuccess(force = false) {
    return this._playNotes(
      [
        { note: 'G5', duration: '16n', offset: 0, velocity: 0.58 },
        { note: 'C6', duration: '8n', offset: 0.09, velocity: 0.7 },
      ],
      { pan: 0, force }
    );
  }

  playWarning(force = false) {
    return this._playNotes(
      [
        { note: 'D4', duration: '16n', offset: 0, velocity: 0.58 },
        { note: 'C4', duration: '8n', offset: 0.12, velocity: 0.55 },
      ],
      { pan: 0, force }
    );
  }

  /**
   * Stereo Audio Radar ping: pans toward the direction the player should move
   * to center themselves with the AR guitar.
   * @param {number} horizontalOffset - Negative = user is left of center (pan RIGHT to guide right),
   *                                    Positive = user is right of center (pan LEFT to guide left).
   */
  playSpatialNudge(horizontalOffset = 0, force = false) {
    if (!force && !this._canFire('earcon:spatial', 2200)) return false;
    const guideDirection = horizontalOffset < 0 ? 0.72 : -0.72;
    return this._playNotes(
      [
        { note: 'F5', duration: '32n', offset: 0, velocity: 0.45 },
        { note: 'F5', duration: '32n', offset: 0.11, velocity: 0.38 },
      ],
      { pan: guideDirection, force }
    );
  }

  // ── 3. Mobile Haptic Vibration ─────────────────────────────────────────────

  vibrate(patternName = 'tap', force = false) {
    if (!this._hapticsEnabled && !force) return false;
    if (!this.isHapticsSupported()) return false;
    try {
      const pattern = Array.isArray(patternName)
        ? patternName
        : HAPTIC_PATTERNS[patternName] || HAPTIC_PATTERNS.tap;
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }

  // ── High-Level Domain Announcements ────────────────────────────────────────

  announceChord(chordObj, { isDrillAuto = false } = {}) {
    if (!chordObj) return;
    const spokenName = chordObj.name || chordObj.id;
    this.vibrate('tap');
    this.playClick();
    this.speak(isDrillAuto ? spokenName : `Chord ${spokenName}`, {
      priority: 'high',
      key: isDrillAuto ? 'chord:drill' : 'chord:select',
      cooldownMs: isDrillAuto ? 600 : 250,
    });
  }

  announceInstrument(instrumentName) {
    if (!instrumentName) return;
    this.vibrate('tap');
    this.playClick();
    this.speak(`${instrumentName} selected`, {
      priority: 'high',
      key: 'instrument:select',
      cooldownMs: 300,
    });
  }

  announceZoneTransition(isInZone) {
    if (isInZone) {
      if (!this._canFire('zone:enter', 700)) return;
      this.playZoneEnter();
      this.vibrate('zoneEnter');
      this.speak('Strum ready', {
        priority: 'normal',
        key: 'voice:zone_enter',
        cooldownMs: 4200,
      });
    } else {
      if (!this._canFire('zone:exit', 900)) return;
      this.playZoneExit();
      this.vibrate('zoneExit');
    }
  }

  announceGuidance({ lightingStatus, distanceStatus, justAligned, horizontalOffset = 0 } = {}) {
    if (!this._voiceEnabled && !this._earconsEnabled) return;

    // Priority 1: Room too dark
    if (lightingStatus === 'too_dark') {
      if (this._canFire('guidance:too_dark', 8500)) {
        this.playWarning();
        this.vibrate('warning');
        this.speak('Room is too dark. Move to a brighter area.', {
          priority: 'high',
          key: 'voice:too_dark',
          cooldownMs: 8500,
        });
      }
      return;
    }

    // Priority 2: Just aligned celebration
    if (justAligned && distanceStatus === 'aligned') {
      if (this._canFire('guidance:aligned', 4500)) {
        this.playAligned();
        this.vibrate('success');
        this.speak('Perfect distance. Guitar aligned.', {
          priority: 'normal',
          key: 'voice:aligned',
          cooldownMs: 4500,
        });
      }
      return;
    }

    // Priority 3: Too close / too far
    if (distanceStatus === 'too_close') {
      if (this._canFire('guidance:too_close', 5500)) {
        this.playWarning();
        this.vibrate('tap');
        this.speak('Step back slightly.', {
          priority: 'normal',
          key: 'voice:too_close',
          cooldownMs: 5500,
        });
      }
      return;
    }

    if (distanceStatus === 'too_far') {
      if (this._canFire('guidance:too_far', 5500)) {
        this.playWarning();
        this.vibrate('tap');
        this.speak('Move closer to the camera.', {
          priority: 'normal',
          key: 'voice:too_far',
          cooldownMs: 5500,
        });
      }
      return;
    }

    // Priority 4: Horizontal off-center stereo audio radar nudge
    if (distanceStatus === 'aligned' && Math.abs(horizontalOffset) >= 0.32) {
      this.playSpatialNudge(horizontalOffset);
      const directionHint = horizontalOffset < 0 ? 'Shift slightly right.' : 'Shift slightly left.';
      this.speak(directionHint, {
        priority: 'normal',
        key: 'voice:horizontal',
        cooldownMs: 6500,
      });
    }
  }

  announceStrumOutcome({ isCorrect = true, isMuted = false, wrongNotice = null, isAssessment = false } = {}) {
    if (isCorrect) {
      this.vibrate('strum');
      if (isAssessment) {
        this.playSuccess();
      }
      return;
    }

    if (isAssessment || isMuted) {
      if (this._canFire('strum:warn', 1400)) {
        this.vibrate('warning');
        if (isAssessment) {
          this.playWarning();
        }
        if (wrongNotice) {
          this.speak(wrongNotice, {
            priority: 'high',
            key: 'voice:wrong_notice',
            cooldownMs: 2200,
          });
        }
      }
    }
  }

  async runSelfTest() {
    await this.unlockAudioForTest();
    this.vibrate('zoneEnter', true);
    this.playAligned(true);
    this.speak('Voice and audio guidance active. Ready to play ARmonize.', {
      priority: 'high',
      force: true,
    });
  }
}

const accessibilityAudio = new AccessibilityAudioService();
export default accessibilityAudio;
export { AccessibilityAudioService };
