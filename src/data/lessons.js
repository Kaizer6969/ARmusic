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

  // ───────────── Lesson 6: Pop Anthem 4-Chord Play-Along ─────────────
  {
    id: 'lesson-pop-progression',
    title: 'Pop Anthem 4-Chord Play-Along',
    description:
      'Play the iconic I–V–vi–IV chord progression (G – D – Em – C) heard in hundreds of hit acoustic and pop songs.',
    difficulty: 2,
    chords: ['G', 'D', 'Em', 'C'],
    sequence: [
      { chordId: 'G', beats: 4, instruction: 'Bar 1: Strum G Major steadily — anchor your ring finger.' },
      { chordId: 'D', beats: 4, instruction: 'Bar 2: Pivot smoothly into D Major (top 4 strings).' },
      { chordId: 'Em', beats: 4, instruction: 'Bar 3: Drop into E Minor — let all 6 strings ring warm.' },
      { chordId: 'C', beats: 4, instruction: 'Bar 4: Lift into C Major — watch the muted low E.' },
      { chordId: 'G', beats: 4, instruction: 'Chorus Loop: Back to G Major on beat 1!' },
      { chordId: 'D', beats: 4, instruction: 'Chorus Loop: Bright D Major — keep your strumming hand moving.' },
      { chordId: 'Em', beats: 4, instruction: 'Chorus Loop: Full E Minor — feel the groove.' },
      { chordId: 'C', beats: 4, instruction: 'Chorus Loop: Resolve on C Major — clean sustain!' },
    ],
    completionCriteria: {
      minCorrectStrums: 8,
      minAccuracyPercent: 65,
    },
  },

  // ───────────── Lesson 7: Electric Arena Rock Riff ─────────────
  {
    id: 'lesson-electric-arena-riff',
    title: 'Electric Arena Rock Riff',
    description:
      'Switch to Electric Guitar with Crunch or Lead pedals and drive this high-energy rock progression (E5 – G – A5 – D).',
    difficulty: 3,
    chords: ['E5', 'G', 'A5', 'D'],
    sequence: [
      { chordId: 'E5', beats: 4, instruction: 'Riff Bar 1: Drive E5 with Distortion ON for thick low-end crunch.' },
      { chordId: 'G', beats: 4, instruction: 'Riff Bar 2: Open up to G Major — big arena resonance!' },
      { chordId: 'A5', beats: 4, instruction: 'Riff Bar 3: Punch into A5 — tight down-strums.' },
      { chordId: 'D', beats: 4, instruction: 'Riff Bar 4: Lift with D Major before dropping back to E5.' },
      { chordId: 'E5', beats: 4, instruction: 'Outro Riff: Slam E5 — feel the sustain!' },
      { chordId: 'A5', beats: 4, instruction: 'Outro Riff: Power into A5!' },
      { chordId: 'E5', beats: 4, instruction: 'Final Hit: Big E5 ring-out!' },
    ],
    completionCriteria: {
      minCorrectStrums: 7,
      minAccuracyPercent: 65,
    },
  },

  // ───────────── Lesson 8: Electric Power Chord Essentials ─────────────
  {
    id: 'lesson-electric-power-essentials',
    title: 'Electric Power Chord Essentials',
    description:
      'Master the core electric guitar power chords (E5, G5, A5, C5, D5, F5, B5) with tight muting and movable shapes.',
    difficulty: 2,
    chords: ['E5', 'G5', 'A5', 'C5', 'D5', 'F5', 'B5'],
    sequence: [
      { chordId: 'E5', beats: 4, instruction: 'Start with E5 — heavy open-string low E crunch.' },
      { chordId: 'G5', beats: 4, instruction: 'Slide up to G5 (fret 3) — keep upper strings muted.' },
      { chordId: 'A5', beats: 4, instruction: 'Drop to A5 — root on open A string, mute low E.' },
      { chordId: 'C5', beats: 4, instruction: 'Shift to C5 (fret 3 on A string) — tight rock punch.' },
      { chordId: 'D5', beats: 4, instruction: 'Open D5 — crisp high-mid crunch on strings D, G, B.' },
      { chordId: 'F5', beats: 4, instruction: 'F5 on fret 1 — heavy low-end without a full barre.' },
      { chordId: 'B5', beats: 4, instruction: 'B5 on fret 2 (A string) — clean 3-string power hit.' },
      { chordId: 'E5', beats: 4, instruction: 'Resolve back to E5 — let it sustain!' },
    ],
    completionCriteria: {
      minCorrectStrums: 8,
      minAccuracyPercent: 65,
    },
  },
];

export default lessons;
