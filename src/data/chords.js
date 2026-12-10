/**
 * ARmonize – Chord Data
 *
 * Each chord describes the six-string fingering (low E → high E),
 * optional barre information, and a practice tip.
 *
 * `strings[0]` = low E (6th string)
 * `strings[5]` = high E (1st string)
 *
 * fret: 0 = open, -1 = muted
 * finger: 0 = none, 1 = index, 2 = middle, 3 = ring, 4 = pinky
 * note: Tone.js-compatible note name, or null if muted
 */

const chords = [
  // ──────────────────────── Open Chords ────────────────────────
  {
    id: 'G',
    name: 'G Major',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: 3, finger: 2, note: 'G2' },
      { fret: 2, finger: 1, note: 'B2' },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 0, finger: 0, note: 'G3' },
      { fret: 0, finger: 0, note: 'B3' },
      { fret: 3, finger: 3, note: 'G4' },
    ],
    barreInfo: null,
    tip: 'Anchor your middle finger on the low E string and stretch your ring finger to the high E.',
  },
  {
    id: 'C',
    name: 'C Major',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 3, finger: 3, note: 'C3' },
      { fret: 2, finger: 2, note: 'E3' },
      { fret: 0, finger: 0, note: 'G3' },
      { fret: 1, finger: 1, note: 'C4' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Keep your fingers curled and avoid touching the open G and high E strings.',
  },
  {
    id: 'D',
    name: 'D Major',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 2, finger: 1, note: 'A3' },
      { fret: 3, finger: 3, note: 'D4' },
      { fret: 2, finger: 2, note: 'F#4' },
    ],
    barreInfo: null,
    tip: 'Only strum the top four strings. Use a compact triangle shape with your fingers.',
  },
  {
    id: 'Em',
    name: 'E Minor',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: 0, finger: 0, note: 'E2' },
      { fret: 2, finger: 2, note: 'B2' },
      { fret: 2, finger: 3, note: 'E3' },
      { fret: 0, finger: 0, note: 'G3' },
      { fret: 0, finger: 0, note: 'B3' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'One of the easiest chords — just two fingers on the A and D strings, fret 2.',
  },
  {
    id: 'Am',
    name: 'A Minor',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'A2' },
      { fret: 2, finger: 2, note: 'E3' },
      { fret: 2, finger: 3, note: 'A3' },
      { fret: 1, finger: 1, note: 'C4' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Similar to E Major shifted over one string. Keep the low E string muted.',
  },
  {
    id: 'E',
    name: 'E Major',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: 0, finger: 0, note: 'E2' },
      { fret: 2, finger: 2, note: 'B2' },
      { fret: 2, finger: 3, note: 'E3' },
      { fret: 1, finger: 1, note: 'G#3' },
      { fret: 0, finger: 0, note: 'B3' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Let all six strings ring. Great chord for practicing full strums.',
  },
  {
    id: 'A',
    name: 'A Major',
    category: 'open',
    difficulty: 1,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'A2' },
      { fret: 2, finger: 1, note: 'E3' },
      { fret: 2, finger: 2, note: 'A3' },
      { fret: 2, finger: 3, note: 'C#4' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Stack three fingers on fret 2 of the D, G, and B strings. Keep them tight.',
  },
  {
    id: 'Dm',
    name: 'D Minor',
    category: 'open',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 2, finger: 2, note: 'A3' },
      { fret: 3, finger: 3, note: 'D4' },
      { fret: 1, finger: 1, note: 'F4' },
    ],
    barreInfo: null,
    tip: 'Only strum the top four strings. The shape is like a small triangle.',
  },

  // ──────────────────────── Barre Chords ────────────────────────
  {
    id: 'F',
    name: 'F Major',
    category: 'barre',
    difficulty: 4,
    strings: [
      { fret: 1, finger: 1, note: 'F2' },
      { fret: 1, finger: 1, note: 'C3' },
      { fret: 2, finger: 2, note: 'F3' },
      { fret: 3, finger: 4, note: 'A3' },
      { fret: 3, finger: 3, note: 'C4' },
      { fret: 1, finger: 1, note: 'F4' },
    ],
    barreInfo: { fret: 1, fromString: 0, toString: 5 },
    tip: 'Roll your index finger slightly to the side for a cleaner barre. Apply pressure close to the fret wire.',
  },
  {
    id: 'Bm',
    name: 'B Minor',
    category: 'barre',
    difficulty: 4,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 2, finger: 1, note: 'B2' },
      { fret: 4, finger: 3, note: 'F#3' },
      { fret: 4, finger: 4, note: 'B3' },
      { fret: 3, finger: 2, note: 'D4' },
      { fret: 2, finger: 1, note: 'F#4' },
    ],
    barreInfo: { fret: 2, fromString: 1, toString: 5 },
    tip: 'Barre strings 1-5 at fret 2 with your index finger. Mute the low E.',
  },

  // ──────────────────── Dominant 7th Chords ─────────────────────
  {
    id: 'A7',
    name: 'A Dominant 7th',
    category: 'open',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'A2' },
      { fret: 2, finger: 2, note: 'E3' },
      { fret: 0, finger: 0, note: 'G3' },
      { fret: 2, finger: 3, note: 'C#4' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Like an A Major but lift one finger off the G string to let it ring open.',
  },
  {
    id: 'D7',
    name: 'D Dominant 7th',
    category: 'open',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 2, finger: 2, note: 'A3' },
      { fret: 1, finger: 1, note: 'C4' },
      { fret: 2, finger: 3, note: 'F#4' },
    ],
    barreInfo: null,
    tip: 'Similar to D Major — shift your ring finger to the high E string and place your index on fret 1 of the B string.',
  },
  {
    id: 'E7',
    name: 'E Dominant 7th',
    category: 'open',
    difficulty: 2,
    strings: [
      { fret: 0, finger: 0, note: 'E2' },
      { fret: 2, finger: 2, note: 'B2' },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 1, finger: 1, note: 'G#3' },
      { fret: 0, finger: 0, note: 'B3' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Like E Major but remove your ring finger from the D string.',
  },
  {
    id: 'G7',
    name: 'G Dominant 7th',
    category: 'open',
    difficulty: 2,
    strings: [
      { fret: 3, finger: 3, note: 'G2' },
      { fret: 2, finger: 2, note: 'B2' },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 0, finger: 0, note: 'G3' },
      { fret: 0, finger: 0, note: 'B3' },
      { fret: 1, finger: 1, note: 'F4' },
    ],
    barreInfo: null,
    tip: 'Like G Major but place your index finger on fret 1 of the high E string for the F note.',
  },
  {
    id: 'Cmaj7',
    name: 'C Major 7th',
    category: 'open',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 3, finger: 3, note: 'C3' },
      { fret: 2, finger: 2, note: 'E3' },
      { fret: 0, finger: 0, note: 'G3' },
      { fret: 0, finger: 0, note: 'B3' },
      { fret: 0, finger: 0, note: 'E4' },
    ],
    barreInfo: null,
    tip: 'Like C Major but lift your index finger off the B string — the open B is the major 7th.',
  },

  // ──────────────────────── Power Chords ────────────────────────
  {
    id: 'E5',
    name: 'E5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: 0, finger: 0, note: 'E2' },
      { fret: 2, finger: 1, note: 'B2' },
      { fret: 2, finger: 2, note: 'E3' },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Only hit the bottom three strings. Palm-mute the rest for a tight, punchy sound.',
  },
  {
    id: 'A5',
    name: 'A5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'A2' },
      { fret: 2, finger: 1, note: 'E3' },
      { fret: 2, finger: 2, note: 'A3' },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Root on the A string. Mute the low E with the tip of your index finger.',
  },
  {
    id: 'D5',
    name: 'D5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: 0, finger: 0, note: 'D3' },
      { fret: 2, finger: 1, note: 'A3' },
      { fret: 3, finger: 3, note: 'D4' },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Open D string root — strum only the D, G, and B strings for a crisp rock crunch.',
  },
  {
    id: 'G5',
    name: 'G5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: 3, finger: 1, note: 'G2' },
      { fret: 5, finger: 3, note: 'D3' },
      { fret: 5, finger: 4, note: 'G3' },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Classic movable rock shape rooted on fret 3 of the low E string. Rest your index finger lightly across the high strings to mute them.',
  },
  {
    id: 'C5',
    name: 'C5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 3, finger: 1, note: 'C3' },
      { fret: 5, finger: 3, note: 'G3' },
      { fret: 5, finger: 4, note: 'C4' },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Movable A-string power chord at fret 3. Touch the low E with your index fingertip to keep it silent.',
  },
  {
    id: 'F5',
    name: 'F5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: 1, finger: 1, note: 'F2' },
      { fret: 3, finger: 3, note: 'C3' },
      { fret: 3, finger: 4, note: 'F3' },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Same shape as G5 shifted down to fret 1. Great heavy distortion chord without needing a full F barre.',
  },
  {
    id: 'B5',
    name: 'B5 Power Chord',
    category: 'power',
    difficulty: 2,
    strings: [
      { fret: -1, finger: 0, note: null },
      { fret: 2, finger: 1, note: 'B2' },
      { fret: 4, finger: 3, note: 'F#3' },
      { fret: 4, finger: 4, note: 'B3' },
      { fret: -1, finger: 0, note: null },
      { fret: -1, finger: 0, note: null },
    ],
    barreInfo: null,
    tip: 'Root on fret 2 of the A string. Keep the low E and high strings muted for a tight electric tone.',
  },
];

/**
 * Look up a chord by its `id`.
 * @param {string} id  Chord identifier (e.g. 'G', 'Am', 'E5')
 * @returns {object|undefined} The matching chord object, or undefined.
 */
export function getChordById(id) {
  return chords.find((chord) => chord.id === id);
}

export default chords;
