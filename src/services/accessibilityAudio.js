/**
 * ARmonize – Spatial Audio Radar & Haptic Feedback Service
 *
 * Non-visual tactile & musical cues for low-vision / accessibility support:
 *  1. Spatial Audio Radar & Earcons (Tone.js stereo-panned synth bypassing guitar pedals)
 *     for strum-zone entry/exit chimes, horizontal left/right alignment pings, and success/warning cues.
 *  2. Mobile Haptic Feedback (`navigator.vibrate`) with distinct tactile patterns on Android,
 *     gracefully no-oping on unsupported browsers (e.g., iOS Safari) where earcons compensate.
 */

import * as Tone from 'tone';

const HAPTIC_PATTERNS = {
  tap: [20],
  strum: [14],
  zoneEnter: [26, 34, 26],
  zoneExit: [16],
  success: [32, 42, 50],
  warning: [75, 45, 75],
};

class AccessibilityAudioService {
  constructor() {
    this._earconsEnabled = false;
    this._hapticsEnabled = true;
    this._cooldowns = new Map();

    // Tone.js lightweight earcon chain (created lazily when AudioContext is running)
    this._synth = null;
    this._panner = null;
    this._gain = null;
  }

  configure({ earconsEnabled, hapticsEnabled } = {}) {
    if (typeof earconsEnabled === 'boolean') {
      this._earconsEnabled = earconsEnabled;
    }
    if (typeof hapticsEnabled === 'boolean') {
      this._hapticsEnabled = hapticsEnabled;
    }
  }

  isHapticsSupported() {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  _canFire(key, cooldownMs) {
    if (!key || !cooldownMs) return true;
    const now = performance.now();
    const last = this._cooldowns.get(key) ?? -Infinity;
    if (now - last < cooldownMs) return false;
    this._cooldowns.set(key, now);
    return true;
  }

  _ensureEarconChain() {
    if (this._synth) return true;
    try {
      const ctx = Tone.getContext();
      if (!ctx || ctx.state !== 'running') return false;

      this._gain = new Tone.Gain(0.22);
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

  // ── 1. Tone.js Spatial Audio Radar & Earcons ───────────────────────────────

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
          step.velocity ?? 0.6
        );
      }
      return true;
    } catch {
      return false;
    }
  }

  playClick(force = false) {
    return this._playNotes([{ note: 'A5', duration: '32n', offset: 0, velocity: 0.36 }], { pan: 0, force });
  }

  playZoneEnter(force = false) {
    return this._playNotes(
      [
        { note: 'C5', duration: '16n', offset: 0, velocity: 0.52 },
        { note: 'G5', duration: '16n', offset: 0.085, velocity: 0.62 },
      ],
      { pan: 0, force }
    );
  }

  playZoneExit(force = false) {
    return this._playNotes([{ note: 'E4', duration: '32n', offset: 0, velocity: 0.32 }], { pan: 0, force });
  }

  playAligned(force = false) {
    return this._playNotes(
      [
        { note: 'C5', duration: '16n', offset: 0, velocity: 0.48 },
        { note: 'E5', duration: '16n', offset: 0.08, velocity: 0.56 },
        { note: 'G5', duration: '8n', offset: 0.16, velocity: 0.65 },
      ],
      { pan: 0, force }
    );
  }

  playSuccess(force = false) {
    return this._playNotes(
      [
        { note: 'G5', duration: '16n', offset: 0, velocity: 0.56 },
        { note: 'C6', duration: '8n', offset: 0.09, velocity: 0.68 },
      ],
      { pan: 0, force }
    );
  }

  playWarning(force = false) {
    return this._playNotes(
      [
        { note: 'D4', duration: '16n', offset: 0, velocity: 0.55 },
        { note: 'C4', duration: '8n', offset: 0.12, velocity: 0.52 },
      ],
      { pan: 0, force }
    );
  }

  playSpatialNudge(horizontalOffset = 0, force = false) {
    if (!force && !this._canFire('earcon:spatial', 2400)) return false;
    const guideDirection = horizontalOffset < 0 ? 0.72 : -0.72;
    return this._playNotes(
      [
        { note: 'F5', duration: '32n', offset: 0, velocity: 0.42 },
        { note: 'F5', duration: '32n', offset: 0.11, velocity: 0.36 },
      ],
      { pan: guideDirection, force }
    );
  }

  // ── 2. Mobile Haptic Vibration ─────────────────────────────────────────────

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

  // ── High-Level Domain Cues (Musical Earcons + Haptics Only, Zero Spoken Voice) ──

  announceChord(chordObj) {
    if (!chordObj) return;
    this.vibrate('tap');
    this.playClick();
  }

  announceInstrument() {
    this.vibrate('tap');
    this.playClick();
  }

  announceZoneTransition(isInZone) {
    if (isInZone) {
      if (!this._canFire('zone:enter', 700)) return;
      this.playZoneEnter();
      this.vibrate('zoneEnter');
    } else {
      if (!this._canFire('zone:exit', 900)) return;
      this.playZoneExit();
      this.vibrate('zoneExit');
    }
  }

  announceGuidance({ lightingStatus, distanceStatus, justAligned, horizontalOffset = 0 } = {}) {
    if (!this._earconsEnabled) return;

    if (lightingStatus === 'too_dark') {
      if (this._canFire('guidance:too_dark', 8500)) {
        this.playWarning();
        this.vibrate('warning');
      }
      return;
    }

    if (justAligned && distanceStatus === 'aligned') {
      if (this._canFire('guidance:aligned', 4500)) {
        this.playAligned();
        this.vibrate('success');
      }
      return;
    }

    if (distanceStatus === 'too_close' || distanceStatus === 'too_far') {
      if (this._canFire(`guidance:${distanceStatus}`, 5500)) {
        this.playWarning();
        this.vibrate('tap');
      }
      return;
    }

    if (distanceStatus === 'aligned' && Math.abs(horizontalOffset) >= 0.32) {
      this.playSpatialNudge(horizontalOffset);
    }
  }

  announceStrumOutcome({ isCorrect = true, isMuted = false, isAssessment = false } = {}) {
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
      }
    }
  }

  async runSelfTest() {
    await this.unlockAudioForTest();
    this.vibrate('zoneEnter', true);
    this.playAligned(true);
  }
}

const accessibilityAudio = new AccessibilityAudioService();
export default accessibilityAudio;
export { AccessibilityAudioService };
