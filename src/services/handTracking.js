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

// Default Strum Zone (Over guitar soundhole on LEFT side of mirrored selfie view)
export const DEFAULT_STRUM_ZONE = {
  x: 0.12,
  y: 0.36,
  width: 0.36,
  height: 0.46,
};

// Default Fretboard Zone (Over tilted guitar neck on RIGHT side of mirrored selfie view)
export const DEFAULT_FRET_ZONE = {
  x: 0.46,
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
// Vertical travel (normalized) for an "air strum" sweep that doesn't cross the drawn strings
const AIR_STRUM_MIN_DY = 0.03;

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
    const { onStrum, onHandUpdate, strumZone, fretZone, debugMode } = options;

    this._onStrum = onStrum || (() => {});
    this._onHandUpdate = onHandUpdate || (() => {});
    this._strumZone = { ...DEFAULT_STRUM_ZONE, ...strumZone };
    this._fretZone = { ...DEFAULT_FRET_ZONE, ...fretZone };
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

    // Monotonic MediaPipe VIDEO-mode timestamp & frame dedup state
    this._lastDetectTimestamp = 0;
    this._lastVideoTime = -1;
    this._lastResults = null;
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

    const baseOptions = {
      runningMode: "VIDEO",
      numHands: 2,
      minHandDetectionConfidence: 0.45,
      minHandPresenceConfidence: 0.45,
      minTrackingConfidence: 0.45,
    };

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
  }

  getEngineInfo() {
    return {
      ready: !!this._handLandmarker,
      delegate: this._delegate,
      modelSource: this._modelSource,
    };
  }

  detectHands(videoElement, timestamp) {
    if (!this._handLandmarker) {
      throw new Error("HandTrackingService not initialized – call init() first");
    }

    // Skip redundant MediaPipe inference if webcam hasn't decoded a new video frame yet
    if (
      this._lastResults &&
      typeof videoElement.currentTime === "number" &&
      videoElement.currentTime === this._lastVideoTime
    ) {
      return this._lastResults;
    }
    this._lastVideoTime = videoElement.currentTime;

    // MediaPipe VIDEO mode requires strictly monotonically increasing integer ms timestamps
    const intTs = Math.max(this._lastDetectTimestamp + 1, Math.round(timestamp));
    this._lastDetectTimestamp = intTs;

    const results = this._handLandmarker.detectForVideo(videoElement, intTs);
    this._lastResults = results;
    return results;
  }

  destroy() {
    if (this._handLandmarker) {
      this._handLandmarker.close();
      this._handLandmarker = null;
    }
    this._strumHistory = [];
    this._stringCooldowns.clear();
    this._lastResults = null;
    this._resetFingerState();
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

  processFrame(videoElement, timestamp) {
    if (!videoElement || videoElement.videoWidth === 0 || videoElement.videoHeight === 0) {
      return null;
    }

    const results = this.detectHands(videoElement, timestamp);

    if (!results || !results.landmarks || results.landmarks.length === 0) {
      this._strumHistory = [];
      this._resetFingerState();
      this._onHandUpdate({
        frettingHand: null,
        strummingHand: null,
        handsCount: 0,
        isInZone: false,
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

    // Classify hands in mirrored selfie view:
    // Left side of screen = Strumming Hand (over soundhole/body)
    // Right side of screen = Fretting Hand (on tilted neck, SILENT)
    if (processedHands.length === 1) {
      const hand = processedHands[0];
      const insideStrum = this.isInStrumZoneRaw(hand.rawIndexTip.x, hand.rawIndexTip.y);

      // Single hand on neck side (> 0.52) and outside strum zone is Fretting Hand (silent)
      if (!insideStrum && hand.centerX > 0.52) {
        frettingHand = hand;
        strummingHand = null;
      } else {
        strummingHand = hand;
        frettingHand = null;
      }
    } else {
      // 2 Hands: Leftmost on screen = Strumming (over soundhole), Rightmost = Fretting (on neck, silent)
      processedHands.sort((a, b) => a.centerX - b.centerX);
      if (processedHands[0].centerX <= 0.62) {
        strummingHand = processedHands[0];
      }
      frettingHand = processedHands[1];
    }

    // ── 1. Process Fretting Hand (Right side of selfie screen - Always Silent) ──
    let frettingData = null;
    if (frettingHand) {
      const { screenLandmarks, rawLandmarks, indexTip, middleTip, ringTip, pinkyTip, thumbTip, confidence, mpCategory } = frettingHand;
      const inFretArea = this.isInFretZone(indexTip.x, indexTip.y);

      let hoveredFret = null;
      if (indexTip.x >= 0.46 && indexTip.x <= 0.94) {
        // Nut is on the far right (~0.94), higher frets move inward toward the soundhole (~0.46)
        const normFretPos = (0.94 - indexTip.x) / (0.94 - 0.46);
        hoveredFret = Math.max(1, Math.min(5, Math.ceil(normFretPos * 5)));
      }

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
        inFretArea,
        hoveredFret,
        confidence,
        mpCategory,
      };
    }

    // ── 2. Process Strumming Hand (Right Hand) ──
    let strummingData = null;
    let isStrumming = false;

    if (strummingHand) {
      const { screenLandmarks, rawLandmarks, rawIndexTip, indexTip, thumbTip, pickPoint, confidence, mpCategory } = strummingHand;
      const screenNormX = pickPoint.x;
      const screenNormY = pickPoint.y;

      // Index fingertip (landmark 8) in raw, unmirrored MediaPipe space drives strum detection
      const tip = rawIndexTip;
      const tipScreenX = 1 - tip.x;
      const isInZone = this.isInStrumZoneRaw(tip.x, tip.y);
      const now = performance.now();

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
          const velocity = (Math.abs(dy) * videoHeight) / dt; // px per ms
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
          const chordReady = now - this._lastChordStrumTime >= this._cooldownMs;
          const fastSweep = velocity >= this._minVelocityThreshold;

          const emit = (event) => {
            isStrumming = true;
            this._lastStrum = event;
            this._onStrum(event);
          };

          if (ready.length >= 2 && fastSweep && chordReady) {
            // Fast sweep across several strings in one frame = full chord strum
            this._lastChordStrumTime = now;
            ready.forEach((i) => this._stringCooldowns.set(i, now));
            emit({ stringIndex: ready[0], direction, velocity: volume, isChordStrum: true, timestamp: now });
          } else if (ready.length > 0) {
            // Slow, deliberate movement = individual string plucks
            ready.forEach((i) => {
              this._stringCooldowns.set(i, now);
              emit({ stringIndex: i, direction, velocity: volume, isChordStrum: false, timestamp: now });
            });
          } else if (
            crossed.length === 0 &&
            fastSweep &&
            chordReady &&
            Math.abs(dy) >= AIR_STRUM_MIN_DY
          ) {
            // Air-strum fallback: big fast sweep inside the zone that misses the drawn strings
            this._lastChordStrumTime = now;
            emit({ stringIndex: 0, direction, velocity: volume, isChordStrum: true, timestamp: now });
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
    } else {
      this._resetFingerState();
    }

    // Emit dual-hand update
    this._onHandUpdate({
      frettingHand: frettingData,
      strummingHand: strummingData,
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
