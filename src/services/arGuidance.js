/**
 * ARGuidanceService - Lighting & Body-to-Guitar Distance Analyzer
 * for the ARmonize AR Guitar Simulator.
 *
 * 1. Lighting Analysis:
 *    Samples the live <video> element onto a tiny 32x24 offscreen canvas
 *    (Rec. 709 perceived luminance + dark-pixel ratio) with EMA smoothing and
 *    hysteresis to detect when the environment is too dark or dim.
 *
 * 2. Body-to-Guitar Distance Analysis ("Step Back" / "Move Closer" / "Aligned"):
 *    - Primary: Optional lightweight MediaPipe PoseLandmarker (lite, ~4 Hz)
 *      measuring shoulder width (landmarks 11 & 12) relative to the AR guitar's
 *      rendered span on screen, so distance works even before raising hands.
 *    - Fallback / Fusion: Uses live MediaPipe HandLandmarker palm size &
 *      two-hand span relative to the AR guitar scale (works 100% offline).
 */

import { PoseLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

const LOCAL_WASM_PATH = '/mediapipe/wasm';
const CDN_WASM_PATH = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm';
const LOCAL_POSE_MODEL_PATH = '/mediapipe/models/pose_landmarker_lite.task';
const CDN_POSE_MODEL_PATH =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Lighting luminance thresholds (0–255 Rec. 709 scale) with hysteresis
const LUMA_TOO_DARK_ENTER = 46;
const LUMA_TOO_DARK_EXIT = 58;
const LUMA_LOW_LIGHT_ENTER = 70;
const LUMA_LOW_LIGHT_EXIT = 82;

// Ideal body-to-guitar fitRatio range (1.0 = body fits AR guitar ideally)
// > TOO_CLOSE_ENTER => user is too close (needs to step back / umatras)
// < TOO_FAR_ENTER   => user is too far   (needs to move closer / umabante)
const FIT_TOO_CLOSE_ENTER = 1.28;
const FIT_TOO_CLOSE_EXIT = 1.16;
const FIT_TOO_FAR_ENTER = 0.72;
const FIT_TOO_FAR_EXIT = 0.82;

// Camera auto-exposure warm-up grace period (ms) before flagging darkness
const CAMERA_WARMUP_MS = 1200;

export class ARGuidanceService {
  constructor() {
    this._sampleCanvas = null;
    this._sampleCtx = null;
    this._sampleW = 32;
    this._sampleH = 24;

    this._poseLandmarker = null;
    this._poseReady = false;
    this._poseFailed = false;
    this._poseInitPromise = null;
    this._lastPoseTimestamp = 0;
    this._lastPoseDetectAt = 0;
    this._lastPoseResult = null;
    this._lastPoseSeenAt = 0;

    // Smoothed metrics
    this._smoothedLuma = null;
    this._lightingStatus = 'good'; // 'good' | 'low_light' | 'too_dark'
    this._smoothedFitRatio = null;
    this._distanceStatus = 'unknown'; // 'unknown' | 'too_close' | 'too_far' | 'aligned'
    this._distanceSource = 'none'; // 'none' | 'pose' | 'hands'
    this._horizontalOffset = 0; // -1 (left) .. 0 (center) .. +1 (right)
    this._streamStartedAt = 0;
  }

  resetSession() {
    this._streamStartedAt = performance.now();
    this._smoothedLuma = null;
    this._lightingStatus = 'good';
    this._smoothedFitRatio = null;
    this._distanceStatus = 'unknown';
    this._distanceSource = 'none';
    this._horizontalOffset = 0;
    this._lastPoseResult = null;
    this._lastPoseSeenAt = 0;
  }

  _ensureSampleCanvas() {
    if (this._sampleCanvas && this._sampleCtx) return true;
    if (typeof document === 'undefined') return false;
    this._sampleCanvas = document.createElement('canvas');
    this._sampleCanvas.width = this._sampleW;
    this._sampleCanvas.height = this._sampleH;
    this._sampleCtx = this._sampleCanvas.getContext('2d', { willReadFrequently: true });
    return Boolean(this._sampleCtx);
  }

  /**
   * Lazily initializes MediaPipe PoseLandmarker (lite) in the background.
   * Safe if offline: fails silently and falls back to hand-scale distance.
   */
  async initPoseOptional() {
    if (this._poseReady || this._poseFailed) return this._poseReady;
    if (this._poseInitPromise) return this._poseInitPromise;

    this._poseInitPromise = (async () => {
      try {
        let vision;
        try {
          vision = await FilesetResolver.forVisionTasks(LOCAL_WASM_PATH);
        } catch {
          vision = await FilesetResolver.forVisionTasks(CDN_WASM_PATH);
        }

        // Check if local pose model exists; otherwise use Google Storage CDN
        let modelPath = CDN_POSE_MODEL_PATH;
        try {
          const headRes = await fetch(LOCAL_POSE_MODEL_PATH, { method: 'HEAD' });
          if (headRes.ok) {
            const ct = headRes.headers.get('content-type') || '';
            if (!ct.includes('text/html')) {
              modelPath = LOCAL_POSE_MODEL_PATH;
            }
          }
        } catch {
          // Use CDN path
        }

        const baseOpts = {
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        };

        try {
          this._poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelPath, delegate: 'GPU' },
            ...baseOpts,
          });
        } catch {
          this._poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelPath, delegate: 'CPU' },
            ...baseOpts,
          });
        }

        this._poseReady = true;
        return true;
      } catch (err) {
        // Offline or unsupported: gracefully fall back to hand-scale distance
        this._poseFailed = true;
        console.info('PoseLandmarker optional init skipped (using hand-scale distance):', err?.message || err);
        return false;
      }
    })();

    return this._poseInitPromise;
  }

  /**
   * Samples live video brightness on a 32x24 offscreen canvas.
   * Returns { brightness: 0..255, darkRatio: 0..1, lightingStatus: 'good'|'low_light'|'too_dark' }
   */
  analyzeLighting(video, now = performance.now()) {
    if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
      return {
        brightness: this._smoothedLuma ?? 128,
        darkRatio: 0,
        lightingStatus: 'good',
      };
    }

    if (!this._streamStartedAt) {
      this._streamStartedAt = now;
    }

    if (!this._ensureSampleCanvas()) {
      return { brightness: 128, darkRatio: 0, lightingStatus: 'good' };
    }

    try {
      this._sampleCtx.drawImage(video, 0, 0, this._sampleW, this._sampleH);
      const { data } = this._sampleCtx.getImageData(0, 0, this._sampleW, this._sampleH);
      const pixelCount = this._sampleW * this._sampleH;

      let lumaSum = 0;
      let darkPixels = 0;
      // Weight center 60% of frame slightly higher since user is in center
      for (let i = 0; i < data.length; i += 4) {
        const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        lumaSum += luma;
        if (luma < 45) darkPixels++;
      }

      const avgLuma = lumaSum / pixelCount;
      const darkRatio = darkPixels / pixelCount;

      if (this._smoothedLuma === null) {
        this._smoothedLuma = avgLuma;
      } else {
        this._smoothedLuma = this._smoothedLuma * 0.72 + avgLuma * 0.28;
      }

      // Wait for webcam auto-exposure warm-up before alerting
      if (now - this._streamStartedAt < CAMERA_WARMUP_MS) {
        return {
          brightness: Math.round(this._smoothedLuma),
          darkRatio,
          lightingStatus: 'good',
        };
      }

      const luma = this._smoothedLuma;
      if (this._lightingStatus === 'too_dark') {
        if (luma >= LUMA_LOW_LIGHT_EXIT) {
          this._lightingStatus = 'good';
        } else if (luma >= LUMA_TOO_DARK_EXIT) {
          this._lightingStatus = 'low_light';
        }
      } else if (this._lightingStatus === 'low_light') {
        if (luma < LUMA_TOO_DARK_ENTER || (luma < 52 && darkRatio > 0.72)) {
          this._lightingStatus = 'too_dark';
        } else if (luma >= LUMA_LOW_LIGHT_EXIT) {
          this._lightingStatus = 'good';
        }
      } else {
        if (luma < LUMA_TOO_DARK_ENTER || (luma < 52 && darkRatio > 0.72)) {
          this._lightingStatus = 'too_dark';
        } else if (luma < LUMA_LOW_LIGHT_ENTER) {
          this._lightingStatus = 'low_light';
        }
      }

      return {
        brightness: Math.round(luma),
        darkRatio,
        lightingStatus: this._lightingStatus,
      };
    } catch {
      return {
        brightness: this._smoothedLuma ?? 128,
        darkRatio: 0,
        lightingStatus: this._lightingStatus,
      };
    }
  }

  /**
   * Runs lightweight PoseLandmarker detection (~4 Hz) and fuses with hand landmarks
   * to estimate whether the user's body matches the AR guitar's size on screen.
   */
  analyzeDistance(video, handData, now = performance.now()) {
    const vidW = video?.videoWidth || 16;
    const vidH = video?.videoHeight || 9;
    const aspect = vidW / Math.max(1, vidH);

    // 1. Lightweight PoseLandmarker check (~4 Hz)
    if (
      this._poseReady &&
      this._poseLandmarker &&
      video &&
      video.readyState >= 2 &&
      !video.paused &&
      !video.ended &&
      now - this._lastPoseDetectAt >= 240
    ) {
      this._lastPoseDetectAt = now;
      const ts = Math.max(Math.round(now), this._lastPoseTimestamp + 1);
      this._lastPoseTimestamp = ts;
      try {
        const res = this._poseLandmarker.detectForVideo(video, ts);
        if (res?.landmarks?.length > 0) {
          this._lastPoseResult = res.landmarks[0];
          this._lastPoseSeenAt = now;
        }
      } catch {
        // Ignore transient MediaPipe video frame errors
      }
    }

    // Ideal AR guitar dimensions in normalized visible screen coordinates:
    // defaultScale = min((visW * 0.64) / 770, (visH * 0.46) / 276)
    // In normalized width units (visW = 1, visH = 1/aspect):
    const guitarScaleNorm = Math.min(0.64 / 770, (0.46 / aspect) / 276);
    const guitarWidthNorm = 770 * guitarScaleNorm; // ~0.55–0.64 of frame width
    const neckWidthNorm = 50 * guitarScaleNorm;    // ~0.036–0.042 of frame width

    let rawFitRatio = null;
    let source = 'none';
    let horizontalOffset = 0;

    // 2. Primary: Torso / Shoulder width from PoseLandmarker (recent within 900ms)
    if (this._lastPoseResult && now - this._lastPoseSeenAt < 900) {
      const lm = this._lastPoseResult;
      const leftShoulder = lm[11];
      const rightShoulder = lm[12];
      const visL = leftShoulder?.visibility ?? 1;
      const visR = rightShoulder?.visibility ?? 1;

      if (leftShoulder && rightShoulder && visL > 0.45 && visR > 0.45) {
        const dx = leftShoulder.x - rightShoulder.x;
        const dy = (leftShoulder.y - rightShoulder.y) / aspect;
        const shoulderWidthNorm = Math.hypot(dx, dy);

        // Ideal shoulder width relative to AR guitar width is ~0.62
        // (torso sits comfortably behind the guitar body + lower neck)
        const idealShoulderNorm = guitarWidthNorm * 0.62;
        if (idealShoulderNorm > 0.01 && shoulderWidthNorm > 0.05) {
          rawFitRatio = shoulderWidthNorm / idealShoulderNorm;
          source = 'pose';
          // Screen-mirrored center X (0.5 is dead center)
          const rawCenterX = (leftShoulder.x + rightShoulder.x) * 0.5;
          const screenCenterX = 1 - rawCenterX;
          horizontalOffset = (screenCenterX - 0.5) * 2;
        }
      }
    }

    // 3. Fallback / Refinement: Hand palm size & two-hand span (works 100% offline)
    const leftHand = handData?.frettingHand;
    const rightHand = handData?.strummingHand;
    const activeHands = [leftHand, rightHand].filter(Boolean);

    if (rawFitRatio === null && activeHands.length > 0) {
      let palmSum = 0;
      let palmCount = 0;
      let centerXSum = 0;

      for (const hand of activeHands) {
        const slm = hand.screenLandmarks;
        if (!slm || slm.length < 18) continue;
        // Wrist (0) to Middle MCP (9) in aspect-corrected width units
        const wristToMid = Math.hypot(
          slm[9].x - slm[0].x,
          (slm[9].y - slm[0].y) / aspect
        );
        // Index MCP (5) to Pinky MCP (17)
        const palmWidth = Math.hypot(
          slm[5].x - slm[17].x,
          (slm[5].y - slm[17].y) / aspect
        );
        const palmMetric = wristToMid * 0.65 + palmWidth * 0.35;
        if (palmMetric > 0.01) {
          palmSum += palmMetric;
          palmCount++;
          centerXSum += slm[9].x;
        }
      }

      if (palmCount > 0) {
        const avgPalmNorm = palmSum / palmCount;
        // Ideal palm metric is ~2.1x the rendered guitar neck width
        const idealPalmNorm = neckWidthNorm * 2.15;
        let handRatio = avgPalmNorm / Math.max(0.01, idealPalmNorm);

        // If both hands are visible, also factor in their horizontal span vs guitar span
        if (leftHand?.screenLandmarks?.[9] && rightHand?.screenLandmarks?.[9]) {
          const spanNorm = Math.hypot(
            rightHand.screenLandmarks[9].x - leftHand.screenLandmarks[9].x,
            (rightHand.screenLandmarks[9].y - leftHand.screenLandmarks[9].y) / aspect
          );
          const idealSpanNorm = 260 * guitarScaleNorm;
          if (spanNorm > 0.08 && idealSpanNorm > 0.01) {
            const spanRatio = spanNorm / idealSpanNorm;
            handRatio = handRatio * 0.7 + spanRatio * 0.3;
          }
        }

        rawFitRatio = handRatio;
        source = 'hands';
        horizontalOffset = ((centerXSum / palmCount) - 0.5) * 2;
      }
    }

    if (rawFitRatio === null) {
      // Decay back to unknown if no body/hands seen for a while
      this._distanceSource = 'none';
      this._distanceStatus = 'unknown';
      return {
        distanceStatus: 'unknown',
        fitRatio: null,
        source: 'none',
        horizontalOffset: 0,
      };
    }

    // Clamp extreme outliers & smooth with EMA
    const clampedFit = Math.max(0.35, Math.min(2.0, rawFitRatio));
    if (this._smoothedFitRatio === null) {
      this._smoothedFitRatio = clampedFit;
    } else {
      this._smoothedFitRatio = this._smoothedFitRatio * 0.72 + clampedFit * 0.28;
    }

    this._distanceSource = source;
    this._horizontalOffset = this._horizontalOffset * 0.75 + horizontalOffset * 0.25;

    // Apply hysteresis so the prompt doesn't rapidly toggle near boundaries
    const fit = this._smoothedFitRatio;
    if (this._distanceStatus === 'too_close') {
      if (fit < FIT_TOO_FAR_ENTER) {
        this._distanceStatus = 'too_far';
      } else if (fit <= FIT_TOO_CLOSE_EXIT) {
        this._distanceStatus = 'aligned';
      }
    } else if (this._distanceStatus === 'too_far') {
      if (fit > FIT_TOO_CLOSE_ENTER) {
        this._distanceStatus = 'too_close';
      } else if (fit >= FIT_TOO_FAR_EXIT) {
        this._distanceStatus = 'aligned';
      }
    } else {
      if (fit > FIT_TOO_CLOSE_ENTER) {
        this._distanceStatus = 'too_close';
      } else if (fit < FIT_TOO_FAR_ENTER) {
        this._distanceStatus = 'too_far';
      } else {
        this._distanceStatus = 'aligned';
      }
    }

    return {
      distanceStatus: this._distanceStatus,
      fitRatio: Number(this._smoothedFitRatio.toFixed(2)),
      source: this._distanceSource,
      horizontalOffset: Number(this._horizontalOffset.toFixed(2)),
    };
  }

  destroy() {
    if (this._poseLandmarker) {
      try {
        this._poseLandmarker.close();
      } catch {
        /* ignore */
      }
      this._poseLandmarker = null;
    }
    this._poseReady = false;
    this._poseInitPromise = null;
    this._sampleCanvas = null;
    this._sampleCtx = null;
  }
}

export default ARGuidanceService;
