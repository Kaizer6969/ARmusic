/**
 * HandTrackingService - Google MediaPipe HandLandmarker Dual-Hand Engine
 * for the ARmonize AR Guitar Simulator.
 *
 * Uses @mediapipe/tasks-vision (FilesetResolver + HandLandmarker in VIDEO mode)
 * with local self-hosted WASM/model assets + automatic GPU->CPU delegate fallback.
 *
 * Tracks:
 * - Left Hand (Fretting Hand): Index (1), Middle (2), Ring (3), Pinky (4) over fretboard (STRICTLY SILENT)
 * - Right Hand (Strumming Hand): Thumb + Index pick point & swipe velocity over soundhole
 */

import { HandLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";

// ── Landmark Constants ──────────────────────────────────────────────────────
export const LANDMARK_WRIST = 0;
export const LANDMARK_THUMB_CMC = 1;
export const LANDMARK_THUMB_MCP = 2;
export const LANDMARK_THUMB_IP = 3;
export const LANDMARK_THUMB_TIP = 4;
export const LANDMARK_INDEX_MCP = 5;
export const LANDMARK_INDEX_PIP = 6;
export const LANDMARK_INDEX_DIP = 7;
export const LANDMARK_INDEX_TIP = 8;
export const LANDMARK_MIDDLE_MCP = 9;
export const LANDMARK_MIDDLE_PIP = 10;
export const LANDMARK_MIDDLE_DIP = 11;
export const LANDMARK_MIDDLE_TIP = 12;
export const LANDMARK_RING_MCP = 13;
export const LANDMARK_RING_PIP = 14;
export const LANDMARK_RING_DIP = 15;
export const LANDMARK_RING_TIP = 16;
export const LANDMARK_PINKY_MCP = 17;
export const LANDMARK_PINKY_PIP = 18;
export const LANDMARK_PINKY_DIP = 19;
export const LANDMARK_PINKY_TIP = 20;

// Hand Skeleton Connections for AR rendering
export const HAND_CONNECTIONS = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Middle
  [0, 9], [9, 10], [10, 11], [11, 12],
  // Ring
  [0, 13], [13, 14], [14, 15], [15, 16],
  // Pinky
  [0, 17], [17, 18], [18, 19], [19, 20],
  // Palm knuckle bar
  [5, 9], [9, 13], [13, 17],
];

// Default Strum Zone (Over guitar soundhole on RIGHT side of screen)
export const DEFAULT_STRUM_ZONE = {
  x: 0.46,
  y: 0.36,
  width: 0.38,
  height: 0.46,
};

// Default Fretboard Zone (Over tilted guitar neck on LEFT side of screen)
export const DEFAULT_FRET_ZONE = {
  x: 0.06,
  y: 0.28,
  width: 0.48,
  height: 0.48,
};

// Per-string debounce window (120–150ms) to prevent double-triggering the same string
export const COOLDOWN_MS = 135;
export const DEFAULT_COOLDOWN_MS = COOLDOWN_MS;
export const MIN_VELOCITY_THRESHOLD = 0.12;
// Minimum normalized frame-to-frame vertical fingertip movement; filters idle hand jitter
export const MIN_MOVEMENT_THRESHOLD = 0.008;

// Gesture stabilization buffer length (consecutive frames required to switch chord sign)
export const CHORD_STABILIZE_FRAMES = 5;
const STABLE_REQUIRED_COUNT = 4;

// Finger-sign -> Chord lookup table
export const FINGER_SIGN_CHORDS = {
  1: { id: 'C', name: 'C Major', fingers: 1, isMuted: false },
  2: { id: 'Em', name: 'Em', fingers: 2, isMuted: false },
  3: { id: 'G', name: 'G Major', fingers: 3, isMuted: false },
  4: { id: 'D', name: 'D Major', fingers: 4, isMuted: false },
};

export const MUTED_CHORD_SIGN = {
  id: null,
  name: 'Muted ("chk")',
  fingers: 0,
  isMuted: true,
};

/**
 * STRUM_ZONE is authored in mirrored *screen* space (what the user sees on the selfie view).
 * MediaPipe landmarks are in raw, unmirrored camera space, so the zone's X range is flipped
 * before hit-testing raw fingertip coordinates: rawX = 1 - screenX.
 */
export function toRawZone(zone) {
  return {
    x: 1 - (zone.x + zone.width),
    y: zone.y,
    width: zone.width,
    height: zone.height,
  };
}

function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

const LOCAL_WASM_PATH = "/mediapipe/wasm";
const CDN_WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
const LOCAL_MODEL_PATH = "/mediapipe/models/hand_landmarker.task";
const CDN_MODEL_PATH =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

// ── HandTrackingService ─────────────────────────────────────────────────────

class HandTrackingService {
  constructor(options = {}) {
    const { onStrum, onHandUpdate, strumZone, fretZone, handedness = 'right', debugMode } = options;

    this._onStrum = onStrum || (() => { });
    this._onHandUpdate = onHandUpdate || (() => { });
    this._strumZone = { ...DEFAULT_STRUM_ZONE, ...strumZone };
    this._fretZone = { ...DEFAULT_FRET_ZONE, ...fretZone };
    this._handedness = handedness === 'left' ? 'left' : 'right';
    this._debugMode = !!debugMode;

    /** @type {HandLandmarker|null} */
    this._handLandmarker = null;
    this._delegate = null;
    this._modelSource = null;

    this._stringPositions = [];
    this._strumHistory = []; // { x, y, normY, time }[]
    this._stringCooldowns = new Map();
    this._lastChordStrumTime = 0;
    this._cooldownMs = DEFAULT_COOLDOWN_MS;
    this._minVelocityThreshold = MIN_VELOCITY_THRESHOLD;
    this._lastStrum = null;

    // Strumming fingertip (landmark 8) state in raw MediaPipe space
    this._prevFingerY = null;
    this._prevFingerX = null;
    this._prevFingerTime = 0;

    // 4–5 frame chord finger-sign stabilization buffer
    this._chordBuffer = [];
    this._stabilizedChord = { ...MUTED_CHORD_SIGN };

    // Adaptive per-hand landmark smoothing + 160ms motion-blur grace cache
    this._smoothedHands = { fretting: null, strumming: null };
    this._lastFrettingData = null;
    this._lastFrettingTime = 0;
    this._lastStrummingData = null;
    this._lastStrummingTime = 0;

    // Monotonic MediaPipe VIDEO-mode timestamp & runtime GPU->CPU recovery
    this._lastDetectTimestamp = 0;
    this._lastVideoTime = -1;
    this._lastResults = null;
    this._vision = null;
    this._modelAssetPath = null;
    this._gpuRuntimeErrors = 0;
    this._slowGpuFrames = 0;
    this._switchingDelegate = false;
  }

  _isMobileBrowser() {
    if (typeof navigator === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  }

  _buildBaseOptions() {
    const conf = this._isMobileBrowser() ? 0.35 : 0.45;
    return {
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: conf,
      minHandPresenceConfidence: conf,
      minTrackingConfidence: conf,
    };
  }

  async init() {
    let vision;
    try {
      vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);
    } catch (localWasmErr) {
      console.warn("Local MediaPipe WASM failed, falling back to pinned jsdelivr CDN:", localWasmErr);
      vision = await FilesetResolver.forVisionTasks(CDN_WASM_PATH);
    }

    // Resolve model source (prefer local bundled .task asset, fallback to Google Storage)
    let modelAssetPath = LOCAL_MODEL_PATH;
    this._modelSource = "local";
    try {
      const probe = await fetch(LOCAL_MODEL_PATH, { method: "HEAD" });
      if (!probe.ok) {
        modelAssetPath = CDN_MODEL_PATH;
        this._modelSource = "cdn";
      }
    } catch {
      modelAssetPath = CDN_MODEL_PATH;
      this._modelSource = "cdn";
    }

    this._vision = vision;
    this._modelAssetPath = modelAssetPath;
    const baseOptions = this._buildBaseOptions();

    // Try GPU WebGL delegate first; fallback automatically to CPU XNNPACK delegate
    try {
      this._handLandmarker = await HandLandmarker.createFromOptions(vision, {
        ...baseOptions,
        baseOptions: {
          modelAssetPath,
          delegate: "GPU",
        },
      });
      this._delegate = "GPU";
    } catch (gpuErr) {
      console.warn("MediaPipe GPU delegate unavailable, falling back to CPU delegate:", gpuErr);
      this._handLandmarker = await HandLandmarker.createFromOptions(vision, {
        ...baseOptions,
        baseOptions: {
          modelAssetPath,
          delegate: "CPU",
        },
      });
      this._delegate = "CPU";
    }

    this._lastDetectTimestamp = 0;
    this._lastVideoTime = -1;
    this._gpuRuntimeErrors = 0;
  }

  async _fallbackToCpuRuntime() {
    if (this._switchingDelegate || this._delegate === "CPU" || !this._vision || !this._modelAssetPath) {
      return;
    }
    this._switchingDelegate = true;
    try {
      console.warn("MediaPipe GPU failed at runtime (common on mobile WebGL); switching to CPU delegate.");
      const prev = this._handLandmarker;
      const baseOptions = this._buildBaseOptions();
      this._handLandmarker = await HandLandmarker.createFromOptions(this._vision, {
        ...baseOptions,
        baseOptions: {
          modelAssetPath: this._modelAssetPath,
          delegate: "CPU",
        },
      });
      this._delegate = "CPU";
      if (prev) prev.close();
    } catch (err) {
      console.error("Failed CPU delegate fallback:", err);
    } finally {
      this._switchingDelegate = false;
    }
  }

  getEngineInfo() {
    return {
      ready: !!this._handLandmarker,
      delegate: this._delegate,
      modelSource: this._modelSource,
    };
  }

  detectHands(videoElement, timestamp, forceProcess = false) {
    if (!this._handLandmarker) {
      throw new Error("HandTrackingService not initialized – call init() first");
    }

    // Only skip duplicate frames when currentTime is actively advancing (> 0);
    // on iOS Safari / some mobile streams currentTime stays 0 or stalls.
    const ct = videoElement.currentTime;
    if (
      !forceProcess &&
      this._lastResults &&
      typeof ct === "number" &&
      ct > 0 &&
      ct === this._lastVideoTime
    ) {
      return this._lastResults;
    }
    if (typeof ct === "number") {
      this._lastVideoTime = ct;
    }

    // MediaPipe VIDEO mode requires strictly monotonically increasing integer ms timestamps
    const intTs = Math.max(this._lastDetectTimestamp + 1, Math.round(timestamp));
    this._lastDetectTimestamp = intTs;

    try {
      const t0 = performance.now();
      const results = this._handLandmarker.detectForVideo(videoElement, intTs);
      const inferMs = performance.now() - t0;
      this._gpuRuntimeErrors = 0;

      // Slow-GPU watchdog: if WebGL GPU inference stalls (>90ms) for 5 consecutive frames,
      // automatically switch to CPU XNNPACK delegate (common on software/mobile WebGL).
      if (this._delegate === "GPU") {
        if (inferMs > 90) {
          this._slowGpuFrames += 1;
          if (this._slowGpuFrames >= 5) {
            this._slowGpuFrames = 0;
            this._fallbackToCpuRuntime();
          }
        } else {
          this._slowGpuFrames = 0;
        }
      }

      this._lastResults = results;
      return results;
    } catch (err) {
      if (this._delegate === "GPU") {
        this._gpuRuntimeErrors += 1;
        if (this._gpuRuntimeErrors >= 3) {
          this._fallbackToCpuRuntime();
        }
      }
      throw err;
    }
  }

  destroy() {
    if (this._handLandmarker) {
      this._handLandmarker.close();
      this._handLandmarker = null;
    }
    this._strumHistory = [];
    this._stringCooldowns.clear();
    this._lastResults = null;
    this._chordBuffer = [];
    this._stabilizedChord = { ...MUTED_CHORD_SIGN };
    this._smoothedHands = { fretting: null, strumming: null };
    this._lastFrettingData = null;
    this._lastFrettingTime = 0;
    this._lastStrummingData = null;
    this._lastStrummingTime = 0;
    this._resetFingerState();
  }

  /**
   * Adaptive EMA smoother for 21 hand landmarks:
   * - Slow/steady hand (holding chord): low alpha (~0.34) eliminates camera jitter.
   * - Fast movement (strumming): high alpha (~0.80) keeps zero-lag responsiveness.
   */
  _smoothLandmarks(slotKey, rawLandmarks) {
    const prev = this._smoothedHands[slotKey];
    if (!prev || prev.length !== rawLandmarks.length) {
      const copy = rawLandmarks.map((lm) => ({ x: lm.x, y: lm.y, z: lm.z }));
      this._smoothedHands[slotKey] = copy;
      return copy;
    }

    const next = rawLandmarks.map((lm, i) => {
      const p = prev[i];
      const dist = Math.hypot(lm.x - p.x, lm.y - p.y);
      const t = Math.max(0, Math.min(1, (dist - 0.006) / 0.032));
      const alpha = 0.34 + t * 0.46; // 0.34 (steady) -> 0.80 (fast)
      return {
        x: p.x + (lm.x - p.x) * alpha,
        y: p.y + (lm.y - p.y) * alpha,
        z: p.z + (lm.z - p.z) * alpha,
      };
    });

    this._smoothedHands[slotKey] = next;
    return next;
  }

  setHandedness(handedness) {
    this._handedness = handedness === 'left' ? 'left' : 'right';
  }

  /**
   * Detect extended vs curled fingers on the fretting hand by comparing fingertips
   * (8, 12, 16, 20) against PIP joints (6, 10, 14, 18), reinforced by wrist radial distance
   * so signs remain reliable even if the hand tilts along the guitar neck.
   */
  _detectFrettingChordCandidate(screenLandmarks) {
    if (!screenLandmarks || screenLandmarks.length < 21) {
      return { chord: { ...MUTED_CHORD_SIGN }, extendedFingers: { index: false, middle: false, ring: false, pinky: false } };
    }

    const wrist = screenLandmarks[LANDMARK_WRIST];
    const midMcp = screenLandmarks[LANDMARK_MIDDLE_MCP];
    const isUpright = wrist.y > midMcp.y + 0.02;

    const isExtended = (tipIdx, pipIdx, mcpIdx) => {
      const tip = screenLandmarks[tipIdx];
      const pip = screenLandmarks[pipIdx];
      const mcp = screenLandmarks[mcpIdx];
      const dTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
      const dPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
      const dMcp = Math.hypot(mcp.x - wrist.x, mcp.y - wrist.y);
      if (isUpright) {
        return tip.y < pip.y - 0.008 && dTip > dPip * 1.04 && dTip > dMcp * 1.15;
      }
      return dTip > dPip * 1.15 && dTip > dMcp * 1.25;
    };

    const extendedFingers = {
      index: isExtended(LANDMARK_INDEX_TIP, LANDMARK_INDEX_PIP, LANDMARK_INDEX_MCP),
      middle: isExtended(LANDMARK_MIDDLE_TIP, LANDMARK_MIDDLE_PIP, LANDMARK_MIDDLE_MCP),
      ring: isExtended(LANDMARK_RING_TIP, LANDMARK_RING_PIP, LANDMARK_RING_MCP),
      pinky: isExtended(LANDMARK_PINKY_TIP, LANDMARK_PINKY_PIP, LANDMARK_PINKY_MCP),
    };

    const { index, middle, ring, pinky } = extendedFingers;
    let count = 0;

    // Clean canonical finger signs first, with natural count fallback
    if (index && !middle && !ring && !pinky) {
      count = 1; // 1 finger (Index) = C Major
    } else if (index && middle && !ring && !pinky) {
      count = 2; // 2 fingers (Index + Middle) = Em
    } else if (index && middle && ring && !pinky) {
      count = 3; // 3 fingers (Index + Middle + Ring) = G Major
    } else if (index && middle && ring && pinky) {
      count = 4; // 4 fingers (Index + Middle + Ring + Pinky) = D Major
    } else {
      count = [index, middle, ring, pinky].filter(Boolean).length;
    }

    const chord = count >= 1 && count <= 4 ? { ...FINGER_SIGN_CHORDS[count] } : { ...MUTED_CHORD_SIGN };
    return { chord, extendedFingers };
  }

  /**
   * Push raw candidate into a 5-frame stabilization window; commit a new chord only when
   * at least 4 of the last 5 frames match so the detected chord never flickers.
   */
  _stabilizeChord(candidateChord) {
    const key = candidateChord?.id || 'MUTED';
    this._chordBuffer.push(key);
    if (this._chordBuffer.length > CHORD_STABILIZE_FRAMES) {
      this._chordBuffer.shift();
    }

    let matchCount = 0;
    for (const k of this._chordBuffer) {
      if (k === key) matchCount++;
    }

    if (matchCount >= STABLE_REQUIRED_COUNT) {
      this._stabilizedChord = candidateChord?.id ? { ...candidateChord } : { ...MUTED_CHORD_SIGN };
    }
    return this._stabilizedChord;
  }

  _resetFingerState() {
    this._prevFingerY = null;
    this._prevFingerX = null;
    this._prevFingerTime = 0;
  }

  setStrumZone(zone) {
    this._strumZone = { ...this._strumZone, ...zone };
  }

  setFretZone(zone) {
    this._fretZone = { ...this._fretZone, ...zone };
  }

  isInStrumZone(screenX, screenY) {
    return pointInRect(screenX, screenY, this._strumZone);
  }

  /** Hit-test raw (unmirrored) MediaPipe coordinates against the strum zone. */
  isInStrumZoneRaw(rawX, rawY) {
    return pointInRect(rawX, rawY, toRawZone(this._strumZone));
  }

  /**
   * Normalized Y of string `i` at a given *screen* X. Strings are tilted with the guitar,
   * so ARView reports each one as a line { y, x0, slope } in normalized screen space.
   */
  _stringYAt(i, screenX) {
    const s = this._stringPositions[i];
    if (!s) return null;
    if (typeof s.x0 === 'number' && typeof s.slope === 'number') {
      return s.y + s.slope * (screenX - s.x0);
    }
    return s.y;
  }

  isInFretZone(screenX, screenY) {
    const z = this._fretZone;
    return (
      screenX >= z.x &&
      screenX <= z.x + z.width &&
      screenY >= z.y &&
      screenY <= z.y + z.height
    );
  }

  updateStringPositions(stringPositions) {
    this._stringPositions = stringPositions;
  }

  _calculateVelocity(curr, prev, currTime, prevTime) {
    const dt = currTime - prevTime;
    if (dt <= 0) return 0;
    const dy = curr.y - prev.y;
    const dx = curr.x - prev.x;
    return Math.sqrt(dx * dx + dy * dy) / dt;
  }

  _velocityToVolume(velocity) {
    const maxVelocity = 2.8;
    const t = Math.min(1, Math.max(0, velocity / maxVelocity));
    return 0.4 + Math.sqrt(t) * 0.6;
  }

  // ── Main Per-Frame Dual Hand Processing ───────────────────────────────────

  processFrame(videoElement, timestamp, forceProcess = false) {
    if (!videoElement || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      return null;
    }

    const results = this.detectHands(videoElement, timestamp, forceProcess);
    const now = performance.now();
    const GRACE_MS = 160;

    if (!results || !results.landmarks || results.landmarks.length === 0) {
      // Brief motion-blur grace hold (~160ms) so fast strums or momentary flicker don't drop the hand
      const heldFretting =
        this._lastFrettingData && now - this._lastFrettingTime < GRACE_MS ? this._lastFrettingData : null;
      const heldStrumming =
        this._lastStrummingData && now - this._lastStrummingTime < GRACE_MS ? this._lastStrummingData : null;

      if (!heldFretting) this._smoothedHands.fretting = null;
      if (!heldStrumming) {
        this._smoothedHands.strumming = null;
        this._strumHistory = [];
        this._resetFingerState();
      }

      const detectedChord = heldFretting
        ? this._stabilizedChord
        : this._stabilizeChord(MUTED_CHORD_SIGN);

      this._onHandUpdate({
        frettingHand: heldFretting,
        strummingHand: heldStrumming,
        detectedChord,
        handsCount: (heldFretting ? 1 : 0) + (heldStrumming ? 1 : 0),
        isInZone: heldStrumming?.isInZone || false,
        strumming: false,
      });
      return results;
    }

    const videoWidth = videoElement.videoWidth || 1280;
    const videoHeight = videoElement.videoHeight || 720;

    let frettingHand = null;
    let strummingHand = null;

    // Convert each hand's MediaPipe 21 landmarks to horizontally mirrored screen space (1 - x)
    const processedHands = results.landmarks.map((rawLandmarks, idx) => {
      const screenLandmarks = rawLandmarks.map((lm) => ({
        x: 1 - lm.x,
        y: lm.y,
        z: lm.z,
      }));

      const handednessInfo = results.handedness?.[idx]?.[0];
      const wrist = screenLandmarks[LANDMARK_WRIST];
      const indexTip = screenLandmarks[LANDMARK_INDEX_TIP];
      const middleTip = screenLandmarks[LANDMARK_MIDDLE_TIP];
      const ringTip = screenLandmarks[LANDMARK_RING_TIP];
      const pinkyTip = screenLandmarks[LANDMARK_PINKY_TIP];
      const thumbTip = screenLandmarks[LANDMARK_THUMB_TIP];

      // Natural guitar pick point sits between index fingertip & thumb tip
      const pickPoint = {
        x: (indexTip.x + thumbTip.x) * 0.5,
        y: (indexTip.y + thumbTip.y) * 0.5,
      };

      return {
        rawLandmarks,
        screenLandmarks,
        wrist,
        indexTip,
        middleTip,
        ringTip,
        pinkyTip,
        thumbTip,
        pickPoint,
        rawIndexTip: rawLandmarks[LANDMARK_INDEX_TIP],
        centerX: (wrist.x + indexTip.x) / 2,
        centerY: (wrist.y + indexTip.y) / 2,
        mpCategory: handednessInfo?.categoryName || null,
        confidence: handednessInfo?.score ?? 1,
      };
    });

    // Classify hands on screen (respects right-handed default vs left-handed setting):
    // Right-handed (default): Left side of screen = Fretting Hand (neck), Right side = Strumming Hand (soundhole)
    // Left-handed: Left side of screen = Strumming Hand, Right side = Fretting Hand
    const isLeftHanded = this._handedness === 'left';

    if (processedHands.length === 1) {
      const hand = processedHands[0];
      const insideStrum = this.isInStrumZoneRaw(hand.rawIndexTip.x, hand.rawIndexTip.y);

      const onNeckSide = isLeftHanded ? hand.centerX > 0.52 : hand.centerX < 0.48;
      if (!insideStrum && onNeckSide) {
        frettingHand = hand;
        strummingHand = null;
      } else {
        strummingHand = hand;
        frettingHand = null;
      }
    } else {
      processedHands.sort((a, b) => a.centerX - b.centerX);
      if (isLeftHanded) {
        if (processedHands[0].centerX <= 0.62) {
          strummingHand = processedHands[0];
        }
        frettingHand = processedHands[1];
      } else {
        frettingHand = processedHands[0];
        if (processedHands[1].centerX >= 0.38) {
          strummingHand = processedHands[1];
        }
      }
    }

    // ── 1. Process Fretting Hand (Chord Finger-Sign Detection + Stabilization) ──
    let frettingData = null;
    let detectedChord = null;

    if (frettingHand) {
      const smoothedRaw = this._smoothLandmarks('fretting', frettingHand.rawLandmarks);
      const screenLandmarks = smoothedRaw.map((lm) => ({ x: 1 - lm.x, y: lm.y, z: lm.z }));
      const rawLandmarks = smoothedRaw;
      const indexTip = screenLandmarks[LANDMARK_INDEX_TIP];
      const middleTip = screenLandmarks[LANDMARK_MIDDLE_TIP];
      const ringTip = screenLandmarks[LANDMARK_RING_TIP];
      const pinkyTip = screenLandmarks[LANDMARK_PINKY_TIP];
      const thumbTip = screenLandmarks[LANDMARK_THUMB_TIP];
      const { confidence, mpCategory } = frettingHand;
      const inFretArea = this.isInFretZone(indexTip.x, indexTip.y);

      let hoveredFret = null;
      if (!isLeftHanded && indexTip.x >= 0.06 && indexTip.x <= 0.54) {
        // Nut is on the far left (~0.06), higher frets move right toward the soundhole (~0.54)
        const normFretPos = (indexTip.x - 0.06) / (0.54 - 0.06);
        hoveredFret = Math.max(1, Math.min(5, Math.ceil(normFretPos * 5)));
      } else if (isLeftHanded && indexTip.x >= 0.46 && indexTip.x <= 0.94) {
        const normFretPos = (0.94 - indexTip.x) / (0.94 - 0.46);
        hoveredFret = Math.max(1, Math.min(5, Math.ceil(normFretPos * 5)));
      }

      const { chord: candidateChord, extendedFingers } = this._detectFrettingChordCandidate(screenLandmarks);
      detectedChord = this._stabilizeChord(candidateChord);

      frettingData = {
        screenLandmarks,
        rawLandmarks,
        fingertips: {
          thumb: thumbTip,
          index: indexTip,
          middle: middleTip,
          ring: ringTip,
          pinky: pinkyTip,
        },
        extendedFingers,
        detectedChord,
        inFretArea,
        hoveredFret,
        confidence,
        mpCategory,
      };
      this._lastFrettingData = frettingData;
      this._lastFrettingTime = now;
    } else if (this._lastFrettingData && now - this._lastFrettingTime < GRACE_MS) {
      frettingData = this._lastFrettingData;
      detectedChord = this._stabilizedChord;
    } else {
      // No fretting hand present -> stabilize toward Muted percussive strum ("chk")
      this._smoothedHands.fretting = null;
      this._lastFrettingData = null;
      detectedChord = this._stabilizeChord(MUTED_CHORD_SIGN);
    }

    // ── 2. Process Strumming Hand (Right Hand) ──
    let strummingData = null;
    let isStrumming = false;

    if (strummingHand) {
      const smoothedRaw = this._smoothLandmarks('strumming', strummingHand.rawLandmarks);
      const rawLandmarks = smoothedRaw;
      const screenLandmarks = smoothedRaw.map((lm) => ({ x: 1 - lm.x, y: lm.y, z: lm.z }));
      const indexTip = screenLandmarks[LANDMARK_INDEX_TIP];
      const thumbTip = screenLandmarks[LANDMARK_THUMB_TIP];
      const rawIdx = rawLandmarks[LANDMARK_INDEX_TIP];
      const rawThm = rawLandmarks[LANDMARK_THUMB_TIP];
      // Weighted pick point (65% index tip + 35% thumb tip) feels natural for both pinch-pick & finger strums
      const tip = {
        x: rawIdx.x * 0.65 + rawThm.x * 0.35,
        y: rawIdx.y * 0.65 + rawThm.y * 0.35,
      };
      const pickPoint = { x: 1 - tip.x, y: tip.y };
      const { confidence, mpCategory } = strummingHand;
      const screenNormX = pickPoint.x;
      const screenNormY = pickPoint.y;

      const tipScreenX = pickPoint.x;
      const isInZone = this.isInStrumZoneRaw(tip.x, tip.y);

      this._strumHistory.push({ x: tip.x * videoWidth, y: tip.y * videoHeight, normY: tip.y, time: now });
      if (this._strumHistory.length > 5) this._strumHistory.shift();

      const prevY = this._prevFingerY;
      const prevX = this._prevFingerX;
      const prevTime = this._prevFingerTime;

      if (isInZone && prevY !== null) {
        const dy = tip.y - prevY;

        // Ignore idle jitter: require a minimum frame-to-frame vertical movement
        if (Math.abs(dy) > MIN_MOVEMENT_THRESHOLD) {
          const dt = Math.max(1, now - prevTime);
          // Normalize against a fixed 540px reference height so strum sensitivity is identical
          // across 360p, 540p, 720p, and 1080p cameras on every device.
          const velocity = (Math.abs(dy) * 540) / dt; // normalized px per ms
          const direction = dy > 0 ? "down" : "up";
          const volume = this._velocityToVolume(velocity);
          const prevScreenX = 1 - prevX;

          // Which strings did the fingertip cross between the previous and current frame?
          const crossed = [];
          for (let i = 0; i < this._stringPositions.length; i++) {
            const yPrev = this._stringYAt(i, prevScreenX);
            const yCurr = this._stringYAt(i, tipScreenX);
            if (yPrev === null || yCurr === null) continue;
            const before = prevY - yPrev;
            const after = tip.y - yCurr;
            if ((before < 0 && after >= 0) || (before > 0 && after <= 0)) {
              crossed.push(i);
            }
          }

          // Per-string debounce (COOLDOWN_MS) prevents double-triggering
          const ready = crossed.filter((i) => now - (this._stringCooldowns.get(i) || 0) >= this._cooldownMs);
          if (direction === "up") {
            ready.sort((a, b) => b - a);
          } else {
            ready.sort((a, b) => a - b);
          }
          const chordReady = now - this._lastChordStrumTime >= this._cooldownMs;
          const fastSweep = velocity >= this._minVelocityThreshold;

          const emit = (event) => {
            isStrumming = true;
            this._lastStrum = event;
            this._onStrum(event);
          };

          // Strictly trigger ONLY when the strumming hand crosses the virtual strings
          if (ready.length >= 2 && fastSweep && chordReady) {
            // Fast sweep across multiple strings = full chord strum (or muted "chk" if no chord sign held)
            this._lastChordStrumTime = now;
            ready.forEach((i) => this._stringCooldowns.set(i, now));
            emit({
              stringIndex: ready[0],
              crossedStrings: ready,
              direction,
              velocity: volume,
              isChordStrum: true,
              detectedChordId: detectedChord?.id || null,
              detectedChordName: detectedChord?.name || MUTED_CHORD_SIGN.name,
              isMuted: !detectedChord?.id,
              timestamp: now,
            });
          } else if (ready.length > 0) {
            // Deliberate string-by-string pluck across virtual strings
            ready.forEach((i) => {
              this._stringCooldowns.set(i, now);
              emit({
                stringIndex: i,
                crossedStrings: [i],
                direction,
                velocity: volume,
                isChordStrum: false,
                detectedChordId: detectedChord?.id || null,
                detectedChordName: detectedChord?.name || MUTED_CHORD_SIGN.name,
                isMuted: !detectedChord?.id,
                timestamp: now,
              });
            });
          }
        }
      }

      // Track previous fingertip only while inside the zone so re-entry never fires a stale crossing
      if (isInZone) {
        this._prevFingerY = tip.y;
        this._prevFingerX = tip.x;
        this._prevFingerTime = now;
      } else {
        this._resetFingerState();
      }

      strummingData = {
        screenLandmarks,
        rawLandmarks,
        rawIndexTip: { x: tip.x, y: tip.y },
        screenPos: { x: screenNormX, y: screenNormY },
        thumbScreenPos: thumbTip,
        indexScreenPos: indexTip,
        isInZone,
        strumming: isStrumming,
        confidence,
        mpCategory,
      };
      this._lastStrummingData = strummingData;
      this._lastStrummingTime = now;
    } else if (this._lastStrummingData && now - this._lastStrummingTime < GRACE_MS) {
      strummingData = this._lastStrummingData;
    } else {
      this._smoothedHands.strumming = null;
      this._lastStrummingData = null;
      this._resetFingerState();
    }

    // Emit dual-hand update including stabilized chord sign
    this._onHandUpdate({
      frettingHand: frettingData,
      strummingHand: strummingData,
      detectedChord,
      handsCount: results.landmarks.length,
      isInZone: strummingData?.isInZone || false,
      strumming: isStrumming,
      screenPos: strummingData?.screenPos || null,
    });

    return results;
  }

  getDebugInfo() {
    return {
      delegate: this._delegate,
      modelSource: this._modelSource,
      historyLength: this._strumHistory.length,
      strumZone: { ...this._strumZone },
      fretZone: { ...this._fretZone },
      lastStrum: this._lastStrum,
    };
  }
}

export default HandTrackingService;
