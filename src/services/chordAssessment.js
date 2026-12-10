/**
 * ARmonize – Chord & Finger Placement Assessment Engine
 *
 * Evaluates real-time student hand placement and individual finger positions
 * against the AR guitar fretboard's exact 2D transform using MediaPipe landmarks.
 */

import { getChordById } from '../data/chords';

// ── Constants matching ARView.jsx drawRealisticFretboard ─────────────────────
export const NECK_JOINT_X = -48;
export const NUT_X = -415;
export const NECK_WIDTH_AT_JOINT = 70;
export const NECK_WIDTH_AT_NUT = 58;
export const TOTAL_ACTIVE_FRETS = 5;

export const FINGER_INFO = {
  1: { key: 'index', name: 'Index', short: '1' },
  2: { key: 'middle', name: 'Middle', short: '2' },
  3: { key: 'ring', name: 'Ring', short: '3' },
  4: { key: 'pinky', name: 'Pinky', short: '4' },
};

export const STRING_LABELS = ['Low E (6)', 'A (5)', 'D (4)', 'G (3)', 'B (2)', 'High e (1)'];

// ── 6-Step Learning & Assessment Activities (Sequential Unlock) ──────────────
export const LEARNING_ACTIVITIES = [
  {
    id: 'act-g-major',
    order: 1,
    title: 'Activity 1: G Major Chord',
    chordId: 'G',
    pattern: ['down', 'up', 'down', 'up'],
    patternLabel: 'Down – Up – Down – Up (↓ ↑ ↓ ↑)',
    bpm: 75,
    timingToleranceMs: 550,
    minPassScore: 75,
    tutorialNote:
      'Ilagay ang Index (1) sa Fret 2 ng A string, Middle (2) sa Fret 3 ng Low E, at Ring (3) sa Fret 3 ng High e. Sundin ang Down-Up strumming pattern sa tamang timing.',
  },
  {
    id: 'act-e-minor',
    order: 2,
    title: 'Activity 2: E Minor Chord',
    chordId: 'Em',
    pattern: ['down', 'down', 'up', 'down'],
    patternLabel: 'Down – Down – Up – Down (↓ ↓ ↑ ↓)',
    bpm: 80,
    timingToleranceMs: 520,
    minPassScore: 75,
    tutorialNote:
      'Ilagay ang Middle (2) sa Fret 2 ng A string at Ring (3) sa Fret 2 ng D string. Patugtugin lahat ng 6 strings gamit ang Down-Down-Up-Down pattern.',
  },
  {
    id: 'act-c-major',
    order: 3,
    title: 'Activity 3: C Major Chord',
    chordId: 'C',
    pattern: ['down', 'up', 'down', 'up'],
    patternLabel: 'Down – Up – Down – Up (↓ ↑ ↓ ↑)',
    bpm: 80,
    timingToleranceMs: 500,
    minPassScore: 75,
    tutorialNote:
      'Ilagay ang Index (1) sa Fret 1 ng B string, Middle (2) sa Fret 2 ng D string, at Ring (3) sa Fret 3 ng A string. Iwasan ang muted Low E string.',
  },
  {
    id: 'act-d-major',
    order: 4,
    title: 'Activity 4: D Major Chord',
    chordId: 'D',
    pattern: ['down', 'up', 'up', 'down'],
    patternLabel: 'Down – Up – Up – Down (↓ ↑ ↑ ↓)',
    bpm: 82,
    timingToleranceMs: 480,
    minPassScore: 75,
    tutorialNote:
      'Bumuo ng maliit na triangle sa top 4 strings: Index (1) sa Fret 2 ng G string, Middle (2) sa Fret 2 ng High e, at Ring (3) sa Fret 3 ng B string.',
  },
  {
    id: 'act-a-minor',
    order: 5,
    title: 'Activity 5: A Minor Chord',
    chordId: 'Am',
    pattern: ['down', 'down', 'up', 'up'],
    patternLabel: 'Down – Down – Up – Up (↓ ↓ ↑ ↑)',
    bpm: 85,
    timingToleranceMs: 460,
    minPassScore: 75,
    tutorialNote:
      'Ilagay ang Index (1) sa Fret 1 ng B string, Middle (2) sa Fret 2 ng D string, at Ring (3) sa Fret 2 ng G string. Sundin ang Down-Down-Up-Up pattern.',
  },
];

/**
 * Step 4: System Evaluation
 * Evaluates a completed strumming assessment attempt against:
 *  1. Selected chord & finger placement correctness
 *  2. Required strumming direction recognition
 *  3. Required strumming sequence & timing accuracy
 */
export function evaluateActivityAttempt(activity, strumLogs = [], practiceDurationSec = 0) {
  const requiredPattern = activity?.pattern || ['down', 'up', 'down', 'up'];
  const totalSteps = requiredPattern.length;
  const targetIntervalMs = Math.round(60000 / (activity?.bpm || 75));
  const toleranceMs = activity?.timingToleranceMs || 520;

  const errors = [];
  let correctChordCount = 0;
  let correctFingerCount = 0;
  let correctDirectionCount = 0;
  let correctTimingCount = 0;
  const timingTotal = Math.max(1, totalSteps - 1);

  const stepDetails = requiredPattern.map((expectedDir, idx) => {
    const log = strumLogs[idx] || null;
    if (!log) {
      errors.push(`Beat ${idx + 1}: Missing strum (expected ${expectedDir.toUpperCase()}).`);
      return {
        step: idx + 1,
        expectedDir,
        actualDir: null,
        chordOk: false,
        fingerOk: false,
        dirOk: false,
        timingOk: false,
        intervalMs: null,
      };
    }

    const chordOk = log.selectedChordId === activity.chordId;
    const fingerOk = Boolean(log.fingerPlacementCorrect);
    const dirOk = log.direction === expectedDir;

    if (chordOk) correctChordCount += 1;
    else {
      errors.push(
        `Beat ${idx + 1}: Wrong chord selected (${log.selectedChordId || 'None'} instead of ${activity.chordId}).`
      );
    }

    if (fingerOk) correctFingerCount += 1;
    else {
      errors.push(`Beat ${idx + 1}: Finger placement was incorrect (red circles on string).`);
    }

    if (dirOk) correctDirectionCount += 1;
    else {
      errors.push(
        `Beat ${idx + 1}: Wrong strumming direction (expected ${expectedDir.toUpperCase()}, got ${(log.direction || 'none').toUpperCase()}).`
      );
    }

    let timingOk = true;
    let intervalMs = null;
    if (idx > 0 && strumLogs[idx - 1]) {
      intervalMs = Math.round(log.timestamp - strumLogs[idx - 1].timestamp);
      const diff = Math.abs(intervalMs - targetIntervalMs);
      timingOk = diff <= toleranceMs;
      if (timingOk) {
        correctTimingCount += 1;
      } else {
        const pace = intervalMs < targetIntervalMs ? 'too fast' : 'too slow';
        errors.push(
          `Beat ${idx + 1}: Timing ${pace} (${intervalMs}ms vs target ~${targetIntervalMs}ms).`
        );
      }
    }

    return {
      step: idx + 1,
      expectedDir,
      actualDir: log.direction,
      chordOk,
      fingerOk,
      dirOk,
      timingOk,
      intervalMs,
    };
  });

  // 1. Chord & Finger Placement Check
  const chordScore = Math.round(
    ((correctChordCount / totalSteps) * 0.5 + (correctFingerCount / totalSteps) * 0.5) * 100
  );
  const chordPassed = correctChordCount === totalSteps && correctFingerCount === totalSteps;

  // 2. Strumming Direction Check
  const directionScore = Math.round((correctDirectionCount / totalSteps) * 100);
  const directionPassed = correctDirectionCount === totalSteps;

  // 3. Sequence & Timing Check
  const timingScore = Math.round((correctTimingCount / timingTotal) * 100);
  const sequenceTimingScore = Math.round(directionScore * 0.5 + timingScore * 0.5);
  const sequenceTimingPassed = directionPassed && timingScore >= 65;

  const overallScore = Math.round(
    chordScore * 0.4 + directionScore * 0.3 + sequenceTimingScore * 0.3
  );

  // Pass requires correct chord & fingers, correct directions, and meeting minPassScore
  const passed =
    chordPassed &&
    directionPassed &&
    overallScore >= (activity?.minPassScore || 75);

  const feedback = passed
    ? `Passed! Tama ang ${activity.chordId} chord, tamang finger positions, at nasunod ang ${activity.patternLabel} pattern sa tamang timing.`
    : `Failed — may ${errors.length} nakitang error. Ayusin ang mga nakalistang feedback at ulitin ang assessment.`;

  return {
    id: `attempt_${Date.now()}`,
    activityId: activity.id,
    activityOrder: activity.order,
    activityTitle: activity.title,
    chordId: activity.chordId,
    patternLabel: activity.patternLabel,
    bpm: activity.bpm,
    passed,
    status: passed ? 'Passed' : 'Failed',
    overallScore,
    checks: {
      chord: {
        label: 'Selected Chord & Finger Position',
        passed: chordPassed,
        score: chordScore,
      },
      direction: {
        label: 'Required Strumming Direction',
        passed: directionPassed,
        score: directionScore,
      },
      sequenceTiming: {
        label: 'Required Sequence & Timing',
        passed: sequenceTimingPassed,
        score: sequenceTimingScore,
      },
    },
    stepDetails,
    errors,
    feedback,
    practiceDurationSec: Math.max(0, Math.round(practiceDurationSec)),
    date: new Date().toISOString(),
  };
}

// ── Assessment Presets ───────────────────────────────────────────────────────
export const ASSESSMENT_MODES = [
  {
    id: 'beginner',
    title: 'Beginner Check',
    subtitle: '5 essential open chords',
    chordIds: ['Em', 'G', 'C', 'D', 'Am'],
    difficultyLabel: 'Beginner',
    holdDurationMs: 1100,
    recommendedFor: 'New & beginner students',
  },
  {
    id: 'intermediate',
    title: 'Chord Fluency Check',
    subtitle: '6 mixed open & minor chords',
    chordIds: ['G', 'C', 'D', 'Em', 'Am', 'E', 'A', 'Dm'],
    sampleCount: 6,
    difficultyLabel: 'Intermediate',
    holdDurationMs: 1100,
    recommendedFor: 'Students practicing chord transitions',
  },
  {
    id: 'mastery',
    title: 'Full Mastery Check',
    subtitle: '7 chords incl. 7ths & barre',
    chordIds: ['G', 'C', 'D', 'Am', 'A7', 'E7', 'F'],
    difficultyLabel: 'Advanced',
    holdDurationMs: 1200,
    recommendedFor: 'Testing complete chord knowledge',
  },
];

/**
 * Build a randomized (or ordered) chord queue for the chosen assessment mode.
 */
export function createAssessmentQueue(modeId = 'beginner') {
  const mode = ASSESSMENT_MODES.find((m) => m.id === modeId) || ASSESSMENT_MODES[0];
  const pool = [...mode.chordIds];

  // Fisher-Yates shuffle so students can't just memorize fixed order
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const count = mode.sampleCount || pool.length;
  return pool
    .slice(0, count)
    .map((id) => getChordById(id))
    .filter(Boolean);
}

// ── Fretboard Geometry Helpers ───────────────────────────────────────────────

/**
 * Compute fret wire X positions in guitar local space (identical to ARView.jsx).
 */
export function getFretXPositions() {
  const fretXPositions = [NUT_X];
  const neckLength = Math.abs(NUT_X - NECK_JOINT_X);
  const activeSpan = neckLength * 0.64;

  for (let f = 1; f <= TOTAL_ACTIVE_FRETS; f++) {
    const ratio = (1 - Math.pow(0.92, f)) / (1 - Math.pow(0.92, TOTAL_ACTIVE_FRETS));
    fretXPositions.push(NUT_X + activeSpan * ratio);
  }
  return fretXPositions;
}

const CACHED_FRET_X = getFretXPositions();

/**
 * Convert guitar local coordinates (lx, ly) to normalized screen space [0..1].
 */
export function guitarLocalToScreen(lx, ly, pose, width, height) {
  const cosA = Math.cos(pose.angle);
  const sinA = Math.sin(pose.angle);
  const px = pose.soundholeX + (lx * cosA - ly * sinA) * pose.scale;
  const py = pose.soundholeY + (lx * sinA + ly * cosA) * pose.scale;
  return {
    x: width > 0 ? px / width : 0,
    y: height > 0 ? py / height : 0,
    px,
    py,
  };
}

/**
 * Convert normalized screen coordinates [0..1] into guitar local space (lx, ly).
 * Scale- and resolution-invariant so tolerances are consistent on all devices.
 */
export function screenToGuitarLocal(normX, normY, pose, width, height) {
  const px = normX * width;
  const py = normY * height;
  const dx = px - pose.soundholeX;
  const dy = py - pose.soundholeY;
  const cosA = Math.cos(-pose.angle);
  const sinA = Math.sin(-pose.angle);
  const scale = pose.scale || 1;
  return {
    x: (dx * cosA - dy * sinA) / scale,
    y: (dx * sinA + dy * cosA) / scale,
  };
}

/**
 * Extract all required finger targets for a chord in both guitar local and screen coordinates.
 * Handles barre chords by grouping repeated finger numbers on the same fret into a barre span.
 */
export function getChordFingerTargets(chord, pose, width, height, stringCount = 6) {
  if (!chord || !chord.strings || !pose || !width || !height) return [];

  const byFinger = new Map();

  chord.strings.forEach((strObj, sIdx) => {
    if (sIdx >= stringCount) return;
    const { fret, finger } = strObj;
    if (fret <= 0 || fret > TOTAL_ACTIVE_FRETS || !finger || !FINGER_INFO[finger]) return;

    const lx = (CACHED_FRET_X[fret - 1] + CACHED_FRET_X[fret]) * 0.5;
    const ly = -25 + (sIdx / (stringCount - 1 || 1)) * 50;

    if (!byFinger.has(finger)) {
      byFinger.set(finger, {
        finger,
        fingerKey: FINGER_INFO[finger].key,
        fingerName: FINGER_INFO[finger].name,
        fret,
        stringIndices: [sIdx],
        lx,
        minLy: ly,
        maxLy: ly,
        ly,
        isBarre: false,
      });
    } else {
      const entry = byFinger.get(finger);
      entry.stringIndices.push(sIdx);
      entry.minLy = Math.min(entry.minLy, ly);
      entry.maxLy = Math.max(entry.maxLy, ly);
      entry.ly = (entry.minLy + entry.maxLy) * 0.5;
      entry.isBarre = true;
    }
  });

  return Array.from(byFinger.values())
    .sort((a, b) => a.finger - b.finger)
    .map((target) => {
      const screen = guitarLocalToScreen(target.lx, target.ly, pose, width, height);
      const primaryStringIdx = target.stringIndices[0];
      const stringLabel = target.isBarre
        ? `Barre Strings ${stringCount - target.stringIndices[target.stringIndices.length - 1]}–${stringCount - primaryStringIdx}`
        : STRING_LABELS[primaryStringIdx] || `String ${stringCount - primaryStringIdx}`;

      return {
        ...target,
        stringIndex: primaryStringIdx,
        stringLabel,
        targetLocal: { x: target.lx, y: target.ly },
        targetScreen: { x: screen.x, y: screen.y },
      };
    });
}

// ── Draggable Fingertip & Wrong-Note Helpers ─────────────────────────────────

const OPEN_STRING_MIDI = [40, 45, 50, 55, 59, 64]; // E2, A2, D3, G3, B3, E4
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function midiToNoteName(midi) {
  const octave = Math.floor(midi / 12) - 1;
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  return `${name}${octave}`;
}

/**
 * Create initial resting positions (below the guitar neck in guitar local space)
 * for the draggable fingertip tokens required by `chord`.
 */
export function getDefaultDraggedFingers(chord, stringCount = 6) {
  if (!chord || !chord.strings) return {};
  const fingerSet = new Set();
  chord.strings.forEach((strObj, sIdx) => {
    if (sIdx >= stringCount) return;
    const { fret, finger } = strObj;
    if (fret > 0 && fret <= TOTAL_ACTIVE_FRETS && finger && FINGER_INFO[finger]) {
      fingerSet.add(finger);
    }
  });

  const fingers = Array.from(fingerSet).sort((a, b) => a - b);
  const count = fingers.length;
  const centerX = (NUT_X + CACHED_FRET_X[Math.min(4, TOTAL_ACTIVE_FRETS)]) * 0.5;
  const spacing = 46;
  const startX = centerX - ((count - 1) * spacing) / 2;

  const map = {};
  fingers.forEach((finger, idx) => {
    map[finger] = {
      finger,
      lx: startX + idx * spacing,
      ly: 62, // Neatly below the neck (neck half-width is ~35)
      placed: false,
    };
  });
  return map;
}

/**
 * Convert a guitar local (lx, ly) point to the nearest (stringIndex, fret) on the fretboard.
 */
function localToFretAndString(lx, ly, stringCount = 6) {
  const strSpacing = 50 / (stringCount - 1 || 1);
  const rawStr = Math.round((ly + 25) / strSpacing);
  const stringIndex = Math.max(0, Math.min(stringCount - 1, rawStr));

  let fret = 0;
  for (let f = 1; f <= TOTAL_ACTIVE_FRETS; f++) {
    if (lx >= CACHED_FRET_X[f - 1] && lx <= CACHED_FRET_X[f]) {
      fret = f;
      break;
    }
  }
  if (fret === 0 && lx > CACHED_FRET_X[TOTAL_ACTIVE_FRETS]) {
    fret = TOTAL_ACTIVE_FRETS + 1;
  }
  return { stringIndex, fret };
}

/**
 * Compute dissonant / wrong guitar notes based on where the user actually placed
 * their fingertips (so wrong positions produce unmistakably different music).
 */
export function computeWrongChordNotes(evalData, chord, stringCount = 6) {
  const fretsPerString = new Array(stringCount).fill(0);
  const results = evalData?.fingerResults || [];

  results.forEach((fr) => {
    if (fr.actualLocal && fr.status !== 'missing') {
      const { stringIndex, fret } = localToFretAndString(
        fr.actualLocal.x,
        fr.actualLocal.y,
        stringCount
      );
      if (fret > fretsPerString[stringIndex]) {
        fretsPerString[stringIndex] = fret;
      }
    }
  });

  // Ensure the resulting notes differ clearly from the target chord
  const targetFrets = (chord?.strings || []).slice(0, stringCount).map((s) => s?.fret ?? 0);
  const matchesTarget = fretsPerString.every((f, idx) => f === Math.max(0, targetFrets[idx]));

  return fretsPerString.map((fret, sIdx) => {
    const baseMidi = OPEN_STRING_MIDI[sIdx] ?? 40;
    const extraOffset = matchesTarget ? (sIdx % 2 === 0 ? 1 : 2) : 0;
    const effectiveFret = Math.max(0, fret + extraOffset);
    return midiToNoteName(baseMidi + effectiveFret);
  });
}

// ── Real-Time Placement Evaluator ────────────────────────────────────────────

/**
 * Evaluate the student's fretting hand placement (from camera OR dragged fingertips)
 * and individual finger positions against the target chord on the AR fretboard.
 */
export function evaluateChordPlacement(
  chord,
  frettingHand,
  pose,
  width,
  height,
  stringCount = 6,
  draggedFingers = null
) {
  const targets = getChordFingerTargets(chord, pose, width, height, stringCount);

  if (!chord || targets.length === 0) {
    return {
      hasHand: Boolean(frettingHand),
      inputSource: 'none',
      handPlacement: {
        isCorrect: false,
        status: 'missing',
        message: 'Select a chord to begin',
      },
      fingerResults: [],
      overallAccuracy: 0,
      isChordCorrect: false,
      correctCount: 0,
      placedCount: 0,
      hasWrongPlacedFinger: false,
      totalFingers: 0,
      summaryHint: 'Select a chord to begin.',
    };
  }

  // Determine whether to evaluate dragged fingertips or camera hand landmarks.
  // If any fingertip has been dragged (or camera hand is not present and draggedFingers exist), use drag mode.
  const hasDraggedEntries = Boolean(draggedFingers && Object.keys(draggedFingers).length > 0);
  const anyFingerDragged = hasDraggedEntries
    ? Object.values(draggedFingers).some((d) => d && d.placed)
    : false;
  const useDragInput = anyFingerDragged || (!frettingHand && hasDraggedEntries);

  if (useDragInput) {
    // Tight, crisp fret & string tolerances for dragged fingertips:
    // 1 fret ≈ 46u, 1 string spacing = 10u.
    const MAX_DX_CORRECT = 22;
    const MAX_DY_CORRECT = 7.2;
    const MAX_SCORE_RADIUS = 110;

    let placedCount = 0;

    const fingerResults = targets.map((target) => {
      const dragged = draggedFingers[target.finger];
      if (!dragged) {
        return {
          ...target,
          status: 'missing',
          placed: false,
          accuracy: 0,
          hint: `Drag Finger ${target.finger} (${target.fingerName}) to Fret ${target.fret}, ${target.stringLabel}`,
          actualScreen: null,
          actualLocal: null,
          distance: Infinity,
        };
      }

      const actualLocal = { x: dragged.lx, y: dragged.ly };
      const actualScreenPt = guitarLocalToScreen(dragged.lx, dragged.ly, pose, width, height);
      const actualScreen = { x: actualScreenPt.x, y: actualScreenPt.y };

      if (!dragged.placed) {
        return {
          ...target,
          status: 'missing',
          placed: false,
          accuracy: 0,
          hint: `Drag Finger ${target.finger} (${target.fingerName}) onto Fret ${target.fret}, ${target.stringLabel}`,
          actualScreen,
          actualLocal,
          distance: Infinity,
        };
      }

      placedCount += 1;

      const dx = actualLocal.x - target.targetLocal.x;
      let dy = actualLocal.y - target.targetLocal.y;
      if (target.isBarre) {
        if (actualLocal.y < target.minLy) dy = actualLocal.y - target.minLy;
        else if (actualLocal.y > target.maxLy) dy = actualLocal.y - target.maxLy;
        else dy = 0;
      }

      const isOnTarget = Math.abs(dx) <= MAX_DX_CORRECT && Math.abs(dy) <= MAX_DY_CORRECT;
      const weightedDist = Math.hypot(dx * 0.85, dy * 1.6);

      const status = isOnTarget ? 'correct' : 'wrong';

      let accuracy = 0;
      if (isOnTarget) {
        const normErr = Math.hypot(dx / MAX_DX_CORRECT, dy / MAX_DY_CORRECT);
        accuracy = Math.round(90 + Math.max(0, 1 - normErr) * 10);
      } else if (weightedDist < MAX_SCORE_RADIUS) {
        const t = weightedDist / MAX_SCORE_RADIUS;
        accuracy = Math.round(Math.max(0, (1 - t) * 70));
      }

      let hint = 'Correct position!';
      if (status !== 'correct') {
        const parts = [];
        if (Math.abs(dx) > MAX_DX_CORRECT) {
          parts.push(dx > 0 ? 'left (lower fret)' : 'right (higher fret)');
        }
        if (Math.abs(dy) > MAX_DY_CORRECT) {
          parts.push(dy > 0 ? 'up a string' : 'down a string');
        }
        hint =
          parts.length > 0
            ? `Wrong spot — move Finger ${target.finger} ${parts.join(' & ')}`
            : `Adjust Finger ${target.finger} onto Fret ${target.fret}`;
      }

      return {
        ...target,
        status,
        placed: true,
        accuracy,
        hint,
        actualScreen,
        actualLocal,
        dx,
        dy,
        distance: weightedDist,
      };
    });

    const correctCount = fingerResults.filter((f) => f.status === 'correct').length;
    const hasWrongPlacedFinger = fingerResults.some((f) => f.placed && f.status !== 'correct');
    const overallAccuracy =
      fingerResults.length > 0
        ? Math.round(fingerResults.reduce((sum, f) => sum + f.accuracy, 0) / fingerResults.length)
        : 0;
    const isChordCorrect = fingerResults.length > 0 && correctCount === fingerResults.length;

    let handStatus = placedCount > 0 ? 'correct' : 'missing';
    let handMessage =
      placedCount === 0
        ? 'Drag the numbered fingertips onto the guitar strings'
        : isChordCorrect
          ? 'All fingertips in the right position!'
          : hasWrongPlacedFinger
            ? 'Wrong finger position — red circles need adjustment'
            : `Placed ${correctCount}/${fingerResults.length} fingers — drag the remaining fingertips`;

    let summaryHint = 'All fingers correct! Strum or hold to confirm.';
    if (!isChordCorrect) {
      const nextTarget =
        fingerResults.find((f) => f.placed && f.status !== 'correct') ||
        fingerResults.find((f) => f.status !== 'correct');
      summaryHint = nextTarget ? nextTarget.hint : 'Drag fingertips onto the target circles.';
    }

    return {
      hasHand: placedCount > 0,
      inputSource: 'drag',
      handPlacement: {
        isCorrect: placedCount > 0 && !hasWrongPlacedFinger,
        status: hasWrongPlacedFinger ? 'off' : handStatus,
        message: handMessage,
      },
      fingerResults,
      overallAccuracy,
      isChordCorrect,
      correctCount,
      placedCount,
      hasWrongPlacedFinger,
      totalFingers: fingerResults.length,
      summaryHint,
    };
  }

  if (!frettingHand || !frettingHand.fingertips || !frettingHand.screenLandmarks) {
    return {
      hasHand: false,
      inputSource: 'camera',
      handPlacement: {
        isCorrect: false,
        status: 'missing',
        message: 'Show your fretting hand or drag fingertips onto the strings',
      },
      fingerResults: targets.map((t) => ({
        ...t,
        status: 'missing',
        placed: false,
        accuracy: 0,
        hint: `Place ${t.fingerName} on Fret ${t.fret}, ${t.stringLabel}`,
        actualScreen: null,
        actualLocal: null,
        distance: Infinity,
      })),
      overallAccuracy: 0,
      isChordCorrect: false,
      correctCount: 0,
      placedCount: 0,
      hasWrongPlacedFinger: false,
      totalFingers: targets.length,
      summaryHint: 'Raise your fretting hand or drag the fingertips onto the strings.',
    };
  }

  // 1. Evaluate overall Hand Placement in guitar local space
  const lm = frettingHand.screenLandmarks;
  const wristLocal = screenToGuitarLocal(lm[0].x, lm[0].y, pose, width, height);
  const idxMcpLocal = screenToGuitarLocal(lm[5].x, lm[5].y, pose, width, height);
  const midMcpLocal = screenToGuitarLocal(lm[9].x, lm[9].y, pose, width, height);
  const ringMcpLocal = screenToGuitarLocal(lm[13].x, lm[13].y, pose, width, height);

  const palmLocal = {
    x: (wristLocal.x + idxMcpLocal.x + midMcpLocal.x + ringMcpLocal.x) * 0.25,
    y: (wristLocal.y + idxMcpLocal.y + midMcpLocal.y + ringMcpLocal.y) * 0.25,
  };

  // Compute average fingertip local position as well (hand may reach onto neck from below)
  const activeTips = targets
    .map((t) => frettingHand.fingertips[t.fingerKey])
    .filter(Boolean)
    .map((tip) => screenToGuitarLocal(tip.x, tip.y, pose, width, height));

  const avgTipLocal = activeTips.length
    ? {
        x: activeTips.reduce((s, p) => s + p.x, 0) / activeTips.length,
        y: activeTips.reduce((s, p) => s + p.y, 0) / activeTips.length,
      }
    : palmLocal;

  const fretMinX = NUT_X - 55;
  const fretMaxX = CACHED_FRET_X[TOTAL_ACTIVE_FRETS] + 75;
  const fretMinY = -85;
  const fretMaxY = 105;

  let handStatus = 'correct';
  let handMessage = 'Good hand placement on fretboard';

  if (avgTipLocal.x > fretMaxX) {
    handStatus = 'off';
    handMessage = 'Move fretting hand left toward Frets 1–4';
  } else if (avgTipLocal.x < fretMinX) {
    handStatus = 'off';
    handMessage = 'Move fretting hand right onto the frets';
  } else if (avgTipLocal.y > fretMaxY) {
    handStatus = 'off';
    handMessage = 'Raise your fretting hand up to the strings';
  } else if (avgTipLocal.y < fretMinY) {
    handStatus = 'off';
    handMessage = 'Lower your fretting hand onto the fretboard';
  }

  const handPlacement = {
    isCorrect: handStatus === 'correct',
    status: handStatus,
    message: handMessage,
    palmLocal,
    avgTipLocal,
  };

  // 2. Evaluate each required finger's position against its fretboard target
  // Tolerances in guitar local units (1 fret ≈ 46u, 1 string spacing = 10u)
  const CORRECT_RADIUS = 32;
  const CLOSE_RADIUS = 58;
  const MAX_SCORE_RADIUS = 115;

  const fingerResults = targets.map((target) => {
    const tipScreen = frettingHand.fingertips[target.fingerKey];
    if (!tipScreen) {
      return {
        ...target,
        status: 'missing',
        accuracy: 0,
        hint: `Show your ${target.fingerName} finger`,
        actualScreen: null,
        actualLocal: null,
        distance: Infinity,
      };
    }

    const actualLocal = screenToGuitarLocal(tipScreen.x, tipScreen.y, pose, width, height);
    const dx = actualLocal.x - target.targetLocal.x; // + = too far right (higher fret), - = too far left (toward nut)

    // For barre chords, measure vertical distance to the nearest point on the barre segment [minLy..maxLy]
    let dy = actualLocal.y - target.targetLocal.y;
    if (target.isBarre) {
      if (actualLocal.y < target.minLy) dy = actualLocal.y - target.minLy;
      else if (actualLocal.y > target.maxLy) dy = actualLocal.y - target.maxLy;
      else dy = 0;
    }

    // Weight X slightly softer than Y since frets are wider than string spacing
    const weightedDist = Math.hypot(dx * 0.78, dy * 1.15);

    const status = weightedDist <= CORRECT_RADIUS ? 'correct' : 'wrong';

    // Smooth accuracy curve 0..100
    let accuracy = 0;
    if (weightedDist <= CORRECT_RADIUS) {
      accuracy = Math.round(85 + (1 - weightedDist / CORRECT_RADIUS) * 15);
    } else if (weightedDist < MAX_SCORE_RADIUS) {
      const t = (weightedDist - CORRECT_RADIUS) / (MAX_SCORE_RADIUS - CORRECT_RADIUS);
      accuracy = Math.round(Math.max(0, (1 - t) * 84));
    }

    // Directional coaching hint
    let hint = 'On target!';
    if (status !== 'correct') {
      const parts = [];
      if (Math.abs(dx) > 18) {
        parts.push(dx > 0 ? 'left (lower fret)' : 'right (higher fret)');
      }
      if (Math.abs(dy) > 12) {
        parts.push(dy > 0 ? 'up a string' : 'down a string');
      }
      hint = parts.length > 0
        ? `Move ${target.fingerName} ${parts.join(' & ')}`
        : `Adjust ${target.fingerName} slightly onto Fret ${target.fret}`;
    }

    return {
      ...target,
      status,
      placed: true,
      accuracy,
      hint,
      actualScreen: { x: tipScreen.x, y: tipScreen.y },
      actualLocal,
      dx,
      dy,
      distance: weightedDist,
    };
  });

  const correctCount = fingerResults.filter((f) => f.status === 'correct').length;
  const hasWrongPlacedFinger = fingerResults.some((f) => f.status !== 'correct');
  const avgFingerAccuracy =
    fingerResults.length > 0
      ? Math.round(fingerResults.reduce((sum, f) => sum + f.accuracy, 0) / fingerResults.length)
      : 0;

  // Hand placement contributes 15% if off-fretboard so overall accuracy reflects full posture
  const overallAccuracy = handPlacement.isCorrect
    ? avgFingerAccuracy
    : Math.round(avgFingerAccuracy * 0.7);

  // Pass condition: hand on fretboard + all fingers in the correct (green) position
  const isChordCorrect =
    handPlacement.isCorrect && fingerResults.length > 0 && correctCount === fingerResults.length;

  // Single concise coaching tip for the student
  let summaryHint = 'Hold steady or strum to confirm!';
  if (!handPlacement.isCorrect) {
    summaryHint = handPlacement.message;
  } else if (!isChordCorrect) {
    const worstFinger = [...fingerResults].sort((a, b) => a.accuracy - b.accuracy)[0];
    summaryHint = worstFinger ? worstFinger.hint : 'Align your fingers with the circles on the strings.';
  }

  return {
    hasHand: true,
    inputSource: 'camera',
    handPlacement,
    fingerResults,
    overallAccuracy,
    isChordCorrect,
    correctCount,
    placedCount: fingerResults.length,
    hasWrongPlacedFinger,
    totalFingers: fingerResults.length,
    summaryHint,
  };
}

// ── End-of-Assessment Report Generator ───────────────────────────────────────

/**
 * Compute student learning report from completed chord assessment attempts.
 */
export function generateAssessmentReport(attempts = [], modeId = 'beginner', memoryMode = false) {
  const total = attempts.length;
  const passedAttempts = attempts.filter((a) => a.passed);
  const passedCount = passedAttempts.length;

  const avgAccuracy =
    total > 0
      ? Math.round(attempts.reduce((sum, a) => sum + (a.accuracy || 0), 0) / total)
      : 0;

  const avgTimeSec =
    passedCount > 0
      ? Number(
          (
            passedAttempts.reduce((sum, a) => sum + (a.timeMs || 0), 0) /
            passedCount /
            1000
          ).toFixed(1)
        )
      : 0;

  // Overall score weights completion (60%) + finger placement accuracy (40%)
  const completionPct = total > 0 ? (passedCount / total) * 100 : 0;
  const score = Math.round(completionPct * 0.6 + avgAccuracy * 0.4);

  let verdict = 'Needs Practice';
  let verdictColor = 'amber';
  let learningSummary =
    'Keep practicing the basic chord shapes slowly — focus on placing one finger at a time on the glowing fretboard markers.';

  if (score >= 85 && passedCount === total) {
    verdict = 'Mastered!';
    verdictColor = 'emerald';
    learningSummary = memoryMode
      ? 'Excellent! You recalled every chord from memory with accurate hand and finger placement.'
      : 'Great job! Your hand placement and finger positions are accurate and consistent. Try Memory Test mode next!';
  } else if (score >= 65) {
    verdict = 'Good Progress';
    verdictColor = 'sky';
    learningSummary =
      'You are learning well! Most chord shapes are solid — review the highlighted chords below to sharpen your finger accuracy.';
  } else if (score >= 40) {
    verdict = 'Developing';
    verdictColor = 'amber';
    learningSummary =
      'You have the basics started, but a few finger positions need more muscle memory. Practice the recommended chords below.';
  }

  // Identify weak chords (skipped or accuracy < 80%)
  const weakChords = attempts
    .filter((a) => !a.passed || (a.accuracy || 0) < 80)
    .map((a) => ({
      chordId: a.chordId,
      chordName: a.chordName,
      accuracy: a.accuracy || 0,
      passed: a.passed,
      weakestFinger: a.weakestFinger || null,
    }));

  return {
    id: `assess_${Date.now()}`,
    date: new Date().toISOString(),
    modeId,
    memoryMode,
    score,
    verdict,
    verdictColor,
    learningSummary,
    passedCount,
    totalChords: total,
    avgAccuracy,
    avgTimeSec,
    attempts,
    weakChords,
  };
}
