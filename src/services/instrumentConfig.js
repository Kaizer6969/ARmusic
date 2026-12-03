/**
 * ARmonize – Instrument Configuration
 *
 * Defines synth parameters, tuning, and effects for each instrument type.
 * `synthConfig` values map directly to Tone.js constructor options.
 */

// ────────────────────────── Instruments ──────────────────────────

export const INSTRUMENTS = {
  acoustic: {
    id: 'acoustic',
    name: 'Acoustic Guitar',
    icon: 'guitar',
    stringCount: 6,
    tuning: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
    synthConfig: {
      type: 'PluckSynth',
      options: {
        attackNoise: 2,
        dampening: 4000,
        resonance: 0.95,
      },
    },
    effects: [
      {
        type: 'Reverb',
        options: { decay: 1.5, wet: 0.25 },
      },
    ],
  },

  electric: {
    id: 'electric',
    name: 'Electric Guitar',
    icon: 'zap',
    stringCount: 6,
    tuning: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
    synthConfig: {
      type: 'MonoSynth',
      options: {
        oscillator: { type: 'square' },
        envelope: {
          attack: 0.01,
          decay: 0.3,
          sustain: 0.6,
          release: 0.8,
        },
        filterEnvelope: {
          attack: 0.01,
          decay: 0.2,
          sustain: 0.5,
          release: 0.6,
          baseFrequency: 300,
          octaves: 3,
        },
      },
    },
    effects: [
      {
        type: 'Distortion',
        options: { distortion: 0.4, wet: 0.5 },
      },
      {
        type: 'Reverb',
        options: { decay: 1.0, wet: 0.15 },
      },
      {
        type: 'FeedbackDelay',
        options: { delayTime: '8n', feedback: 0.2, wet: 0.15 },
      },
    ],
  },

  classical: {
    id: 'classical',
    name: 'Classical Guitar',
    icon: 'music',
    stringCount: 6,
    tuning: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
    synthConfig: {
      type: 'PluckSynth',
      options: {
        attackNoise: 0.8,
        dampening: 5000,
        resonance: 0.98,
      },
    },
    effects: [
      {
        type: 'Reverb',
        options: { decay: 2.0, wet: 0.35 },
      },
    ],
  },

  bass: {
    id: 'bass',
    name: 'Bass Guitar',
    icon: 'activity',
    stringCount: 4,
    tuning: ['E1', 'A1', 'D2', 'G2'],
    synthConfig: {
      type: 'MonoSynth',
      options: {
        oscillator: { type: 'triangle' },
        envelope: {
          attack: 0.02,
          decay: 0.4,
          sustain: 0.7,
          release: 1.2,
        },
        filterEnvelope: {
          attack: 0.02,
          decay: 0.3,
          sustain: 0.4,
          release: 0.8,
          baseFrequency: 100,
          octaves: 2,
        },
        filter: {
          type: 'lowpass',
          frequency: 800,
          Q: 1,
        },
      },
    },
    effects: [
      {
        type: 'Compressor',
        options: { threshold: -20, ratio: 4, attack: 0.01, release: 0.2 },
      },
      {
        type: 'Reverb',
        options: { decay: 0.8, wet: 0.1 },
      },
    ],
  },
};

// ──────────────────── String Visualisation Colors ────────────────────
// Red-shifted palette from low E (deep red) → high E (warm gold).

export const STRING_COLORS = [
  '#E63946', // low E – deep red
  '#E76F51', // A – burnt orange
  '#F4A261', // D – tangerine
  '#E9C46A', // G – gold
  '#D4A373', // B – warm tan
  '#CBA328', // high E – antique gold
];

// ──────────────────────── Helpers ────────────────────────

/**
 * Retrieve an instrument config by its `id`.
 * @param {string} id  One of 'acoustic', 'electric', 'classical', 'bass'.
 * @returns {object|undefined}
 */
export function getInstrument(id) {
  return INSTRUMENTS[id];
}
