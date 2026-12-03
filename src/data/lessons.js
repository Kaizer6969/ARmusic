/**
 * ARmonize – Lesson Data
 *
 * Each lesson defines a difficulty-graded drill sequence that references
 * chord IDs from `chords.js`. The `sequence` array drives the practice
 * loop, and `completionCriteria` gates advancement.
 */

const lessons = [
  // ───────────── Lesson 1: Basic Open Chords ─────────────
  {
    id: 'lesson-basic-open',
    title: 'Basic Open Chords',
    description:
      'Learn the four most common open chords and practice switching between them smoothly.',
    difficulty: 1,
    chords: ['G', 'Em', 'C', 'D'],
    sequence: [
      { chordId: 'G', beats: 4, instruction: 'Strum G Major – let all strings ring out.' },
      { chordId: 'G', beats: 4, instruction: 'Strum G Major again – focus on a clean sound.' },
      { chordId: 'Em', beats: 4, instruction: 'Switch to E Minor – keep it relaxed.' },
      { chordId: 'Em', beats: 4, instruction: 'Repeat E Minor – listen for buzzing strings.' },
      { chordId: 'C', beats: 4, instruction: 'Move to C Major – watch the muted low E.' },
      { chordId: 'C', beats: 4, instruction: 'Repeat C Major – curl your fingers more.' },
      { chordId: 'D', beats: 4, instruction: 'Switch to D Major – strum only the top 4 strings.' },
      { chordId: 'D', beats: 4, instruction: 'Repeat D Major – aim for a bright, clear tone.' },
      { chordId: 'G', beats: 4, instruction: 'Back to G Major – smooth transition!' },
      { chordId: 'C', beats: 4, instruction: 'Now to C Major – keep your thumb behind the neck.' },
      { chordId: 'D', beats: 4, instruction: 'Finish with D Major – nice work!' },
      { chordId: 'Em', beats: 4, instruction: 'End on E Minor – let it ring.' },
    ],
    completionCriteria: {
      minCorrectStrums: 10,
      minAccuracyPercent: 60,
    },
  },

  // ───────────── Lesson 2: Minor Chord Feelings ─────────────
  {
    id: 'lesson-minor-feelings',
    title: 'Minor Chord Feelings',
    description:
      'Explore the darker, emotional side of music with three essential minor chords.',
    difficulty: 2,
    chords: ['Am', 'Dm', 'Em'],
    sequence: [
      { chordId: 'Am', beats: 4, instruction: 'Start with A Minor – a moody, versatile chord.' },
      { chordId: 'Am', beats: 4, instruction: 'Repeat A Minor – make sure the high E rings clearly.' },
      { chordId: 'Dm', beats: 4, instruction: 'Switch to D Minor – strum only the top 4 strings.' },
      { chordId: 'Dm', beats: 4, instruction: 'Repeat D Minor – listen to the minor tonality.' },
      { chordId: 'Em', beats: 4, instruction: 'Move to E Minor – the easiest minor chord.' },
      { chordId: 'Em', beats: 4, instruction: 'Repeat E Minor – strum all six strings confidently.' },
      { chordId: 'Am', beats: 4, instruction: 'Back to A Minor – practice the Am → Dm switch next.' },
      { chordId: 'Dm', beats: 4, instruction: 'Now D Minor – try to switch without looking.' },
      { chordId: 'Em', beats: 4, instruction: 'Finish on E Minor – feel the resolution.' },
    ],
    completionCriteria: {
      minCorrectStrums: 8,
      minAccuracyPercent: 65,
    },
  },

  // ───────────── Lesson 3: Dominant Seventh Flavor ─────────────
  {
    id: 'lesson-dom7-flavor',
    title: 'Dominant Seventh Flavor',
    description:
      'Add bluesy tension to your playing with four dominant seventh chords.',
    difficulty: 3,
    chords: ['A7', 'D7', 'E7', 'G7'],
    sequence: [
      { chordId: 'A7', beats: 4, instruction: 'Play A7 – hear the bluesy tension from the open G string.' },
      { chordId: 'A7', beats: 4, instruction: 'Repeat A7 – keep the open strings ringing.' },
      { chordId: 'D7', beats: 4, instruction: 'Switch to D7 – note the difference from plain D.' },
      { chordId: 'D7', beats: 4, instruction: 'Repeat D7 – top 4 strings only.' },
      { chordId: 'E7', beats: 4, instruction: 'Now E7 – just lift one finger from E Major.' },
      { chordId: 'E7', beats: 4, instruction: 'Repeat E7 – strum all six strings.' },
      { chordId: 'G7', beats: 4, instruction: 'Move to G7 – the index finger adds the flat 7th.' },
      { chordId: 'G7', beats: 4, instruction: 'Repeat G7 – let that F note sing on the high E.' },
      { chordId: 'A7', beats: 4, instruction: 'Loop back to A7 – classic blues turnaround incoming.' },
      { chordId: 'D7', beats: 4, instruction: 'D7 for the IV chord – feel the progression.' },
      { chordId: 'E7', beats: 4, instruction: 'Resolve on E7 – the dominant wants to go home.' },
    ],
    completionCriteria: {
      minCorrectStrums: 9,
      minAccuracyPercent: 65,
    },
  },

  // ───────────── Lesson 4: Power Chord Rock ─────────────
  {
    id: 'lesson-power-chords',
    title: 'Power Chord Rock',
    description:
      'Unleash distortion-ready power chords — the backbone of rock and punk.',
    difficulty: 2,
    chords: ['E5', 'A5'],
    sequence: [
      { chordId: 'E5', beats: 4, instruction: 'Hit E5 – palm-mute the upper strings for a tight sound.' },
      { chordId: 'E5', beats: 4, instruction: 'Repeat E5 – try a down-down-up strum pattern.' },
      { chordId: 'E5', beats: 2, instruction: 'Quick E5 – power chords work great at speed.' },
      { chordId: 'A5', beats: 4, instruction: 'Switch to A5 – root on the A string now.' },
      { chordId: 'A5', beats: 4, instruction: 'Repeat A5 – mute the low E with your index tip.' },
      { chordId: 'A5', beats: 2, instruction: 'Quick A5 – keep it punchy.' },
      { chordId: 'E5', beats: 2, instruction: 'Fast switch to E5!' },
      { chordId: 'A5', beats: 2, instruction: 'And back to A5!' },
      { chordId: 'E5', beats: 4, instruction: 'Finish with a big E5 – let it ring!' },
    ],
    completionCriteria: {
      minCorrectStrums: 7,
      minAccuracyPercent: 70,
    },
  },

  // ───────────── Lesson 5: Barre Chord Challenge ─────────────
  {
    id: 'lesson-barre-challenge',
    title: 'Barre Chord Challenge',
    description:
      'Tackle the two most common barre chord shapes — this is where real progress happens.',
    difficulty: 4,
    chords: ['F', 'Bm'],
    sequence: [
      { chordId: 'F', beats: 4, instruction: 'Place the F barre – roll your index finger slightly to the side.' },
      { chordId: 'F', beats: 4, instruction: 'Strum F again – check each string for buzzing.' },
      { chordId: 'F', beats: 4, instruction: 'One more F – pressure near the fret wire helps.' },
      { chordId: 'Bm', beats: 4, instruction: 'Switch to Bm – barre at fret 2, skip the low E.' },
      { chordId: 'Bm', beats: 4, instruction: 'Repeat Bm – listen for a clean, full sound.' },
      { chordId: 'Bm', beats: 4, instruction: 'Again Bm – make sure the high strings ring out.' },
      { chordId: 'F', beats: 4, instruction: 'Back to F – the switch is the hardest part.' },
      { chordId: 'Bm', beats: 4, instruction: 'And Bm – you are building real hand strength!' },
      { chordId: 'F', beats: 4, instruction: 'Finish with F – hold it and let all six strings ring.' },
    ],
    completionCriteria: {
      minCorrectStrums: 7,
      minAccuracyPercent: 55,
    },
  },
];

export default lessons;
