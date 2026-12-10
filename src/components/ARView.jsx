import React, { useEffect, useRef } from 'react';
import { Sun, ZoomIn, ZoomOut, CheckCircle2 } from 'lucide-react';
import { DEFAULT_STRUM_ZONE, HAND_CONNECTIONS, toRawZone } from '../services/handTracking';
import { getColorBlindPalette } from '../services/colorBlindConfig';
import { getChordById } from '../data/chords';
import {
  evaluateChordPlacement,
  getDefaultDraggedFingers,
  recognizeBasicChordFromFingertips,
  screenToGuitarLocal,
} from '../services/chordAssessment';
import { useARGuidance } from '../hooks/useARGuidance';
import accessibilityAudio from '../services/accessibilityAudio';

export function ARView({
  videoRef,
  canvasRef,
  stream = null,
  isCameraOn = true,
  cameraLoading = false,
  cameraError = null,
  onRetryCamera = null,
  trackingStatus = 'idle',
  trackingError = null,
  trackingDelegate = null,
  onRetryTracking = null,
  handData,
  handDataRef = null,
  activeChord,
  instrument,
  strumZone = DEFAULT_STRUM_ZONE,
  debugMode = false,
  colorBlindMode = 'standard',
  theme = 'dark',
  lowVisionMode = false,
  lowVisionDimmer = 0.82,
  audioCues = false,
  hapticFeedback = true,
  lastStrumFeedback = null,
  onStringPositionsCalculated = null,
  onDirectStrum = null,
  anchorMode = 'fixed', // 'fixed' (locked guitar) | 'dynamic' (follows hands)
  assessmentConfig = null,
  onAssessmentEval = null,
  onAssessmentFingerDrop = null,
  assessmentResetNonce = 0,
  liveFretboardChordRef = null,
  onFretboardChordDetected = null,
}) {
  const animFrameRef = useRef(null);
  const vibratingStringsRef = useRef(new Map());
  const strumRipplesRef = useRef([]);
  const strumTrailRef = useRef([]);
  const fpsRef = useRef({ lastTime: performance.now(), frames: 0, fps: 60 });
  const lastReportedStringsRef = useRef([]);
  const lastAssessmentSyncRef = useRef(0);
  const fretChordBufRef = useRef([]);
  const stabilizedFretChordRef = useRef({ chord: null, lastMatchTime: 0 });
  const lastNotifiedFretChordIdRef = useRef(null);

  // Live AR lighting & body-to-guitar distance analyzer
  const hasActiveCameraStream = Boolean(isCameraOn && stream);
  const { guidance, guidanceRef } = useARGuidance(videoRef, handDataRef, hasActiveCameraStream);

  // Phase 2 HCI: Stereo Audio Radar & Haptics for AR Lighting/Distance
  useEffect(() => {
    if (!hasActiveCameraStream) return;
    if (!audioCues) return;
    accessibilityAudio.announceGuidance(guidance);
  }, [
    hasActiveCameraStream,
    audioCues,
    guidance.lightingStatus,
    guidance.distanceStatus,
    guidance.justAligned,
    guidance.horizontalOffset,
  ]);

  // Phase 2 HCI: Debounced Strum-Zone Entry / Exit Earcon + Haptic Pulse
  const isHandInStrumZone = Boolean(handData?.strummingHand?.isInZone);
  const prevInZoneRef = useRef(false);
  const zoneDebounceRef = useRef(null);

  useEffect(() => {
    if (!hasActiveCameraStream) {
      prevInZoneRef.current = false;
      if (zoneDebounceRef.current) {
        clearTimeout(zoneDebounceRef.current);
        zoneDebounceRef.current = null;
      }
      return;
    }

    if (isHandInStrumZone === prevInZoneRef.current) return;

    if (zoneDebounceRef.current) clearTimeout(zoneDebounceRef.current);
    // 180ms stability window prevents rapid boundary jitter chimes
    zoneDebounceRef.current = setTimeout(() => {
      if (isHandInStrumZone !== prevInZoneRef.current) {
        prevInZoneRef.current = isHandInStrumZone;
        if (audioCues || (hapticFeedback && lowVisionMode)) {
          accessibilityAudio.announceZoneTransition(isHandInStrumZone);
        }
      }
      zoneDebounceRef.current = null;
    }, 180);

    return () => {
      if (zoneDebounceRef.current) {
        clearTimeout(zoneDebounceRef.current);
        zoneDebounceRef.current = null;
      }
    };
  }, [hasActiveCameraStream, isHandInStrumZone, audioCues, hapticFeedback, lowVisionMode]);

  const latestPropsRef = useRef({
    handData,
    handDataRef,
    activeChord,
    instrument,
    strumZone,
    debugMode,
    anchorMode,
    colorBlindMode,
    theme,
    lowVisionMode,
    lowVisionDimmer,
    hasCameraStream: hasActiveCameraStream,
    onStringPositionsCalculated,
    trackingDelegate,
    trackingStatus,
    assessmentConfig,
    onAssessmentEval,
    onAssessmentFingerDrop,
    guidanceRef,
    liveFretboardChordRef,
    onFretboardChordDetected,
  });
  latestPropsRef.current = {
    handData,
    handDataRef,
    activeChord,
    instrument,
    strumZone,
    debugMode,
    anchorMode,
    colorBlindMode,
    theme,
    lowVisionMode,
    lowVisionDimmer,
    hasCameraStream: hasActiveCameraStream,
    onStringPositionsCalculated,
    trackingDelegate,
    trackingStatus,
    assessmentConfig,
    onAssessmentEval,
    onAssessmentFingerDrop,
    guidanceRef,
    liveFretboardChordRef,
    onFretboardChordDetected,
  };

  // Smooth anti-jitter pose state + tracking hold persistence
  const poseRef = useRef({
    soundholeX: 0,
    soundholeY: 0,
    angle: 0.17, // Natural +10° UP-LEFT neck tilt (Neck LEFT, Body/Soundhole RIGHT)
    scale: 1.0,
    initialized: false,
    lastTrackedTime: 0,
    heldX: 0,
    heldY: 0,
    heldAngle: 0.17,
    heldScale: 1.0,
  });

  const pointerDragRef = useRef({ isDown: false, lastY: 0, startY: 0 });
  const containerRef = useRef(null);
  const viewportRef = useRef({ width: 1, height: 1, visX: 0, visY: 0, displayScale: 1 });
  const draggedFingersRef = useRef({});
  const activeDragFingerRef = useRef(null);

  // Reset draggable fingertips whenever the assessment chord or reset nonce changes
  useEffect(() => {
    if (assessmentConfig?.isActive && activeChord) {
      draggedFingersRef.current = getDefaultDraggedFingers(
        activeChord,
        instrument?.stringCount || 6
      );
      activeDragFingerRef.current = null;
    } else {
      draggedFingersRef.current = {};
      activeDragFingerRef.current = null;
    }
  }, [assessmentConfig?.isActive, activeChord?.id, instrument?.stringCount, assessmentResetNonce]);

  // Ensure MediaStream always attaches when <video> mounts or stream changes
  useEffect(() => {
    const video = videoRef?.current;
    if (!video) return;

    if (stream) {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      const tryPlay = () => {
        video.play().catch((err) => console.warn('Video play interrupted:', err));
      };
      if (video.readyState >= 1) {
        tryPlay();
      } else {
        video.onloadedmetadata = tryPlay;
      }
    } else {
      video.srcObject = null;
    }
  }, [videoRef, stream]);

  // Keep the canvas drawing buffer 1:1 with the live camera frame. Both <video> and <canvas>
  // use the same CSS (object-cover + scaleX(-1)), so identical buffer sizes mean identical
  // cropping/scaling and MediaPipe's normalized landmarks line up exactly with the video.
  useEffect(() => {
    const video = videoRef?.current;
    const canvas = canvasRef?.current;
    if (!video || !canvas) return;

    const syncCanvasToVideo = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      // Cap backing buffer to 960px wide (preserving exact video aspect ratio) so 1080p/4K
      // cameras stay silky smooth on mobile GPUs while keeping 1:1 landmark alignment.
      const scale = video.videoWidth > 960 ? 960 / video.videoWidth : 1;
      const targetW = Math.round(video.videoWidth * scale);
      const targetH = Math.round(video.videoHeight * scale);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        poseRef.current.initialized = false;
      }
    };

    video.addEventListener('loadeddata', syncCanvasToVideo);
    video.addEventListener('resize', syncCanvasToVideo);
    if (video.readyState >= 2) syncCanvasToVideo();

    return () => {
      video.removeEventListener('loadeddata', syncCanvasToVideo);
      video.removeEventListener('resize', syncCanvasToVideo);
    };
  }, [videoRef, canvasRef, stream]);

  // Vibration triggers (damped standing-wave physics + directional stagger + muted "chk" shudder)
  useEffect(() => {
    if (lastStrumFeedback) {
      const {
        stringIndex = 0,
        velocity = 0.8,
        direction = 'down',
        isChordStrum = false,
        isMuted = false,
        playedChordId = null,
      } = lastStrumFeedback;
      const stringCount = instrument?.stringCount || 6;
      const clampedVel = Math.max(0.25, Math.min(1, velocity));
      const staggerMs = 25 - clampedVel * 10; // 15ms–25ms matching AudioEngine
      const chordRef = playedChordId ? getChordById(playedChordId) : activeChord;
      const baseTime = performance.now();

      if (isMuted) {
        // Tight percussive damped string shudder ("chk")
        for (let i = 0; i < stringCount; i++) {
          const orderIdx = direction === 'up' ? stringCount - 1 - i : i;
          vibratingStringsRef.current.set(i, {
            startTime: baseTime + orderIdx * 7,
            intensity: clampedVel * 0.45,
            freq: 34 + i * 5,
            duration: 0.12,
            decayRate: 24,
          });
        }
      } else if (isChordStrum) {
        let step = 0;
        for (let n = 0; n < stringCount; n++) {
          const idx = direction === 'up' ? stringCount - 1 - n : n;
          const strState = chordRef?.strings?.[idx];
          if (strState && strState.fret === -1) continue; // Muted strings in chord stay still
          vibratingStringsRef.current.set(idx, {
            startTime: baseTime + step * staggerMs,
            intensity: Math.min(1.25, Math.max(0.42, clampedVel)),
            freq: 16 + idx * 5.5,
            duration: 0.68,
            decayRate: 5.2,
          });
          step++;
        }
      } else {
        vibratingStringsRef.current.set(stringIndex, {
          startTime: baseTime,
          intensity: Math.min(1.25, Math.max(0.42, clampedVel)),
          freq: 18 + stringIndex * 6,
          duration: 0.65,
          decayRate: 5.4,
        });
      }

      if (canvasRef.current) {
        const pose = poseRef.current;
        const activePalette = getColorBlindPalette(
          latestPropsRef.current.colorBlindMode,
          latestPropsRef.current.theme
        );
        strumRipplesRef.current.push({
          x: pose.soundholeX,
          y: pose.soundholeY,
          radius: 15,
          maxRadius: isMuted ? 68 : 110,
          alpha: isMuted ? 0.75 : 1,
          color: isMuted
            ? activePalette.muteHex
            : direction === 'down'
              ? activePalette.primaryHex
              : activePalette.perfectHex,
          direction,
          isMuted,
        });
      }
    }
  }, [lastStrumFeedback, instrument, activeChord]);

  // Main Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isRunning = true;

    const render = () => {
      if (!isRunning) return;

      const {
        handData: propHandData,
        handDataRef: curHandDataRef,
        activeChord: curActiveChord,
        instrument: curInstrument,
        strumZone: curStrumZone,
        debugMode: curDebugMode,
        anchorMode: curAnchorMode,
        colorBlindMode: curColorBlindMode,
        theme: curTheme,
        lowVisionMode: curLowVisionMode,
        hasCameraStream: curHasCameraStream,
        onStringPositionsCalculated: curOnStrings,
        trackingDelegate: curDelegate,
        assessmentConfig: curAssessmentConfig,
        onAssessmentEval: curOnAssessmentEval,
        guidanceRef: curGuidanceRef,
        liveFretboardChordRef: curLiveFretboardChordRef,
        onFretboardChordDetected: curOnFretboardChordDetected,
      } = latestPropsRef.current;
      const curGuidance = curGuidanceRef?.current || null;

      // Read live 60Hz landmarks from mutable ref when available (zero React re-render lag)
      const curHandData = curHandDataRef?.current ?? propHandData;

      // Buffer size: aspect-matched to video (capped at 960px wide), otherwise element size.
      const video = videoRef?.current;
      const hasVideoFrame = !!(curHasCameraStream && video && video.videoWidth > 0 && video.videoHeight > 0);
      const vidScale = hasVideoFrame && video.videoWidth > 960 ? 960 / video.videoWidth : 1;
      const targetW = hasVideoFrame ? Math.round(video.videoWidth * vidScale) : canvas.clientWidth || window.innerWidth;
      const targetH = hasVideoFrame ? Math.round(video.videoHeight * vidScale) : canvas.clientHeight || window.innerHeight;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        poseRef.current.initialized = false;
      }

      const width = canvas.width;
      const height = canvas.height;

      // object-cover may crop the buffer; compute the visible region (in buffer pixels) so
      // default guitar placement and HUD layout stay on-screen on any aspect ratio.
      const clientW = canvas.clientWidth || width;
      const clientH = canvas.clientHeight || height;
      const displayScale = Math.max(clientW / width, clientH / height) || 1;
      const visW = clientW / displayScale;
      const visH = clientH / displayScale;
      const visX = (width - visW) / 2;
      const visY = (height - visH) / 2;
      viewportRef.current = { width, height, visX, visY, displayScale };

      const now = performance.now();

      // FPS tracking
      fpsRef.current.frames++;
      if (now - fpsRef.current.lastTime >= 1000) {
        fpsRef.current.fps = Math.round((fpsRef.current.frames * 1000) / (now - fpsRef.current.lastTime));
        fpsRef.current.frames = 0;
        fpsRef.current.lastTime = now;
      }

      ctx.clearRect(0, 0, width, height);

      const palette = getColorBlindPalette(curColorBlindMode, curTheme);
      const isLightBackdrop = curTheme === 'light' && !curHasCameraStream;
      const stringCount = curInstrument?.stringCount || 6;

      // ── Guitar Pose (Neck on LEFT angled UP-LEFT, Body & Soundhole on RIGHT) ──
      // Neck extends along -X and Canvas +Y is DOWN, so a POSITIVE angle tilts the neck UP-LEFT.
      const pose = poseRef.current;
      const defaultSoundholeX = visX + visW * 0.63;
      const defaultSoundholeY = visY + visH * 0.61;
      const defaultAngle = 0.17; // +10° natural UP-LEFT neck angle
      const defaultScale = Math.min((visW * 0.64) / 770, (visH * 0.46) / 276);

      if (!pose.initialized) {
        pose.soundholeX = defaultSoundholeX;
        pose.soundholeY = defaultSoundholeY;
        pose.angle = defaultAngle;
        pose.scale = defaultScale;
        pose.heldX = defaultSoundholeX;
        pose.heldY = defaultSoundholeY;
        pose.heldAngle = defaultAngle;
        pose.heldScale = defaultScale;
        pose.initialized = true;
      }

      let targetX = defaultSoundholeX;
      let targetY = defaultSoundholeY;
      let targetAngle = defaultAngle;
      let targetScale = defaultScale;
      let hasActiveAnchor = false;

      const leftHand = curHandData?.frettingHand;
      const rightHand = curHandData?.strummingHand;

      if (curAnchorMode === 'dynamic' && leftHand && rightHand) {
        const fLm = leftHand.screenLandmarks;
        const sLm = rightHand.screenLandmarks;
        // Fretting hand (LEFT side of screen)
        const fMcpX = ((fLm[5]?.x ?? fLm[0].x) + (fLm[13]?.x ?? fLm[0].x)) * 0.5;
        const fMcpY = ((fLm[5]?.y ?? fLm[0].y) + (fLm[13]?.y ?? fLm[0].y)) * 0.5;
        const fx = (fMcpX * 0.68 + (fLm[10]?.x ?? fMcpX) * 0.32) * width;
        const fy = (fMcpY * 0.68 + (fLm[10]?.y ?? fMcpY) * 0.32) * height;

        // Strumming hand (RIGHT side of screen)
        const sx = ((sLm[9]?.x ?? sLm[0].x) * 0.72 + sLm[0].x * 0.28) * width;
        const sy = ((sLm[9]?.y ?? sLm[0].y) * 0.72 + sLm[0].y * 0.28) * height;

        // Plausible posture: Fretting hand is to the LEFT of Strumming hand (fx < sx)
        if (fx < sx && sx - fx > visW * 0.14) {
          targetX = sx;
          targetY = sy;
          const rawAngle = Math.atan2(sy - fy, sx - fx);
          targetAngle = Math.max(-0.14, Math.min(0.48, rawAngle));
          const handDist = Math.hypot(sx - fx, sy - fy);
          targetScale = Math.max(defaultScale * 0.82, Math.min(defaultScale * 1.18, handDist / 260));
          hasActiveAnchor = true;
        }
      } else if (curAnchorMode === 'dynamic' && rightHand) {
        const sLm = rightHand.screenLandmarks;
        const sx = ((sLm[9]?.x ?? sLm[0].x) * 0.72 + sLm[0].x * 0.28) * width;
        const sy = ((sLm[9]?.y ?? sLm[0].y) * 0.72 + sLm[0].y * 0.28) * height;
        targetX = sx * 0.45 + defaultSoundholeX * 0.55;
        targetY = sy * 0.45 + defaultSoundholeY * 0.55;
        targetAngle = pose.heldAngle || defaultAngle;
        targetScale = defaultScale;
        hasActiveAnchor = true;
      }

      if (curAnchorMode === 'fixed') {
        // Locked guitar mode: stay completely stationary in natural playing posture
        pose.soundholeX = defaultSoundholeX;
        pose.soundholeY = defaultSoundholeY;
        pose.angle = defaultAngle;
        pose.scale = defaultScale;
      } else {
        if (hasActiveAnchor) {
          pose.lastTrackedTime = now;
          pose.heldX = targetX;
          pose.heldY = targetY;
          pose.heldAngle = targetAngle;
          pose.heldScale = targetScale;
        } else if (now - pose.lastTrackedTime < 480) {
          // Hold last tracked pose briefly during momentary hand blur/occlusion to prevent floating jumps
          targetX = pose.heldX;
          targetY = pose.heldY;
          targetAngle = pose.heldAngle;
          targetScale = pose.heldScale;
        }

        // Deadzone + adaptive exponential smoothing (eliminates micro-shake when holding a chord)
        const dx = targetX - pose.soundholeX;
        const dy = targetY - pose.soundholeY;
        const posDist = Math.hypot(dx, dy);
        if (posDist > 2.5) {
          const posAlpha = posDist > 24 ? 0.18 : 0.10;
          pose.soundholeX += dx * posAlpha;
          pose.soundholeY += dy * posAlpha;
        }

        const dAngle = targetAngle - pose.angle;
        if (Math.abs(dAngle) > 0.008) {
          pose.angle += dAngle * 0.10;
        }

        const dScale = targetScale - pose.scale;
        if (Math.abs(dScale) > 0.004) {
          pose.scale += dScale * 0.06;
        }
      }

      // Project each (tilted) string as a line in normalized screen space: { y, x0, slope }.
      // The tracker evaluates y at the fingertip's X, so crossings match the drawn strings.
      const stringPositions = [];
      const normSlope = (Math.tan(pose.angle) * width) / height;
      for (let i = 0; i < stringCount; i++) {
        const localY = -25 + (i / (stringCount - 1 || 1)) * 50;
        const screenPx = pose.soundholeX - Math.sin(pose.angle) * localY * pose.scale;
        const screenPy = pose.soundholeY + Math.cos(pose.angle) * localY * pose.scale;
        stringPositions.push({
          y: screenPy / height,
          x0: screenPx / width,
          slope: normSlope,
          pixelY: screenPy,
        });
      }

      // Only notify React when string positions shift meaningfully (avoids 60Hz React re-renders)
      if (curOnStrings) {
        const prev = lastReportedStringsRef.current;
        const changed =
          prev.length !== stringPositions.length ||
          stringPositions.some(
            (sp, idx) =>
              Math.abs(sp.y - (prev[idx]?.y ?? 0)) > 0.006 ||
              Math.abs(sp.x0 - (prev[idx]?.x0 ?? 0)) > 0.006 ||
              Math.abs(sp.slope - (prev[idx]?.slope ?? 0)) > 0.02
          );
        if (changed) {
          lastReportedStringsRef.current = stringPositions;
          curOnStrings(stringPositions);
        }
      }

      // ── Z-Layer 1: Left-hand palm sits BEHIND the guitar neck (occluded by neck) ──
      if (leftHand && (curDebugMode || palette.useShapeCues)) {
        drawFrettingHandBack(ctx, width, height, leftHand, palette);
      }

      // ── Z-Layer 2: Realistic 6-String Acoustic Guitar ──
      // The canvas is CSS-mirrored (scaleX(-1)) like the video. The guitar is authored in
      // screen space, so it's drawn inside a screen-space layer (cancels the CSS mirror for
      // this artwork + its text only). Hand landmarks & video occlusion are NOT flipped.
      ctx.save();
      enterScreenSpace(ctx, width);
      ctx.translate(pose.soundholeX, pose.soundholeY);
      ctx.rotate(pose.angle);
      ctx.scale(pose.scale, pose.scale);

      const instrumentId = curInstrument?.id || 'acoustic';

      // 1. Instrument-Aware Body, Wood Grain, Pickguard & Contours
      drawRealisticGuitarBody(ctx, palette, instrumentId);

      // 2. Soundhole & Rosette (Acoustic) OR Pickups & Hardware (Electric)
      drawSoundholeOrPickups(ctx, rightHand?.isInZone, palette, instrumentId, stringCount, curLowVisionMode);

      // 3. Sculpted Bridge, Saddle & Tail Hardware
      drawRealisticBridge(ctx, stringCount, palette, instrumentId);

      // Resolve live chord displayed on the AR fretboard:
      // In Assessment Mode, always evaluate real fingertip placement against the target chord.
      // Otherwise, when fretting hand is raised, illuminate its live finger-sign chord.
      const isAssessmentActive = Boolean(curAssessmentConfig?.isActive);
      const assessmentHideDots = Boolean(curAssessmentConfig?.hideDots);
      let liveAssessmentEval = null;

      if (isAssessmentActive && curActiveChord) {
        liveAssessmentEval = evaluateChordPlacement(
          curActiveChord,
          leftHand,
          pose,
          width,
          height,
          stringCount,
          draggedFingersRef.current
        );
        if (curOnAssessmentEval && now - lastAssessmentSyncRef.current >= 95) {
          lastAssessmentSyncRef.current = now;
          curOnAssessmentEval(liveAssessmentEval);
        }
      }

      // Real-time fingertip-on-fretboard basic chord recognition (G, C, D, Em, Am, E, A, Dm)
      let stabilizedFretboardChord = null;
      if (!isAssessmentActive && leftHand) {
        const rawFretMatch = recognizeBasicChordFromFingertips(
          leftHand,
          pose,
          width,
          height,
          stringCount
        );
        const rawKey = rawFretMatch?.id || null;
        const buf = fretChordBufRef.current;
        buf.push(rawKey);
        if (buf.length > 5) buf.shift();

        const keyCount = rawKey ? buf.filter((k) => k === rawKey).length : 0;
        if (rawFretMatch && keyCount >= 3) {
          stabilizedFretboardChord = rawFretMatch;
          stabilizedFretChordRef.current = { chord: rawFretMatch, lastMatchTime: now };
        } else if (
          stabilizedFretChordRef.current.chord &&
          now - stabilizedFretChordRef.current.lastMatchTime < 280
        ) {
          // Brief grace hold prevents momentary drops while adjusting fingers or strumming
          stabilizedFretboardChord = stabilizedFretChordRef.current.chord;
        } else if (!rawKey && buf.filter((k) => k === null).length >= 4) {
          stabilizedFretChordRef.current = { chord: null, lastMatchTime: 0 };
        }
      } else {
        fretChordBufRef.current = [];
        stabilizedFretChordRef.current = { chord: null, lastMatchTime: 0 };
      }

      if (curLiveFretboardChordRef) {
        curLiveFretboardChordRef.current = stabilizedFretboardChord;
      }
      const nextFretId = stabilizedFretboardChord?.id || null;
      if (nextFretId !== lastNotifiedFretChordIdRef.current) {
        lastNotifiedFretChordIdRef.current = nextFretId;
        if (curOnFretboardChordDetected) {
          curOnFretboardChordDetected(stabilizedFretboardChord);
        }
      }

      const detectedSign = stabilizedFretboardChord || curHandData?.detectedChord;
      const hasFrettingHand = Boolean(leftHand);
      const liveDetectedChordObj = detectedSign?.id ? getChordById(detectedSign.id) : null;
      const displayChord = isAssessmentActive
        ? (assessmentHideDots ? null : curActiveChord)
        : (hasFrettingHand ? liveDetectedChordObj : curActiveChord);
      const isChordIlluminated = isAssessmentActive
        ? Boolean(liveAssessmentEval?.isChordCorrect)
        : Boolean(hasFrettingHand && liveDetectedChordObj);
      const isTargetMatch = isAssessmentActive
        ? Boolean(liveAssessmentEval?.isChordCorrect)
        : Boolean(isChordIlluminated && curActiveChord && liveDetectedChordObj.id === curActiveChord.id);

      // 4. Rosewood/Ebony Fretboard, Pearl Inlays, Frets, Live Chord Banner & Illuminated Markers
      drawRealisticFretboard(
        ctx,
        stringCount,
        displayChord,
        leftHand,
        palette,
        isLightBackdrop,
        now,
        {
          hasFrettingHand,
          detectedSign,
          isChordIlluminated,
          isTargetMatch,
          targetChord: curActiveChord,
          instrumentId,
          isAssessmentActive,
          assessmentHideDots,
          assessmentEval: liveAssessmentEval,
          assessmentHoldProgress: curAssessmentConfig?.holdProgress || 0,
        }
      );

      // 5. Instrument-Specific Headstock & Tuners
      drawHeadstock(ctx, palette, instrumentId, stringCount);

      // 6. Strings with Damped Standing-Wave Sine Vibration & Harmonic Flash
      drawRealisticStrings(ctx, stringCount, displayChord, now, palette, isChordIlluminated, instrumentId, curLowVisionMode);

      ctx.restore();

      // ── Z-Layer 3: Real Live-Video Hand Occlusion (Fingers wrap IN FRONT of fretboard & strings) ──
      // Skipped in Low Vision Mode so dimmed room pixels never cover the high-contrast strings & beacons.
      if (!curLowVisionMode && hasVideoFrame && (leftHand || rightHand)) {
        drawHandOcclusionWrap(ctx, video, width, height, leftHand, rightHand);
      }

      // ── Render Overlays ──
      // 7. Strum Shockwave Ripples (screen space, anchored to the soundhole)
      ctx.save();
      enterScreenSpace(ctx, width);
      drawRipples(ctx, now);
      ctx.restore();

      // 8. DUAL HAND TRACKING INDICATORS (raw MediaPipe space; CSS scaleX(-1) mirrors with video)
      if (leftHand) {
        drawFrettingHand(
          ctx,
          width,
          height,
          leftHand,
          now,
          palette,
          curDebugMode || palette.useShapeCues || curLowVisionMode,
          curLowVisionMode
        );
      }

      if (isAssessmentActive && liveAssessmentEval) {
        ctx.save();
        enterScreenSpace(ctx, width);
        drawAssessmentFingerOverlay(
          ctx,
          width,
          height,
          liveAssessmentEval,
          curAssessmentConfig,
          now,
          pose
        );
        ctx.restore();
      }

      if (rightHand) {
        drawStrummingHand(
          ctx,
          width,
          height,
          rightHand,
          now,
          palette,
          curDebugMode || palette.useShapeCues || curLowVisionMode,
          curLowVisionMode
        );
      } else if (!leftHand) {
        ctx.save();
        enterScreenSpace(ctx, width);
        drawIdleGuide(ctx, pose.soundholeX, pose.soundholeY, now, isLightBackdrop);
        ctx.restore();
      }

      // 8b. Alignment aids: STRUM_ZONE box (debug OR Low Vision Mode) + index fingertip (landmark 8) dot
      if (curDebugMode || curLowVisionMode) {
        drawStrumZoneDebug(
          ctx,
          width,
          height,
          curStrumZone || DEFAULT_STRUM_ZONE,
          rightHand,
          palette,
          curLowVisionMode
        );
      }
      if (rightHand) {
        drawFingertipDot(ctx, width, height, rightHand, palette, curLowVisionMode);
      }

      // 9 & 10. HUD layer: screen space, laid out in CSS pixels of the visible (cropped) area
      ctx.save();
      enterScreenSpace(ctx, width);
      ctx.translate(visX, visY);
      ctx.scale(1 / displayScale, 1 / displayScale);

      // 9. Dual Hand Status Badges
      drawHandsHUD(ctx, clientW, clientH, curHandData, curAnchorMode, palette, isLightBackdrop, detectedSign);

      // 9b. Subtle AR distance alignment brackets around the guitar when user needs to step back / move closer
      if (
        curHasCameraStream &&
        curGuidance &&
        (curGuidance.distanceStatus === 'too_close' || curGuidance.distanceStatus === 'too_far')
      ) {
        drawDistanceFitCue(ctx, clientW, clientH, curGuidance.distanceStatus, now);
      }

      // 10. Debug Info
      if (curDebugMode) {
        drawDebugOverlay(ctx, clientW, clientH, curHandData, pose, curDelegate, palette, curGuidance);
      }
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    // ── Mirroring helpers ──
    // Screen-space layer for authored art/HUD/text on the CSS-mirrored canvas.
    function enterScreenSpace(ctx, w) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    // Readable text label at a raw-space point (glyphs un-mirrored around their own anchor).
    function fillTextUnmirrored(ctx, text, x, y) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(-1, 1);
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

    // Raw (unmirrored) landmarks for drawing; falls back to un-flipping screen landmarks.
    function getRawLandmarks(hand) {
      if (hand?.rawLandmarks?.length) return hand.rawLandmarks;
      return (hand?.screenLandmarks || []).map((p) => ({ ...p, x: 1 - p.x }));
    }

    // Debug & Low-Vision: STRUM_ZONE bounding box, converted to raw MediaPipe X for this canvas
    function drawStrumZoneDebug(ctx, w, h, zone, rightHand, palette, isLowVision = false) {
      const raw = toRawZone(zone);
      const active = !!rightHand?.isInZone;
      const rx = raw.x * w;
      const ry = raw.y * h;
      const rw = raw.width * w;
      const rh = raw.height * h;

      ctx.save();
      if (isLowVision) {
        const boxColor = active ? '#34D399' : '#38BDF8';
        ctx.fillStyle = active ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.08)';
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, 14);
        ctx.fill();

        // Crisp dark casing behind border for high edge separation
        ctx.strokeStyle = 'rgba(9, 9, 11, 0.9)';
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, 14);
        ctx.stroke();

        ctx.strokeStyle = boxColor;
        ctx.lineWidth = 3.2;
        ctx.setLineDash(active ? [] : [12, 8]);
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, 14);
        ctx.stroke();
        ctx.setLineDash([]);

        // Sleek high-contrast pill inside the strum box
        const label = active ? 'STRUM READY ✓' : 'STRUM ZONE';
        ctx.font = '800 13px Inter, sans-serif';
        const labelW = ctx.measureText(label).width + 20;
        const labelH = 24;
        const labelRightX = rx + rw - 10;
        const labelTopY = ry + 10;

        ctx.fillStyle = '#09090B';
        ctx.strokeStyle = boxColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(labelRightX - labelW, labelTopY, labelW, labelH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = boxColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        fillTextUnmirrored(ctx, label, labelRightX - labelW / 2, labelTopY + labelH / 2);
      } else {
        ctx.strokeStyle = active ? palette.zoneActiveHex : 'rgba(255, 255, 255, 0.45)';
        ctx.fillStyle = active ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.025)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);

        // Label at the box's on-screen top-left corner (= raw top-right)
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = active ? palette.zoneActiveHex : 'rgba(255, 255, 255, 0.7)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        fillTextUnmirrored(ctx, active ? 'STRUM_ZONE • ACTIVE' : 'STRUM_ZONE', rx + rw - 6, ry + 6);
      }
      ctx.restore();
    }

    // Tracking dot on the strumming hand's index fingertip (landmark 8)
    function drawFingertipDot(ctx, w, h, rightHand, palette, isLowVision = false) {
      const tip = rightHand.rawIndexTip || getRawLandmarks(rightHand)[8];
      if (!tip) return;
      const x = tip.x * w;
      const y = tip.y * h;
      ctx.save();
      if (isLowVision) {
        const dotColor = rightHand.isInZone ? '#34D399' : '#38BDF8';
        ctx.fillStyle = dotColor;
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 3.5;
        ctx.shadowBlur = 14;
        ctx.shadowColor = dotColor;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Outer high-visibility white halo
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 15, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = rightHand.isInZone ? palette.zoneActiveHex : '#FFFFFF';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;
        ctx.shadowBlur = 8;
        ctx.shadowColor = ctx.fillStyle;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Assessment Mode: Live per-finger target tethers & draggable numbered fingertip badges (screen space)
    function drawAssessmentFingerOverlay(ctx, w, h, evalData, config, now, pose) {
      if (!evalData?.fingerResults?.length) return;
      const hideDots = Boolean(config?.hideDots);
      const pulse = 0.5 + 0.5 * Math.sin(now / 180);
      const isDragMode = evalData.inputSource === 'drag';
      const draggingFinger = activeDragFingerRef.current?.finger ?? null;

      ctx.save();

      // Subtle tray hint below the guitar neck when draggable fingertips are waiting
      if (isDragMode && pose) {
        const unplaced = evalData.fingerResults.filter((f) => !f.placed);
        if (unplaced.length > 0) {
          const avgScreenX =
            unplaced.reduce((s, f) => s + (f.actualScreen ? f.actualScreen.x * w : 0), 0) /
            unplaced.length;
          const avgScreenY =
            unplaced.reduce((s, f) => s + (f.actualScreen ? f.actualScreen.y * h : 0), 0) /
            unplaced.length;
          ctx.save();
          ctx.font = 'bold 10px Inter, sans-serif';
          const label = 'DRAG FINGERTIPS ONTO THE STRINGS';
          const tw = ctx.measureText(label).width + 18;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(avgScreenX - tw / 2, avgScreenY + 20, tw, 20, 10);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#E2E8F0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, avgScreenX, avgScreenY + 30.5);
          ctx.restore();
        }
      }

      evalData.fingerResults.forEach((fr) => {
        const isBeingDragged = draggingFinger === fr.finger;
        const isPlaced = Boolean(fr.placed);
        // Green when correct, Red when wrong/misplaced, neutral slate when waiting in drag tray
        const statusColor =
          fr.status === 'correct'
            ? '#22C55E'
            : isPlaced || !isDragMode
              ? '#EF4444'
              : '#334155';

        const tx = fr.targetScreen ? fr.targetScreen.x * w : null;
        const ty = fr.targetScreen ? fr.targetScreen.y * h : null;
        const ax = fr.actualScreen ? fr.actualScreen.x * w : null;
        const ay = fr.actualScreen ? fr.actualScreen.y * h : null;

        // 1. Dashed guide line from actual fingertip to target dot (when guided & placed/dragging & not yet correct)
        if (!hideDots && tx !== null && ax !== null && fr.status !== 'correct' && (isPlaced || !isDragMode)) {
          ctx.save();
          ctx.strokeStyle = '#EF4444';
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(tx, ty);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // 2. Pulsing target halo on fretboard (green when hit, red when wrong)
        if (tx !== null && (!hideDots || fr.status === 'correct')) {
          const haloColor =
            fr.status === 'correct'
              ? '#22C55E'
              : isPlaced || evalData.hasWrongPlacedFinger
                ? '#EF4444'
                : '#94A3B8';
          ctx.save();
          ctx.strokeStyle = haloColor;
          ctx.lineWidth = fr.status === 'correct' ? 3 : 2;
          ctx.globalAlpha = fr.status === 'correct' ? 0.92 : 0.45 + pulse * 0.35;
          ctx.beginPath();
          ctx.arc(tx, ty, fr.status === 'correct' ? 15 : 13 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 3. Numbered fingertip badge (1=Index, 2=Middle, 3=Ring, 4=Pinky)
        if (ax !== null && ay !== null) {
          const radius = isDragMode ? (isBeingDragged ? 16 : 14) : 11;
          ctx.save();
          if (isBeingDragged) {
            ctx.strokeStyle = '#FFFFFF';
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(ax, ay, radius + 5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }

          ctx.fillStyle = statusColor;
          ctx.strokeStyle = isPlaced || fr.status === 'correct' ? '#FFFFFF' : '#CBD5E1';
          ctx.lineWidth = isBeingDragged ? 2.8 : 2;
          ctx.shadowBlur = isPlaced || fr.status === 'correct' ? 12 : 6;
          ctx.shadowColor = statusColor;
          ctx.beginPath();
          ctx.arc(ax, ay, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${isDragMode ? 12 : 11}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(fr.status === 'correct' ? '✓' : `${fr.finger}`, ax, ay + 0.5);
          ctx.restore();
        }
      });

      // 4. Hold-to-confirm progress ring when chord placement is correct
      const holdProgress = config?.holdProgress || 0;
      if (evalData.isChordCorrect && holdProgress > 0.02) {
        const cx = w * 0.5;
        const cy = h * 0.24;
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#22C55E';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(cx, cy, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, holdProgress));
        ctx.stroke();

        ctx.fillStyle = '#86EFAC';
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.round(holdProgress * 100)}%`, cx, cy + 0.5);
        ctx.restore();
      }
      ctx.restore();
    }

    // ── Hand Occlusion Helpers (Real-finger compositing in raw video space) ──

    // Adds a smooth tapered rounded capsule between two points to the current path
    function addCapsulePath(ctx, x1, y1, x2, y2, r1, r2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 0.5) {
        ctx.moveTo(x1 + r1, y1);
        ctx.arc(x1, y1, r1, 0, Math.PI * 2);
        return;
      }
      const angle = Math.atan2(dy, dx);
      ctx.moveTo(x1 + Math.cos(angle + Math.PI / 2) * r1, y1 + Math.sin(angle + Math.PI / 2) * r1);
      ctx.arc(x1, y1, r1, angle + Math.PI / 2, angle + (Math.PI * 3) / 2);
      ctx.arc(x2, y2, r2, angle - Math.PI / 2, angle + Math.PI / 2);
      ctx.closePath();
    }

    // Composites live video pixels of BOTH hands (full palm + all 5 fingers) IN FRONT OF
    // the guitar so the user's hands never disappear behind the virtual guitar.
    function drawHandOcclusionWrap(ctx, videoEl, w, h, leftHand, rightHand) {
      const handsToForeground = [leftHand, rightHand].filter(Boolean);

      for (const hand of handsToForeground) {
        const lm = getRawLandmarks(hand);
        if (!lm || lm.length < 21) continue;

        const handSpan = Math.hypot((lm[9].x - lm[0].x) * w, (lm[9].y - lm[0].y) * h);
        const baseR = Math.max(10, Math.min(28, handSpan * 0.195));

        const boneSegments = [
          // Thumb
          [0, 1, baseR * 1.35, baseR * 1.25],
          [1, 2, baseR * 1.22, baseR * 1.12],
          [2, 3, baseR * 1.10, baseR * 1.00],
          [3, 4, baseR * 1.00, baseR * 0.90],
          // Index
          [5, 6, baseR * 1.08, baseR * 0.98],
          [6, 7, baseR * 0.98, baseR * 0.90],
          [7, 8, baseR * 0.90, baseR * 0.80],
          // Middle
          [9, 10, baseR * 1.10, baseR * 1.00],
          [10, 11, baseR * 1.00, baseR * 0.90],
          [11, 12, baseR * 0.92, baseR * 0.82],
          // Ring
          [13, 14, baseR * 1.04, baseR * 0.95],
          [14, 15, baseR * 0.95, baseR * 0.86],
          [15, 16, baseR * 0.88, baseR * 0.78],
          // Pinky
          [17, 18, baseR * 0.96, baseR * 0.88],
          [18, 19, baseR * 0.88, baseR * 0.78],
          [19, 20, baseR * 0.80, baseR * 0.70],
          // Palm bridges & wrist base (eliminates any gaps across the palm)
          [0, 5, baseR * 1.45, baseR * 1.25],
          [0, 9, baseR * 1.50, baseR * 1.30],
          [0, 13, baseR * 1.45, baseR * 1.25],
          [0, 17, baseR * 1.35, baseR * 1.15],
          [1, 5, baseR * 1.25, baseR * 1.15],
          [5, 9, baseR * 1.20, baseR * 1.20],
          [9, 13, baseR * 1.20, baseR * 1.20],
          [13, 17, baseR * 1.15, baseR * 1.10],
        ];

        // Extend wrist slightly down the forearm direction so the wrist doesn't abruptly clip
        const wristX = lm[0].x * w;
        const wristY = lm[0].y * h;
        const midX = lm[9].x * w;
        const midY = lm[9].y * h;
        const forearmX = wristX + (wristX - midX) * 0.35;
        const forearmY = wristY + (wristY - midY) * 0.35;

        const traceFullHandPath = (ox = 0, oy = 0) => {
          ctx.beginPath();
          // Solid palm polygon fill
          const palmOrder = [0, 1, 2, 5, 9, 13, 17];
          ctx.moveTo(lm[palmOrder[0]].x * w + ox, lm[palmOrder[0]].y * h + oy);
          for (let i = 1; i < palmOrder.length; i++) {
            ctx.lineTo(lm[palmOrder[i]].x * w + ox, lm[palmOrder[i]].y * h + oy);
          }
          ctx.closePath();

          // All 5 fingers + palm bone capsules
          for (const [a, b, r1, r2] of boneSegments) {
            addCapsulePath(ctx, lm[a].x * w + ox, lm[a].y * h + oy, lm[b].x * w + ox, lm[b].y * h + oy, r1, r2);
          }
          // Wrist cuff extension
          addCapsulePath(ctx, wristX + ox, wristY + oy, forearmX + ox, forearmY + oy, baseR * 1.45, baseR * 1.35);
        };

        // Lightweight contact shadow (avoids expensive per-frame ctx.filter Gaussian blur on mobile/Safari)
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
        traceFullHandPath(3, 5);
        ctx.fill();
        ctx.restore();

        // Live camera video cutout of the full hand rendered cleanly IN FRONT OF the guitar
        ctx.save();
        traceFullHandPath(0, 0);
        ctx.clip();
        ctx.drawImage(videoEl, 0, 0, w, h);
        ctx.restore();
      }
    }

    // Subtle behind-the-neck palm guide (drawn BEFORE the guitar so the neck occludes it)
    function drawFrettingHandBack(ctx, w, h, hand, palette) {
      const lm = getRawLandmarks(hand);
      if (!lm || lm.length < 21) return;
      const palmEdges = [
        [0, 1], [1, 2], [2, 3],
        [0, 5], [0, 9], [0, 13], [0, 17],
        [5, 9], [9, 13], [13, 17],
        [5, 6], [9, 10], [13, 14], [17, 18],
      ];
      ctx.save();
      ctx.strokeStyle = palette.secondaryHex;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (const [a, b] of palmEdges) {
        ctx.beginPath();
        ctx.moveTo(lm[a].x * w, lm[a].y * h);
        ctx.lineTo(lm[b].x * w, lm[b].y * h);
        ctx.stroke();
      }
      ctx.restore();
    }

    // ── Guitar Component Renderers (Local Coordinates: Soundhole at 0, 0) ──
    // Standard Playing Orientation: Neck & Headstock extend LEFT (-X), Lower Bout extends RIGHT (+X)

    // Helper: Studio-grade instrument palettes in Standard mode (aligned with Purple & Black aesthetic);
    // preserves accessible color-blind palettes in the other 6 modes.
    function getHoloAccent(palette, instrumentId = 'acoustic') {
      if (palette.id === 'standard') {
        if (instrumentId === 'electric') {
          return {
            glow: '#A855F7',
            core: '#F3E8FF',
            soft: 'rgba(168, 85, 247, 0.35)',
            bodyFillA: 'rgba(126, 34, 206, 0.68)',
            bodyFillMid: 'rgba(59, 7, 100, 0.78)',
            bodyFillB: 'rgba(9, 5, 18, 0.88)',
            sideRim: 'rgba(18, 8, 32, 0.92)',
            neckFill: 'rgba(16, 12, 24, 0.86)',
            stringBase: '#E2E8F0',
            markerFill: '#A855F7',
            openColor: '#6EE7B7',
          };
        }
        // Default Acoustic: Honey-Amber Spruce Sunburst into Deep Espresso
        return {
          glow: '#D4B07A',
          core: '#F5E9D3',
          soft: 'rgba(212, 176, 122, 0.30)',
          bodyFillA: 'rgba(156, 98, 48, 0.64)',
          bodyFillMid: 'rgba(86, 48, 24, 0.76)',
          bodyFillB: 'rgba(26, 14, 9, 0.86)',
          sideRim: 'rgba(20, 11, 7, 0.90)',
          neckFill: 'rgba(28, 18, 13, 0.85)',
          stringBase: '#D6B98C',
          markerFill: '#A855F7',
          openColor: '#6EE7B7',
        };
      }
      return {
        glow: palette.guitarRimHex,
        core: palette.id === 'high-contrast' ? '#FFFFFF' : palette.secondaryHex,
        soft: palette.guitarGlowRgba,
        bodyFillA: 'rgba(24, 28, 42, 0.62)',
        bodyFillMid: 'rgba(16, 20, 32, 0.72)',
        bodyFillB: 'rgba(10, 14, 22, 0.82)',
        sideRim: 'rgba(8, 10, 18, 0.88)',
        neckFill: 'rgba(16, 20, 30, 0.82)',
        stringBase: palette.secondaryHex,
        markerFill: palette.primaryHex,
        openColor: palette.openHex,
      };
    }

    // 1. Studio-Grade 3D-Beveled Luthier Instrument Body (Acoustic & Electric)
    function drawRealisticGuitarBody(ctx, palette, instrumentId = 'acoustic') {
      ctx.save();
      const holo = getHoloAccent(palette, instrumentId);
      const isElectric = instrumentId === 'electric';

      const traceBodyPath = () => {
        ctx.beginPath();
        if (isElectric) {
          // Carved-top Super-Strat / PRS double-cutaway contour
          ctx.moveTo(-76, -30);
          ctx.bezierCurveTo(-102, -62, -138, -88, -114, -102); // Sharp upper horn
          ctx.bezierCurveTo(-86, -114, -44, -80, 6, -82);      // Upper waist
          ctx.bezierCurveTo(60, -84, 108, -132, 180, -124);    // Upper lower-bout
          ctx.bezierCurveTo(230, -116, 246, -60, 246, 0);      // Tail curve
          ctx.bezierCurveTo(246, 60, 230, 116, 180, 124);      // Lower bout
          ctx.bezierCurveTo(108, 132, 58, 86, 8, 84);          // Lower waist
          ctx.bezierCurveTo(-36, 82, -70, 104, -94, 90);       // Lower cutaway horn
          ctx.bezierCurveTo(-112, 78, -90, 46, -74, 30);       // Inner cutaway scoop
          ctx.closePath();
        } else {
          // Grand Auditorium Acoustic-Electric with Venetian Cutaway (Taylor/Martin silhouette)
          ctx.moveTo(-124, -31);
          // Upper shoulder & upper bout
          ctx.bezierCurveTo(-124, -98, -82, -118, -24, -106);
          // Defined waist
          ctx.bezierCurveTo(14, -98, 30, -76, 62, -82);
          // Lush Grand Auditorium lower bout
          ctx.bezierCurveTo(112, -92, 146, -140, 200, -132);
          ctx.bezierCurveTo(240, -126, 254, -68, 254, 0);
          ctx.bezierCurveTo(254, 68, 240, 126, 200, 132);
          ctx.bezierCurveTo(146, 140, 112, 92, 62, 82);
          // Lower waist into graceful Venetian cutaway horn
          ctx.bezierCurveTo(28, 76, 8, 98, -28, 102);
          ctx.bezierCurveTo(-62, 106, -86, 92, -88, 72);
          ctx.bezierCurveTo(-90, 52, -74, 34, -96, 31);
          ctx.lineTo(-124, 31);
          ctx.closePath();
        }
      };

      // 3D Side-Rim Thickness (gives real acoustic/electric body depth)
      ctx.save();
      ctx.translate(3, isElectric ? 6 : 10);
      traceBodyPath();
      ctx.fillStyle = holo.sideRim;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.68)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Chrome Strap End-Pin at tail edge (+ upper horn strap button on Electric)
      const tailX = isElectric ? 246 : 254;
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tailX - 1, -4.5, 6.5, 9, 2);
      ctx.fill();
      ctx.stroke();

      if (isElectric) {
        ctx.beginPath();
        ctx.arc(-124, -94, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Multi-stop Sunburst Top Plate
      traceBodyPath();
      const burstGrad = ctx.createRadialGradient(42, -6, 18, 56, 0, 246);
      burstGrad.addColorStop(0, holo.bodyFillA);
      burstGrad.addColorStop(0.56, holo.bodyFillMid);
      burstGrad.addColorStop(1, holo.bodyFillB);
      ctx.fillStyle = burstGrad;
      ctx.fill();

      // Clipped interior details: wood grain, bookmatch seam, bevel highlight & pickguard
      ctx.save();
      ctx.clip();

      if (!isElectric) {
        // Bookmatched spruce/cedar center seam + fine horizontal wood grain
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-130, 0);
        ctx.lineTo(256, 0);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 232, 200, 0.065)';
        ctx.lineWidth = 0.9;
        for (let gy = -132; gy <= 132; gy += 9) {
          ctx.beginPath();
          ctx.moveTo(-135, gy);
          ctx.bezierCurveTo(-20, gy - 3, 110, gy + 3, 256, gy);
          ctx.stroke();
        }

        // Sculpted Taylor-style Tortoiseshell Pickguard hugging lower soundhole arc (Acoustic)
        if (instrumentId === 'acoustic') {
          const pgGrad = ctx.createLinearGradient(-12, 46, 98, 110);
          pgGrad.addColorStop(0, palette.id === 'standard' ? 'rgba(136, 40, 20, 0.72)' : 'rgba(255, 255, 255, 0.14)');
          pgGrad.addColorStop(0.5, palette.id === 'standard' ? 'rgba(72, 20, 14, 0.82)' : 'rgba(255, 255, 255, 0.08)');
          pgGrad.addColorStop(1, palette.id === 'standard' ? 'rgba(28, 10, 10, 0.88)' : 'rgba(255, 255, 255, 0.14)');
          ctx.fillStyle = pgGrad;
          ctx.strokeStyle = 'rgba(245, 233, 211, 0.40)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          // Hugs the r=52 soundhole outer rosette cleanly before sweeping out into a teardrop
          ctx.arc(0, 0, 62, 0.32, 1.85);
          ctx.bezierCurveTo(-18, 96, 36, 116, 78, 108);
          ctx.bezierCurveTo(106, 102, 108, 66, 82, 52);
          ctx.bezierCurveTo(68, 44, 62, 28, 59, 19);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Carved-top maple flame / gloss forearm bevel highlight (Electric & Bass)
        if (instrumentId === 'electric') {
          ctx.save();
          ctx.strokeStyle = 'rgba(216, 180, 254, 0.08)';
          ctx.lineWidth = 4.5;
          for (let fx = -110; fx <= 235; fx += 14) {
            ctx.beginPath();
            ctx.moveTo(fx, -135);
            ctx.bezierCurveTo(fx + 8, -40, fx - 8, 40, fx + 4, 135);
            ctx.stroke();
          }
          ctx.restore();
        }

        const contourGrad = ctx.createLinearGradient(90, -128, 195, -58);
        contourGrad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        contourGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = contourGrad;
        ctx.beginPath();
        ctx.ellipse(154, -94, 72, 28, 0.24, 0, Math.PI * 2);
        ctx.fill();

        // Contoured 3-ply Smoked Pearloid Pickguard with chrome screw dots
        const pgGrad = ctx.createLinearGradient(-58, -42, 115, 76);
        pgGrad.addColorStop(0, 'rgba(248, 250, 252, 0.22)');
        pgGrad.addColorStop(0.5, 'rgba(192, 132, 252, 0.12)');
        pgGrad.addColorStop(1, 'rgba(243, 232, 255, 0.22)');
        ctx.fillStyle = pgGrad;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-60, -40);
        ctx.bezierCurveTo(-18, -52, 46, -44, 96, -36);
        ctx.bezierCurveTo(114, -32, 122, 24, 104, 60);
        ctx.bezierCurveTo(82, 86, 16, 76, -44, 58);
        ctx.bezierCurveTo(-66, 50, -72, -16, -60, -40);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Chrome pickguard mounting screws
        [[-54, -34], [12, -43], [90, -30], [104, 48], [38, 70], [-46, 50]].forEach(([sx, sy]) => {
          ctx.fillStyle = 'rgba(248, 250, 252, 0.80)';
          ctx.beginPath();
          ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        });

        // Recessed chrome boat output jack plate on lower-right bout (Electric)
        if (instrumentId === 'electric') {
          ctx.save();
          ctx.translate(198, 66);
          ctx.rotate(-0.42);
          const jackGrad = ctx.createLinearGradient(-13, -5, 13, 5);
          jackGrad.addColorStop(0, '#F8FAFC');
          jackGrad.addColorStop(0.5, '#94A3B8');
          jackGrad.addColorStop(1, '#E2E8F0');
          ctx.fillStyle = jackGrad;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(0, 0, 14, 5.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Output jack socket recess
          ctx.fillStyle = '#09090B';
          ctx.beginPath();
          ctx.ellipse(-2, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Studio specular lighting sweep across top plate
      const sheen = ctx.createLinearGradient(-115, -135, 215, 135);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      sheen.addColorStop(0.28, 'rgba(255, 245, 235, 0.05)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.30)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-160, -150, 430, 300);
      ctx.restore();

      // 3-Ply Luthier Purfling & Outer Binding
      traceBodyPath();
      ctx.shadowBlur = 10;
      ctx.shadowColor = holo.soft;
      ctx.strokeStyle = holo.glow;
      ctx.lineWidth = palette.useShapeCues ? 3.4 : 2.6;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = holo.core;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.restore();
    }

    // 2. Calm Acoustic Fretboard (Neck extending LEFT from -52 to Nut at -435)
    function drawRealisticFretboard(
      ctx,
      stringCount,
      chord,
      leftHand,
      palette,
      isLightBackdrop = false,
      now = 0,
      liveState = {}
    ) {
      ctx.save();
      const {
        hasFrettingHand = false,
        detectedSign = null,
        isChordIlluminated = false,
        isTargetMatch = false,
        targetChord = null,
        instrumentId = 'acoustic',
        isAssessmentActive = false,
        assessmentHideDots = false,
        assessmentEval = null,
        assessmentHoldProgress = 0,
      } = liveState;
      const holo = getHoloAccent(palette, instrumentId);
      const neckJointX = -48;
      const nutX = -415;
      const neckWidthAtJoint = 70;
      const neckWidthAtNut = 58;
      const totalActiveFrets = 5;

      // 3D Curved Rosewood/Ebony Fretboard Surface
      ctx.beginPath();
      ctx.moveTo(neckJointX, -neckWidthAtJoint / 2);
      ctx.lineTo(nutX, -neckWidthAtNut / 2);
      ctx.lineTo(nutX, neckWidthAtNut / 2);
      ctx.lineTo(neckJointX, neckWidthAtJoint / 2);
      ctx.closePath();

      const neckGrad = ctx.createLinearGradient(0, -neckWidthAtJoint / 2, 0, neckWidthAtJoint / 2);
      neckGrad.addColorStop(0, 'rgba(8, 5, 12, 0.94)');
      neckGrad.addColorStop(0.32, holo.neckFill);
      neckGrad.addColorStop(0.58, holo.neckFill);
      neckGrad.addColorStop(1, 'rgba(6, 4, 10, 0.95)');
      ctx.fillStyle = neckGrad;
      ctx.fill();

      // Cream/metallic fretboard binding rails
      ctx.strokeStyle = holo.core;
      ctx.globalAlpha = 0.60;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Two-tone Crowned Nickel-Silver Fret Wires (Frets 1..5)
      const fretXPositions = [nutX];
      const neckLength = Math.abs(nutX - neckJointX);
      const activeSpan = neckLength * 0.64;

      for (let f = 1; f <= totalActiveFrets; f++) {
        const ratio = (1 - Math.pow(0.92, f)) / (1 - Math.pow(0.92, totalActiveFrets));
        const fx = nutX + activeSpan * ratio;
        fretXPositions.push(fx);

        const t = (fx - nutX) / neckLength;
        const currentWidth = neckWidthAtNut + (neckWidthAtJoint - neckWidthAtNut) * t;
        const isHovered = leftHand?.hoveredFret === f;

        // Fret slot shadow
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx + 1, -currentWidth / 2 + 1.5);
        ctx.lineTo(fx + 1, currentWidth / 2 - 1.5);
        ctx.stroke();

        // Nickel-silver crown
        ctx.strokeStyle = isHovered ? '#FFFFFF' : 'rgba(226, 232, 240, 0.72)';
        ctx.lineWidth = isHovered ? 2.4 : 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, -currentWidth / 2 + 1.5);
        ctx.lineTo(fx, currentWidth / 2 - 1.5);
        ctx.stroke();

        ctx.font = isHovered ? 'bold 10px Inter, sans-serif' : '9px Inter, sans-serif';
        ctx.fillStyle = isHovered
          ? (isLightBackdrop ? '#0f172a' : holo.core)
          : (isLightBackdrop ? 'rgba(15, 23, 42, 0.68)' : 'rgba(226, 220, 210, 0.62)');
        ctx.textAlign = 'center';
        ctx.fillText(`${f}`, (fretXPositions[f - 1] + fx) / 2, currentWidth / 2 + 13);
      }

      // Upper fret wires (6..12) running cleanly up to the soundhole rosette
      const upperStart = fretXPositions[totalActiveFrets];
      const upperSpan = neckJointX - upperStart - 3;
      const upperFrets = 7;
      for (let uf = 1; uf <= upperFrets; uf++) {
        const r = (1 - Math.pow(0.89, uf)) / (1 - Math.pow(0.89, upperFrets));
        const fx = upperStart + upperSpan * r;
        fretXPositions.push(fx);
        const t = (fx - nutX) / neckLength;
        const currentWidth = neckWidthAtNut + (neckWidthAtJoint - neckWidthAtNut) * t;

        ctx.strokeStyle = 'rgba(226, 232, 240, 0.44)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(fx, -currentWidth / 2 + 1.5);
        ctx.lineTo(fx, currentWidth / 2 - 1.5);
        ctx.stroke();
      }

      // Pearloid fretboard inlay markers (Frets 3, 5, 7, 9 single dot; Fret 12 double dot)
      const inlayFrets = [3, 5, 7, 9, 12];
      inlayFrets.forEach((fNum) => {
        if (fNum >= fretXPositions.length) return;
        const midX = (fretXPositions[fNum - 1] + fretXPositions[fNum]) * 0.5;
        const t = (midX - nutX) / neckLength;
        const curW = neckWidthAtNut + (neckWidthAtJoint - neckWidthAtNut) * t;
        ctx.save();
        ctx.fillStyle = 'rgba(241, 245, 249, 0.36)';
        if (fNum === 12) {
          [-curW * 0.22, curW * 0.22].forEach((iy) => {
            ctx.beginPath();
            ctx.arc(midX, iy, 2.8, 0, Math.PI * 2);
            ctx.fill();
          });
        } else {
          ctx.beginPath();
          ctx.arc(midX, 0, 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });

      // Carved Bone Nut Bar with String Slots at -415
      ctx.fillStyle = holo.core;
      ctx.beginPath();
      ctx.roundRect(nutX - 5, -neckWidthAtNut / 2 - 1, 6, neckWidthAtNut + 2, 1.5);
      ctx.fill();

      // Active Chord Position Markers (generous 50px string span -> zero overlap!)
      const pulse = isChordIlluminated ? 0.5 + 0.5 * Math.sin(now / 150) : 0;

      if (!isAssessmentActive && hasFrettingHand && !chord) {
        for (let sIdx = 0; sIdx < stringCount; sIdx++) {
          const strY = -25 + (sIdx / (stringCount - 1 || 1)) * 50;
          ctx.font = 'bold 10px Inter, sans-serif';
          ctx.fillStyle = palette.muteHex;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('×', nutX - 15, strY);
        }
      } else if (chord && chord.strings) {
        // Illuminated Barre Chord Capsule (e.g., F Major, Bm)
        if (chord.barreInfo && chord.barreInfo.fret > 0 && chord.barreInfo.fret <= totalActiveFrets) {
          const bFret = chord.barreInfo.fret;
          const bX = (fretXPositions[bFret - 1] + fretXPositions[bFret]) * 0.5;
          const fromIdx = Math.max(0, Math.min(stringCount - 1, chord.barreInfo.fromString || 0));
          const toIdx = Math.max(fromIdx, Math.min(stringCount - 1, chord.barreInfo.toString ?? stringCount - 1));
          const y1 = -25 + (fromIdx / (stringCount - 1 || 1)) * 50;
          const y2 = -25 + (toIdx / (stringCount - 1 || 1)) * 50;
          const barCol = isTargetMatch ? '#52B788' : holo.markerFill;

          ctx.save();
          ctx.fillStyle = barCol;
          ctx.globalAlpha = isChordIlluminated ? 0.82 : 0.65;
          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(bX - 5.5, y1 - 6.5, 11, y2 - y1 + 13, 5.5);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        chord.strings.forEach((strObj, sIdx) => {
          if (sIdx >= stringCount) return;
          const { fret, finger } = strObj;
          const strY = -25 + (sIdx / (stringCount - 1 || 1)) * 50;

          if (fret === 0) {
            const openCol = holo.openColor;
            if (palette.useShapeCues || isChordIlluminated) {
              ctx.strokeStyle = openCol;
              ctx.lineWidth = isChordIlluminated ? 1.6 : 1.2;
              ctx.beginPath();
              ctx.arc(nutX - 15, strY, 5.2, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.font = 'bold 9.5px Inter, sans-serif';
            ctx.fillStyle = openCol;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('O', nutX - 15, strY + 0.5);
          } else if (fret === -1) {
            if (palette.useShapeCues) {
              ctx.strokeStyle = palette.muteHex;
              ctx.lineWidth = 1.2;
              ctx.strokeRect(nutX - 20, strY - 4.5, 9, 9);
            }
            ctx.font = 'bold 10.5px Inter, sans-serif';
            ctx.fillStyle = palette.muteHex;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×', nutX - 15, strY);
          } else if (fret > 0 && fret <= totalActiveFrets) {
            const markerX = (fretXPositions[fret - 1] + fretXPositions[fret]) / 2;
            let dotColor = isTargetMatch ? '#52B788' : holo.markerFill;
            let assessFingerStatus = null;
            if (isAssessmentActive && assessmentEval?.fingerResults) {
              const matchedFinger = assessmentEval.fingerResults.find((f) => f.finger === finger);
              assessFingerStatus = matchedFinger?.status || null;
              if (assessFingerStatus === 'correct') {
                dotColor = '#22C55E'; // Green when fingertip is in the right position
              } else if (matchedFinger?.placed || assessmentEval?.hasWrongPlacedFinger) {
                dotColor = '#EF4444'; // Red when fingertip position is wrong
              } else {
                dotColor = '#64748B'; // Neutral waiting circle before dragging
              }
            }

            if (isChordIlluminated || assessFingerStatus === 'correct') {
              ctx.save();
              ctx.strokeStyle = dotColor;
              ctx.globalAlpha = 0.42 + pulse * 0.35;
              ctx.lineWidth = assessFingerStatus === 'correct' ? 2.2 : 1.6;
              ctx.beginPath();
              ctx.arc(markerX, strY, 9.2 + pulse * 1.8, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            ctx.shadowBlur = isChordIlluminated ? 8 : 3;
            ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
            ctx.fillStyle = dotColor;
            ctx.strokeStyle = palette.id === 'high-contrast' ? '#000000' : '#F8FAFC';
            ctx.lineWidth = 1.4;

            ctx.beginPath();
            if (palette.useShapeCues && finger === 1) {
              ctx.roundRect(markerX - 6.5, strY - 6.5, 13, 13, 3);
            } else if (palette.useShapeCues && finger === 3) {
              ctx.moveTo(markerX, strY - 7.5);
              ctx.lineTo(markerX + 7.5, strY);
              ctx.lineTo(markerX, strY + 7.5);
              ctx.lineTo(markerX - 7.5, strY);
              ctx.closePath();
            } else if (palette.useShapeCues && finger === 4) {
              ctx.moveTo(markerX, strY - 7.5);
              ctx.lineTo(markerX + 7.5, strY + 6);
              ctx.lineTo(markerX - 7.5, strY + 6);
              ctx.closePath();
            } else {
              ctx.arc(markerX, strY, 6.8, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.stroke();

            ctx.shadowBlur = 0;
            ctx.font = 'bold 9px Inter, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(finger ? `${finger}` : '', markerX, strY + 0.5);
          }
        });
      }

      // Calm Live Fretboard Chord Banner (floating cleanly above the fretboard)
      const bannerCenterX = (nutX + fretXPositions[Math.min(4, totalActiveFrets)]) * 0.5;
      const bannerY = -neckWidthAtJoint / 2 - 22;
      ctx.save();
      let bannerText = '';
      let bannerBorder = 'rgba(201, 169, 120, 0.50)';
      let bannerTextCol = isLightBackdrop ? '#0f172a' : '#EDE0C8';

      if (isAssessmentActive && targetChord) {
        const acc = assessmentEval?.overallAccuracy ?? 0;
        const okCount = assessmentEval?.correctCount ?? 0;
        const totalF = assessmentEval?.totalFingers ?? 0;
        if (assessmentEval?.isChordCorrect) {
          const pct = Math.min(100, Math.round(assessmentHoldProgress * 100));
          bannerText =
            pct > 5
              ? `✓ ${targetChord.name.toUpperCase()} • HOLDING (${pct}%)`
              : `✓ ${targetChord.name.toUpperCase()} • HOLD STEADY OR STRUM!`;
          bannerBorder = '#22C55E';
          bannerTextCol = '#86EFAC';
        } else if (!assessmentEval?.hasHand) {
          bannerText = `ASSESSMENT: ${targetChord.name.toUpperCase()} • PLACE FRETTING HAND`;
          bannerBorder = '#F59E0B';
          bannerTextCol = '#FDE68A';
        } else {
          bannerText = `${targetChord.name.toUpperCase()} • ${okCount}/${totalF} FINGERS • ${acc}%${assessmentHideDots ? ' (MEMORY)' : ''}`;
          bannerBorder = acc >= 60 ? '#F59E0B' : '#EF4444';
          bannerTextCol = acc >= 60 ? '#FDE68A' : '#FCA5A5';
        }
      } else if (isChordIlluminated && chord) {
        const isFretDetected = detectedSign?.source === 'fretboard';
        const fingerCount = detectedSign?.fingers || 1;
        if (isFretDetected) {
          bannerText = `✓ ${chord.name.toUpperCase()} • DETECTED ON FRETBOARD`;
          bannerBorder = '#34D399';
          bannerTextCol = '#6EE7B7';
        } else {
          bannerText = isTargetMatch
            ? `✓ ${chord.name.toUpperCase()} (${fingerCount}F) • TARGET MATCH`
            : `● ${chord.name.toUpperCase()} (${fingerCount} Finger${fingerCount > 1 ? 's' : ''})`;
          bannerBorder = isTargetMatch ? '#52B788' : holo.glow;
          bannerTextCol = isTargetMatch ? '#6EE7B7' : '#F8FAFC';
        }
      } else if (hasFrettingHand) {
        bannerText = '✕ MUTED ("chk") • Place fingers on frets for G, C, D, Em, Am, E, A, Dm';
        bannerBorder = 'rgba(248, 113, 113, 0.65)';
        bannerTextCol = '#FCA5A5';
      } else {
        bannerText = 'Form Basic Chords on Fretboard: G • C • D • Em • Am • E • A • Dm';
      }

      ctx.font = 'bold 10px Inter, sans-serif';
      const padW = Math.max(170, ctx.measureText(bannerText).width + 22);
      ctx.fillStyle = isLightBackdrop ? 'rgba(255, 255, 255, 0.90)' : 'rgba(15, 18, 24, 0.78)';
      ctx.strokeStyle = bannerBorder;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bannerCenterX - padW / 2, bannerY - 11, padW, 22, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = bannerTextCol;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bannerText, bannerCenterX, bannerY + 0.5);
      ctx.restore();

      ctx.restore();
    }

    // Helper: Exact tuning post coordinates on the headstock so strings fan from Nut (-415) into each post
    function getHeadstockPostCoords(instrumentId = 'acoustic', stringCount = 6) {
      const nutX = -415;
      if (instrumentId === 'electric') {
        const pegCount = 6;
        const headLen = 102;
        const posts = [];
        for (let i = 0; i < pegCount; i++) {
          const px = nutX - 24 - (i * (headLen - 30)) / Math.max(1, pegCount - 1);
          const py = -22 + i * 2.1;
          posts.push({ x: px, y: py });
        }
        return posts;
      }
      // 3-on-a-side (Acoustic): Low E (0), A (1), D (2) go to top 3 posts; G (3), B (4), high e (5) go to bottom 3 posts
      return [
        { x: nutX - 30, y: -17 },
        { x: nutX - 56, y: -18.5 },
        { x: nutX - 82, y: -19.5 },
        { x: nutX - 82, y: 19.5 },
        { x: nutX - 56, y: 18.5 },
        { x: nutX - 30, y: 17 },
      ].slice(0, stringCount);
    }

    // 3. Sculpted Luthier Headstock with Engraved ARmonize Wordmark (extending LEFT from Nut at -415)
    function drawHeadstock(ctx, palette, instrumentId = 'acoustic', stringCount = 6) {
      ctx.save();
      const holo = getHoloAccent(palette, instrumentId);
      const nutX = -415;
      const posts = getHeadstockPostCoords(instrumentId, stringCount);

      const drawHeadShape = () => {
        ctx.beginPath();
        if (instrumentId === 'electric') {
          const headLen = 102;
          ctx.moveTo(nutX - 5, -28);
          ctx.quadraticCurveTo(nutX - 22, -38, nutX - 48, -36);
          ctx.lineTo(nutX - headLen, -20);
          ctx.quadraticCurveTo(nutX - headLen - 16, -2, nutX - headLen - 4, 18);
          ctx.quadraticCurveTo(nutX - 66, 30, nutX - 5, 28);
        } else {
          // Crowned Taylor/Martin 3+3 Acoustic headstock
          ctx.moveTo(nutX - 5, -28);
          ctx.lineTo(nutX - 94, -33);
          ctx.quadraticCurveTo(nutX - 108, -26, nutX - 104, -12);
          ctx.quadraticCurveTo(nutX - 110, 0, nutX - 104, 12);
          ctx.quadraticCurveTo(nutX - 108, 26, nutX - 94, 33);
          ctx.lineTo(nutX - 5, 28);
        }
        ctx.closePath();
      };

      // Subtle 3D headstock depth rim
      ctx.save();
      ctx.translate(1.5, 4.5);
      drawHeadShape();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
      ctx.fill();
      ctx.restore();

      // Headstock face with subtle gloss gradient
      drawHeadShape();
      const hsGrad = ctx.createLinearGradient(nutX - 108, -32, nutX - 5, 32);
      hsGrad.addColorStop(0, holo.sideRim);
      hsGrad.addColorStop(0.55, holo.neckFill);
      hsGrad.addColorStop(1, 'rgba(10, 6, 16, 0.94)');
      ctx.fillStyle = hsGrad;
      ctx.fill();
      ctx.strokeStyle = holo.glow;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Bell truss-rod cover next to nut
      ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(nutX - 7, -6.5);
      ctx.lineTo(nutX - 21, -4);
      ctx.lineTo(nutX - 21, 4);
      ctx.lineTo(nutX - 7, 6.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (instrumentId === 'electric') {
        posts.forEach((pt) => {
          const btnY = pt.y - 16;
          ctx.strokeStyle = '#9CA3AF';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y - 4);
          ctx.lineTo(pt.x, btnY);
          ctx.stroke();

          ctx.fillStyle = '#E5E7EB';
          ctx.beginPath();
          ctx.ellipse(pt.x, btnY - 1, 4.4, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();

          // Chrome tuner post bushing + core
          ctx.fillStyle = '#94A3B8';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.7, 0, Math.PI * 2);
          ctx.fill();
        });

        // Chrome butterfly string tree retainer on Electric 6-in-line headstock
        ctx.fillStyle = '#E2E8F0';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.8)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.roundRect(nutX - 64, 4, 7, 10, 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // 3-on-a-side tuning buttons + face bushings
        posts.forEach((pt) => {
          const isBottom = pt.y > 0;
          const btnY = isBottom ? 41 : -41;
          ctx.strokeStyle = '#9CA3AF';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(pt.x, isBottom ? 31 : -31);
          ctx.lineTo(pt.x, btnY);
          ctx.stroke();

          ctx.fillStyle = '#E5E7EB';
          ctx.beginPath();
          ctx.ellipse(pt.x, btnY, 5.2, 3.2, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#94A3B8';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Engraved "ARmonize" pearl headstock inlay
      ctx.font = 'italic bold 9px Georgia, serif';
      ctx.fillStyle = holo.core;
      ctx.globalAlpha = 0.78;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ARmonize', nutX - 58, instrumentId === 'electric' ? 8 : 0.5);
      ctx.globalAlpha = 1;

      ctx.restore();
    }

    // 4. Strings with Damped Standing-Wave Physics, Headstock Post Fanning & Strike Flash (Bridge +126 → Nut -415)
    function drawRealisticStrings(
      ctx,
      stringCount,
      chord,
      now,
      palette,
      isChordIlluminated = false,
      instrumentId = 'acoustic',
      isLowVision = false
    ) {
      ctx.save();
      const holo = getHoloAccent(palette, instrumentId);
      const isStandard = palette.id === 'standard';
      const startX = 126;
      const endX = -415;
      const neckJointX = -48;
      const activeSpan = Math.abs(endX - neckJointX) * 0.64;
      const posts = getHeadstockPostCoords(instrumentId, stringCount);
      const noteLabels = stringCount === 4 ? ['E', 'A', 'D', 'G'] : ['E', 'A', 'D', 'G', 'B', 'e'];
      const instrumentStringPalettes = {
        acoustic: ['#D4AA78', '#CC9F6B', '#C49560', '#BC8D58', '#CBD5E1', '#F1F5F9'],
        electric: ['#94A3B8', '#CBD5E1', '#D6DFEA', '#E2E8F0', '#F1F5F9', '#FFFFFF'],
      };
      const standardColors = instrumentStringPalettes[instrumentId] || instrumentStringPalettes.acoustic;

      for (let idx = 0; idx < stringCount; idx++) {
        const baseY = -25 + (idx / (stringCount - 1 || 1)) * 50;
        const vibration = vibratingStringsRef.current.get(idx);
        let amplitude = 0;
        let flashAlpha = 0;

        if (vibration && now >= vibration.startTime) {
          const elapsed = (now - vibration.startTime) / 1000;
          const maxDur = vibration.duration || 0.65;
          const decayRate = vibration.decayRate || 5.2;
          if (elapsed < maxDur) {
            const decay = Math.exp(-elapsed * decayRate);
            amplitude = vibration.intensity * 6.8 * decay * Math.sin(elapsed * vibration.freq * Math.PI * 2);
            flashAlpha = Math.max(0, 1 - elapsed / 0.24) * Math.min(1, vibration.intensity);
          } else {
            vibratingStringsRef.current.delete(idx);
          }
        }

        const isVibrating = Math.abs(amplitude) > 0.04;
        const strChordState = chord?.strings?.[idx];
        const isMuted = !chord || strChordState?.fret === -1;
        const lowVisionColors = ['#FFFFFF', '#7DD3FC', '#FFFFFF', '#7DD3FC', '#FFFFFF', '#7DD3FC'];
        const stringColor = isLowVision
          ? (lowVisionColors[idx % lowVisionColors.length])
          : isStandard
            ? (standardColors[idx] || holo.stringBase)
            : (palette.stringColors[idx] || holo.stringBase);

        if ((palette.useShapeCues || isLowVision) && isMuted) {
          ctx.setLineDash(isLowVision ? [6, 6] : [4, 4]);
        } else if (palette.useShapeCues && !isLowVision && idx % 2 === 1) {
          ctx.setLineDash([14, 3]);
        } else {
          ctx.setLineDash([]);
        }

        const bassBoost = stringCount === 4 ? 1.55 : 1;
        const baseGauge = (isVibrating ? 2.3 : 1.0 + (stringCount - 1 - idx) * 0.24) * bassBoost;
        const gauge = isLowVision
          ? (isVibrating ? Math.max(5.2, baseGauge * 2.4) : Math.max(3.0, baseGauge * 2.15))
          : baseGauge;

        // Subtle dark suspension shadow under each string (or crisp dark halo in Low Vision Mode)
        if (!isVibrating || isLowVision) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.strokeStyle = isLowVision ? 'rgba(9, 9, 11, 0.9)' : 'rgba(0, 0, 0, 0.36)';
          ctx.lineWidth = isLowVision ? gauge + 2.6 : gauge + 0.5;
          ctx.beginPath();
          ctx.moveTo(startX, isLowVision ? baseY : baseY + 1.6);
          ctx.lineTo(endX, isLowVision ? baseY : baseY + 1.6);
          ctx.stroke();
          ctx.restore();
        }

        ctx.shadowBlur = isVibrating ? (isLowVision ? 12 : 8) : (isLowVision ? 3 : 0);
        ctx.shadowColor = isVibrating
          ? (isLowVision ? '#34D399' : holo.core)
          : (isLowVision ? '#38BDF8' : 'transparent');
        ctx.strokeStyle = isVibrating ? (isLowVision ? '#34D399' : '#FFFBEB') : stringColor;
        ctx.globalAlpha = isVibrating
          ? 1
          : isLowVision
            ? (isMuted && isChordIlluminated ? 0.42 : 0.98)
            : (isMuted && isChordIlluminated ? 0.34 : 0.90);
        ctx.lineWidth = gauge;

        // If a fret > 0 is pressed, the vibrating standing wave terminates at that fret wire!
        let vibrateEndX = endX;
        if (strChordState && strChordState.fret > 0 && strChordState.fret <= 5) {
          const ratio = (1 - Math.pow(0.92, strChordState.fret)) / (1 - Math.pow(0.92, 5));
          vibrateEndX = endX + activeSpan * ratio;
        }

        ctx.beginPath();
        if (!isVibrating) {
          ctx.moveTo(startX, baseY);
          ctx.lineTo(endX, baseY);
        } else {
          const segments = 16;
          ctx.moveTo(startX, baseY);
          for (let s = 1; s <= segments; s++) {
            const u = s / segments;
            const sx = startX + (vibrateEndX - startX) * u;
            const sy = baseY + amplitude * Math.sin(Math.PI * u);
            ctx.lineTo(sx, sy);
          }
          if (vibrateEndX > endX) {
            ctx.lineTo(endX, baseY);
          }
        }
        ctx.stroke();

        // String segment fanning cleanly past the Nut (-415) into its Headstock Tuning Post
        const targetPost = posts[idx];
        if (targetPost) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.shadowBlur = 0;
          ctx.strokeStyle = stringColor;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = Math.max(0.9, gauge * 0.82);
          ctx.beginPath();
          ctx.moveTo(endX - 4, baseY);
          ctx.lineTo(targetPost.x, targetPost.y);
          ctx.stroke();
          ctx.restore();
        }

        // Crisp strum/pluck harmonic flash at the active soundhole/pickup point
        if (flashAlpha > 0.05 && !isMuted) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.globalAlpha = flashAlpha * 0.78;
          ctx.fillStyle = holo.core;
          ctx.shadowBlur = 12;
          ctx.shadowColor = holo.glow;
          ctx.beginPath();
          ctx.ellipse(0, baseY, 18 * flashAlpha + 6, 3.4, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // String letter cues behind bridge when Color-Blind Shape Cues OR Low Vision Mode are active
        if (palette.useShapeCues || isLowVision) {
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          ctx.shadowBlur = 0;
          ctx.font = isLowVision ? '900 12px monospace' : 'bold 8px monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          if (isLowVision) {
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = '#09090B';
            ctx.strokeText(noteLabels[idx] || '', startX + 20, baseY);
          }
          ctx.fillStyle = isLowVision ? '#FFFFFF' : stringColor;
          ctx.fillText(noteLabels[idx] || '', startX + 20, baseY);
        }
      }

      ctx.restore();
    }

    // 5. Soundhole & Abalone Rosette (Acoustic) OR Humbucker/Single-Coil Pickups (Electric)
    function drawSoundholeOrPickups(
      ctx,
      isHandInZone,
      palette,
      instrumentId = 'acoustic',
      stringCount = 6,
      isLowVision = false
    ) {
      ctx.save();
      const holo = getHoloAccent(palette, instrumentId);
      const activeRing = isHandInZone
        ? (palette.id === 'standard' ? '#6EE7B7' : palette.zoneActiveHex)
        : holo.glow;

      if (instrumentId === 'electric') {
        const pickupSpecs = [
          { x: -24, w: 16, humbucker: false },
          { x: 24, w: 16, humbucker: false },
          { x: 74, w: 28, humbucker: true }, // Dual-bobbin bridge humbucker
        ];
        const pickupH = 64;

        pickupSpecs.forEach(({ x: px, w: pickupW, humbucker }) => {
          ctx.save();
          ctx.translate(px, 0);
          // Chrome mounting bezel with active electric pickup glow
          ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.strokeStyle = isHandInZone ? activeRing : 'rgba(226, 232, 240, 0.62)';
          ctx.lineWidth = isHandInZone ? 1.8 : 1.2;
          ctx.shadowBlur = isHandInZone ? 12 : 5;
          ctx.shadowColor = isHandInZone ? activeRing : holo.soft;
          ctx.beginPath();
          ctx.roundRect(-pickupW / 2, -pickupH / 2, pickupW, pickupH, 5);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          if (humbucker) {
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(0, -pickupH / 2 + 3);
            ctx.lineTo(0, pickupH / 2 - 3);
            ctx.stroke();
          }

          // Metallic pole pieces matching 50px string span
          const coilOffsets = humbucker ? [-5.5, 5.5] : [0];
          coilOffsets.forEach((cx) => {
            for (let s = 0; s < stringCount; s++) {
              const py = -25 + (s / (stringCount - 1 || 1)) * 50;
              ctx.fillStyle = '#CBD5E1';
              ctx.beginPath();
              ctx.arc(cx, py, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
          });
          ctx.restore();
        });

        // 5-way blade selector switch & knurled dome knobs
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(98, 46);
        ctx.lineTo(120, 52);
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(109, 49, 3.4, 0, Math.PI * 2);
        ctx.fill();

        const knobPositions = [{ x: 118, y: 72 }, { x: 148, y: 80 }, { x: 178, y: 86 }];
        knobPositions.forEach((k) => {
          const kGrad = ctx.createRadialGradient(k.x - 1.5, k.y - 1.5, 1, k.x, k.y, 7);
          kGrad.addColorStop(0, '#F8FAFC');
          kGrad.addColorStop(1, '#64748B');
          ctx.fillStyle = kGrad;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(k.x, k.y, 6.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.beginPath();
          ctx.arc(k.x, k.y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        });

        // Reactive strum-zone ring centered at (0, 0)
        if (isHandInZone || palette.useShapeCues) {
          ctx.save();
          ctx.strokeStyle = activeRing;
          ctx.globalAlpha = isHandInZone ? 0.68 : 0.25;
          ctx.lineWidth = isHandInZone ? 2.2 : 1.1;
          ctx.shadowBlur = isHandInZone ? 10 : 0;
          ctx.shadowColor = activeRing;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.arc(0, 0, 52, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // Acoustic / Classical Recessed r=52 Soundhole (cleanly frames the 50px 6-string span)
        const radius = 52;
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        const interior = ctx.createRadialGradient(-8, -8, 6, 0, 0, radius);
        interior.addColorStop(0, 'rgba(38, 22, 14, 0.74)');
        interior.addColorStop(0.72, 'rgba(12, 7, 4, 0.90)');
        interior.addColorStop(1, 'rgba(4, 2, 1, 0.97)');
        ctx.fillStyle = interior;
        ctx.fill();
        ctx.clip();

        // Subtle interior luthier paper label & spruce bracing strut
        ctx.fillStyle = 'rgba(212, 176, 122, 0.15)';
        ctx.beginPath();
        ctx.roundRect(-20, -24, 34, 48, 3);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245, 233, 211, 0.10)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-54, -16);
        ctx.lineTo(54, 24);
        ctx.stroke();
        ctx.restore();

        const abaloneCol = palette.id === 'standard' ? '#C084FC' : activeRing;
        const rings = [
          { r: radius, w: isHandInZone ? 2.6 : 1.8, alpha: 0.90, blur: isHandInZone ? 9 : 0, dash: [], col: activeRing },
          { r: radius + 5, w: 2.2, alpha: 0.52, blur: 0, dash: [5, 3], col: abaloneCol }, // Abalone/amethyst purfling ring
          { r: radius + 9.5, w: 1.1, alpha: 0.45, blur: 0, dash: [], col: holo.core },
          { r: radius + 13.5, w: 0.8, alpha: 0.25, blur: 0, dash: [], col: activeRing },
        ];

        rings.forEach(({ r, w, alpha, blur, dash, col }) => {
          ctx.save();
          ctx.strokeStyle = isHandInZone ? activeRing : col;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = w;
          ctx.shadowBlur = blur;
          ctx.shadowColor = activeRing;
          if (palette.useShapeCues && isHandInZone && r === radius) {
            ctx.setLineDash([8, 4]);
          } else if (dash.length) {
            ctx.setLineDash(dash);
          }
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        });
      }

      if (isLowVision) {
        const ringCol = isHandInZone ? '#34D399' : '#38BDF8';
        ctx.save();
        ctx.strokeStyle = 'rgba(9, 9, 11, 0.92)';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = ringCol;
        ctx.lineWidth = 3.8;
        ctx.shadowBlur = 12;
        ctx.shadowColor = ringCol;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.font = '800 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#09090B';
        const txt = isHandInZone ? 'STRUM READY ✓' : 'STRUM HERE';
        ctx.strokeText(txt, 0, 78);
        ctx.fillStyle = ringCol;
        ctx.fillText(txt, 0, 78);
        ctx.restore();
      } else if (palette.useShapeCues && isHandInZone) {
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.fillStyle = palette.zoneActiveHex;
        ctx.textAlign = 'center';
        ctx.fillText('STRUM READY ✓', 0, 78);
      }

      ctx.restore();
    }

    // 6. Sculpted Winged Luthier Belly Bridge / Chrome Tremolo Bridge (RIGHT at +126)
    function drawRealisticBridge(ctx, stringCount, palette, instrumentId = 'acoustic') {
      ctx.save();
      const holo = getHoloAccent(palette, instrumentId);
      const bx = 126;

      if (instrumentId === 'electric') {
        // Machined Chrome Tremolo Bridge Plate
        const plateGrad = ctx.createLinearGradient(bx - 12, -34, bx + 20, 34);
        plateGrad.addColorStop(0, 'rgba(226, 232, 240, 0.85)');
        plateGrad.addColorStop(0.5, 'rgba(100, 116, 139, 0.82)');
        plateGrad.addColorStop(1, 'rgba(148, 163, 184, 0.88)');
        ctx.fillStyle = plateGrad;
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx - 12, -33, 30, 66, 4);
        ctx.fill();
        ctx.stroke();

        // Individual intonated chrome saddles + intonation screws
        for (let i = 0; i < stringCount; i++) {
          const py = -25 + (i / (stringCount - 1 || 1)) * 50;
          const sx = bx - 6 + (i % 3) * 1.8;
          ctx.fillStyle = '#F8FAFC';
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect(sx, py - 3.2, 11, 6.4, 1.5);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = '#CBD5E1';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(sx + 11, py);
          ctx.lineTo(bx + 16, py);
          ctx.stroke();
        }

        // Chrome Tremolo Whammy Bar sweeping forward on Electric Guitar
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx + 8, 28);
        ctx.quadraticCurveTo(bx - 6, 48, bx - 54, 44);
        ctx.stroke();

        ctx.fillStyle = '#F3E8FF';
        ctx.strokeStyle = '#9333EA';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(bx - 58, 43.5, 6.5, 3.2, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Sculpted Taylor/Martin Winged Ebony Belly Bridge (flared concave wings + belly contour)
        ctx.fillStyle = 'rgba(18, 11, 9, 0.92)';
        ctx.strokeStyle = holo.glow;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx - 8, -50);
        ctx.lineTo(bx + 7, -50);
        ctx.quadraticCurveTo(bx + 8, -36, bx + 16, -32);
        ctx.lineTo(bx + 16, 32);
        ctx.quadraticCurveTo(bx + 8, 36, bx + 7, 50);
        ctx.lineTo(bx - 8, 50);
        ctx.quadraticCurveTo(bx - 11, 0, bx - 8, -50);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Angled Compensated Bone Saddle
        ctx.strokeStyle = holo.core;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(bx - 3.5, -28);
        ctx.lineTo(bx - 1.2, 28);
        ctx.stroke();

        // 6 Ivory Bridge Pins with Abalone/Ebony Center Dots
        for (let i = 0; i < stringCount; i++) {
          const py = -25 + (i / (stringCount - 1 || 1)) * 50;
          ctx.fillStyle = holo.core;
          ctx.beginPath();
          ctx.arc(bx + 7.5, py, 2.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = palette.id === 'standard' ? '#581C87' : '#0F172A';
          ctx.beginPath();
          ctx.arc(bx + 7.5, py, 1.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    // ── Screen-Space Hand & Overlay Renderers ──

    // 7. Strum Shockwave Ripples
    function drawRipples(ctx, now) {
      ctx.save();
      for (let i = strumRipplesRef.current.length - 1; i >= 0; i--) {
        const r = strumRipplesRef.current[i];
        r.radius += 4.5;
        r.alpha -= 0.045;

        if (r.alpha <= 0 || r.radius >= r.maxRadius) {
          strumRipplesRef.current.splice(i, 1);
          continue;
        }

        ctx.strokeStyle = r.color;
        ctx.globalAlpha = r.alpha;
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = 15;
        ctx.shadowColor = r.color;

        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = 'bold 18px Inter, sans-serif';
        ctx.fillStyle = r.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(r.direction === 'down' ? '↓' : '↑', r.x, r.y);
      }
      ctx.restore();
    }

    // 8. LEFT FRETTING HAND (Full translucent 21-point skeleton + glowing extended fingers + numbered tips)
    function drawFrettingHand(ctx, w, h, hand, now, palette, showFullSkeleton = false, isLowVision = false) {
      ctx.save();
      const lm = getRawLandmarks(hand);
      if (!lm || lm.length < 21) {
        ctx.restore();
        return;
      }

      const ext = hand.extendedFingers || {};
      const boneFingerKey = (endIdx) => {
        if (endIdx >= 5 && endIdx <= 8) return 'index';
        if (endIdx >= 9 && endIdx <= 12) return 'middle';
        if (endIdx >= 13 && endIdx <= 16) return 'ring';
        if (endIdx >= 17 && endIdx <= 20) return 'pinky';
        return null;
      };

      // Full 21-point hand skeleton (always visible cleanly; brighter on extended chord fingers)
      ctx.lineCap = 'round';
      if (palette.useShapeCues) ctx.setLineDash([6, 3]);
      HAND_CONNECTIONS.forEach(([start, end]) => {
        const p1 = lm[start];
        const p2 = lm[end];
        const fKey = boneFingerKey(end);
        const isLit = fKey ? Boolean(ext[fKey]) : false;

        ctx.strokeStyle = isLowVision
          ? (isLit ? '#34D399' : '#38BDF8')
          : isLit
            ? (palette.id === 'standard' ? '#6EE7B7' : palette.openHex)
            : (palette.id === 'standard' ? 'rgba(237, 224, 200, 0.55)' : palette.secondaryHex);
        ctx.globalAlpha = isLowVision ? (isLit ? 1 : 0.85) : (isLit ? 0.88 : (showFullSkeleton ? 0.60 : 0.38));
        ctx.lineWidth = isLowVision ? (isLit ? 4.2 : 3.0) : (isLit ? 2.4 : (showFullSkeleton ? 1.8 : 1.4));

        ctx.beginPath();
        ctx.moveTo(p1.x * w, p1.y * h);
        ctx.lineTo(p2.x * w, p2.y * h);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Subtle joint nodes for wrist + knuckles + PIP/DIP joints
      for (let i = 0; i < 21; i++) {
        if (i === 8 || i === 12 || i === 16 || i === 20) continue; // Drawn as numbered tips below
        const pt = lm[i];
        const fKey = boneFingerKey(i);
        const isLit = fKey ? Boolean(ext[fKey]) : false;
        ctx.fillStyle = isLit ? '#6EE7B7' : '#FFFFFF';
        ctx.globalAlpha = isLit ? 0.85 : (i === 0 ? 0.65 : 0.42);
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, i === 0 ? 3.5 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const fingerConfig = [
        { idx: 8, key: 'index', label: '1', color: palette.fingerColors.index, shape: 'square' },
        { idx: 12, key: 'middle', label: '2', color: palette.fingerColors.middle, shape: 'circle' },
        { idx: 16, key: 'ring', label: '3', color: palette.fingerColors.ring, shape: 'diamond' },
        { idx: 20, key: 'pinky', label: '4', color: palette.fingerColors.pinky, shape: 'triangle' },
      ];

      fingerConfig.forEach(({ idx, key, label, color, shape }) => {
        const pt = lm[idx];
        const px = pt.x * w;
        const py = pt.y * h;
        const isLit = Boolean(ext[key]);
        const r = isLowVision ? (isLit ? 13 : 10.5) : (isLit || showFullSkeleton ? 8 : 6.2);

        ctx.globalAlpha = isLowVision ? 1 : (isLit ? 0.98 : (showFullSkeleton ? 0.85 : 0.62));
        ctx.fillStyle = isLowVision ? (isLit ? '#34D399' : '#38BDF8') : color;
        ctx.lineWidth = isLowVision ? 2.8 : (isLit ? 1.8 : 1.2);
        ctx.strokeStyle = isLowVision || palette.id === 'high-contrast' ? '#09090B' : '#FFFFFF';

        ctx.beginPath();
        if (palette.useShapeCues && shape === 'square') {
          ctx.roundRect(px - r, py - r, r * 2, r * 2, 2.5);
        } else if (palette.useShapeCues && shape === 'diamond') {
          ctx.moveTo(px, py - r - 1);
          ctx.lineTo(px + r + 1, py);
          ctx.lineTo(px, py + r + 1);
          ctx.lineTo(px - r - 1, py);
          ctx.closePath();
        } else if (palette.useShapeCues && shape === 'triangle') {
          ctx.moveTo(px, py - r - 1);
          ctx.lineTo(px + r + 1, py + r - 1);
          ctx.lineTo(px - r - 1, py + r - 1);
          ctx.closePath();
        } else {
          ctx.arc(px, py, r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.font = isLowVision ? '900 14px Inter, sans-serif' : 'bold 9px Inter, sans-serif';
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        fillTextUnmirrored(ctx, label, px, py);
      });

      ctx.restore();
    }

    // 9. RIGHT STRUMMING HAND (Full translucent 21-point skeleton + Guitar Pick & Motion Trail)
    function drawStrummingHand(ctx, w, h, hand, now, palette, showFullSkeleton = false, isLowVision = false) {
      ctx.save();
      const lm = getRawLandmarks(hand);
      if (!lm || lm.length < 21) {
        ctx.restore();
        return;
      }

      const isZ = hand.isInZone;
      const activeColor = isLowVision
        ? (isZ ? '#34D399' : '#38BDF8')
        : isZ
          ? (palette.id === 'standard' ? '#6EE7B7' : palette.primaryHex)
          : 'rgba(255, 255, 255, 0.55)';

      // Full 21-point strumming hand skeleton (always visible cleanly)
      ctx.strokeStyle = activeColor;
      ctx.globalAlpha = isLowVision ? 0.95 : (isZ ? 0.78 : (showFullSkeleton ? 0.55 : 0.36));
      ctx.lineWidth = isLowVision ? (isZ ? 4.2 : 3.2) : (isZ ? 2.1 : 1.4);
      ctx.lineCap = 'round';

      HAND_CONNECTIONS.forEach(([start, end]) => {
        const p1 = lm[start];
        const p2 = lm[end];
        ctx.beginPath();
        ctx.moveTo(p1.x * w, p1.y * h);
        ctx.lineTo(p2.x * w, p2.y * h);
        ctx.stroke();
      });

      // Subtle joint nodes on all 21 landmarks
      for (let i = 0; i < 21; i++) {
        const pt = lm[i];
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.fillStyle = isZ ? activeColor : '#FFFFFF';
        ctx.globalAlpha = isTip ? (isZ ? 0.92 : 0.62) : (isZ ? 0.55 : 0.34);
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, isTip ? 3.2 : (i === 0 ? 3.4 : 2.0), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Pick position matches the 65/35 weighted index-thumb pick point in HandTrackingService
      const ix = lm[8].x * w;
      const iy = lm[8].y * h;
      const tx = lm[4].x * w;
      const ty = lm[4].y * h;
      const pickX = ix * 0.65 + tx * 0.35;
      const pickY = iy * 0.65 + ty * 0.35;

      strumTrailRef.current.push({ x: pickX, y: pickY, time: now });
      if (strumTrailRef.current.length > 7) strumTrailRef.current.shift();

      if (strumTrailRef.current.length >= 2 && isZ) {
        ctx.beginPath();
        ctx.moveTo(strumTrailRef.current[0].x, strumTrailRef.current[0].y);
        for (let i = 1; i < strumTrailRef.current.length; i++) {
          ctx.lineTo(strumTrailRef.current[i].x, strumTrailRef.current[i].y);
        }
        ctx.strokeStyle = palette.primaryHex;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Compact realistic guitar pick held between thumb & index (enlarged in Low Vision Mode)
      ctx.save();
      ctx.translate(pickX, pickY);
      if (isLowVision) ctx.scale(1.8, 1.8);
      ctx.globalAlpha = isLowVision ? 1 : (isZ ? 0.92 : 0.6);
      ctx.fillStyle = isLowVision ? (isZ ? '#34D399' : '#38BDF8') : (isZ ? palette.primaryHex : '#E5E7EB');
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(7, -7);
      ctx.quadraticCurveTo(0, -10, -7, -7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isLowVision || (palette.id === 'high-contrast' && isZ) ? '#000000' : '#FFFFFF';
      ctx.lineWidth = isLowVision ? 2.2 : 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // 10. Dual Hands HUD Status Indicator (responsive for phone, tablet, and desktop)
    function drawHandsHUD(ctx, w, h, hand, mode, palette, isLightBackdrop = false, detectedOverride = null) {
      ctx.save();
      const hasLeft = !!hand?.frettingHand;
      const hasRight = !!hand?.strummingHand;
      const isNarrow = w < 560;
      const isTablet = w < 768;

      const margin = isNarrow ? 10 : Math.min(56, w * 0.045);
      const pillW = isNarrow ? Math.floor((w - margin * 2 - 8) / 2) : Math.min(202, Math.floor((w - margin * 2 - 24) / 2));
      const padX = margin;
      const rightX = w - margin - pillW;
      const padY = isTablet ? Math.max(138, h * 0.21) : Math.max(96, h * 0.19);
      const pillH = isNarrow ? 24 : 26;

      ctx.font = isNarrow ? 'bold 9.5px Inter, sans-serif' : 'bold 11px Inter, sans-serif';
      const activePillFill = isLightBackdrop ? 'rgba(15, 23, 42, 0.88)' : 'rgba(0, 0, 0, 0.75)';
      const idlePillFill = isLightBackdrop ? 'rgba(255, 255, 255, 0.86)' : 'rgba(255, 255, 255, 0.05)';
      const idlePillStroke = isLightBackdrop ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.25)';
      const idlePillText = isLightBackdrop ? 'rgba(30, 41, 59, 0.85)' : 'rgba(255, 255, 255, 0.5)';
      const activeRightStroke = palette.primaryHex === '#09090B' ? '#FFFFFF' : palette.primaryHex;

      // Left Pill: Fretting Neck & Stabilized Chord Sign / Fretboard Fingertip Chord
      const detectedChord = detectedOverride || hand?.detectedChord;
      const sourceTag = detectedChord?.source === 'fretboard' ? 'FRET' : `${detectedChord?.fingers || 0}F`;
      const fretLabel = hasLeft
        ? (detectedChord?.id
            ? (isNarrow
                ? `✓ ${detectedChord.id} (${sourceTag})`
                : `✓ ${detectedChord.name.toUpperCase()} (${sourceTag})`)
            : (isNarrow ? '✕ MUTED' : '✕ MUTED (FIST)'))
        : (isNarrow ? '○ FORM CHORD' : '○ FORM CHORD ON NECK');

      ctx.fillStyle = hasLeft ? activePillFill : idlePillFill;
      ctx.strokeStyle = hasLeft
        ? (detectedChord?.id ? '#C9A978' : palette.muteHex)
        : idlePillStroke;
      ctx.lineWidth = hasLeft ? 1.5 : 1;
      if (palette.useShapeCues) ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.roundRect(padX, padY, pillW, pillH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = hasLeft
        ? (detectedChord?.id ? '#EDE0C8' : palette.muteHex)
        : idlePillText;
      ctx.textAlign = 'left';
      ctx.fillText(fretLabel, padX + 8, padY + (isNarrow ? 15 : 16), pillW - 14);

      // Right Pill: Strumming Zone
      ctx.fillStyle = hasRight ? activePillFill : idlePillFill;
      ctx.strokeStyle = hasRight ? activeRightStroke : idlePillStroke;
      ctx.lineWidth = hasRight ? 1.8 : 1;
      ctx.beginPath();
      ctx.roundRect(rightX, padY, pillW, pillH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hasRight ? activeRightStroke : idlePillText;
      ctx.textAlign = 'left';
      ctx.fillText(
        hasRight
          ? (hand.strummingHand.isInZone ? (isNarrow ? '■ READY' : '■ STRUM READY') : (isNarrow ? '✓ HAND' : '✓ STRUM HAND'))
          : (isNarrow ? '○ STRUM' : '○ STRUM HERE'),
        rightX + 8,
        padY + (isNarrow ? 15 : 16),
        pillW - 14
      );

      ctx.restore();
    }

    // 11. Idle Stance Guide (When no hands are in view)
    function drawIdleGuide(ctx, cx, cy, now, isLightBackdrop = false) {
      ctx.save();
      const hintOffset = Math.sin(now / 300) * 6;
      ctx.fillStyle = isLightBackdrop ? 'rgba(15, 23, 42, 0.78)' : 'rgba(237, 224, 200, 0.78)';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Fret on Neck (Left) • Strum over Soundhole (Right)', cx - 115, cy - 140 + hintOffset);
      ctx.fillText('⌄', cx, cy + 72 + hintOffset);
      ctx.restore();
    }

    // 11b. Subtle Animated Frame Brackets for Body-to-Guitar Distance Alignment
    function drawDistanceFitCue(ctx, w, h, distanceStatus, now) {
      ctx.save();
      const isTooClose = distanceStatus === 'too_close';
      const pulse = (Math.sin(now / 260) + 1) * 0.5; // 0..1
      const insetX = Math.max(24, w * 0.14);
      const insetY = Math.max(124, h * 0.24);
      const boxW = w - insetX * 2;
      const boxH = Math.max(120, h - insetY - Math.max(96, h * 0.18));
      const cornerLen = Math.min(28, w * 0.045);
      // Inward animation when too close (step back), outward when too far (move closer)
      const shift = isTooClose ? pulse * 10 : -pulse * 10;

      ctx.strokeStyle = isTooClose
        ? `rgba(56, 189, 248, ${0.42 + pulse * 0.35})`
        : `rgba(251, 191, 36, ${0.42 + pulse * 0.35})`;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';

      const x1 = insetX + shift;
      const y1 = insetY + shift * 0.6;
      const x2 = insetX + boxW - shift;
      const y2 = insetY + boxH - shift * 0.6;

      // Four subtle corner brackets framing the ideal guitar-body zone
      const corners = [
        [x1, y1, 1, 1],
        [x2, y1, -1, 1],
        [x1, y2, 1, -1],
        [x2, y2, -1, -1],
      ];
      corners.forEach(([cx, cy, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * cornerLen);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * cornerLen, cy);
        ctx.stroke();
      });

      ctx.restore();
    }

    // 12. Debug Diagnostics
    function drawDebugOverlay(ctx, w, h, hand, pose, mpDelegate, palette, curGuidance = null) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.strokeStyle = palette.primaryHex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(14, 14, 272, 202, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '12px monospace';
      ctx.fillStyle = palette.openHex;
      ctx.fillText(`FPS: ${fpsRef.current.fps} (${mpDelegate || 'INIT'})`, 24, 34);
      ctx.fillStyle = palette.secondaryHex;
      ctx.fillText(`Left Hand: ${hand?.frettingHand ? 'TRACKED ✓' : 'NO'}`, 24, 54);
      ctx.fillStyle = palette.primaryHex;
      ctx.fillText(`Right Hand: ${hand?.strummingHand ? 'TRACKED ✓' : 'NO'}`, 24, 74);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`Guitar Angle: ${(pose.angle * (180 / Math.PI)).toFixed(1)}°`, 24, 94);
      ctx.fillText(`Scale: ${pose.scale.toFixed(2)}x`, 24, 114);
      ctx.fillStyle = '#D4D4D8';
      ctx.fillText(`Hands Detected: ${hand?.handsCount || 0}`, 24, 134);
      ctx.fillText(`Vision Mode: ${palette.shortLabel}`, 24, 154);

      const luma = curGuidance?.brightness ?? '--';
      const lightLbl = curGuidance?.lightingStatus || 'good';
      ctx.fillStyle = lightLbl === 'too_dark' ? '#FB7185' : lightLbl === 'low_light' ? '#FBBF24' : '#34D399';
      ctx.fillText(`Light: ${luma} (${lightLbl})`, 24, 174);

      const fitTxt = curGuidance?.fitRatio != null ? `${curGuidance.fitRatio.toFixed(2)}x` : '--';
      const distLbl = curGuidance?.distanceStatus || 'unknown';
      ctx.fillStyle = distLbl === 'aligned' ? '#34D399' : distLbl === 'unknown' ? '#A1A1AA' : '#38BDF8';
      ctx.fillText(`Body Fit: ${fitTxt} (${distLbl}/${curGuidance?.source || 'none'})`, 24, 194);

      ctx.restore();
    }

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [videoRef, canvasRef]);

  // Helper: convert pointer clientX/Y into guitar local coordinates (lx, ly)
  const pointerToGuitarLocal = (clientX, clientY) => {
    const container = containerRef.current;
    if (!container) return null;
    const rect = container.getBoundingClientRect();
    const { width, height, visX, visY, displayScale } = viewportRef.current;
    if (!width || !height || !displayScale) return null;
    const elemX = clientX - rect.left;
    const elemY = clientY - rect.top;
    const px = visX + elemX / displayScale;
    const py = visY + elemY / displayScale;
    const normX = px / width;
    const normY = py / height;
    return screenToGuitarLocal(normX, normY, poseRef.current, width, height);
  };

  // Pointer drag to position fingertips (in Assessment Mode) OR drag to strum
  const handlePointerDown = (e) => {
    const { assessmentConfig: curAssessCfg } = latestPropsRef.current;
    if (curAssessCfg?.isActive) {
      const localPt = pointerToGuitarLocal(e.clientX, e.clientY);
      const entries = Object.values(draggedFingersRef.current || {});
      if (localPt && entries.length > 0) {
        let bestFinger = null;
        let bestDist = 30; // Generous grab radius in guitar local units
        for (const entry of entries) {
          const dist = Math.hypot(localPt.x - entry.lx, localPt.y - entry.ly);
          if (dist < bestDist) {
            bestDist = dist;
            bestFinger = entry.finger;
          }
        }
        if (bestFinger !== null) {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          activeDragFingerRef.current = { finger: bestFinger, pointerId: e.pointerId };
          draggedFingersRef.current = {
            ...draggedFingersRef.current,
            [bestFinger]: {
              finger: bestFinger,
              lx: localPt.x,
              ly: localPt.y,
              placed: true,
            },
          };
          return;
        }
      }
    }

    pointerDragRef.current = {
      isDown: true,
      lastY: e.clientY,
      startY: e.clientY,
    };
  };

  const handlePointerMove = (e) => {
    if (activeDragFingerRef.current) {
      const localPt = pointerToGuitarLocal(e.clientX, e.clientY);
      if (localPt) {
        const { finger } = activeDragFingerRef.current;
        draggedFingersRef.current = {
          ...draggedFingersRef.current,
          [finger]: {
            finger,
            lx: localPt.x,
            ly: localPt.y,
            placed: true,
          },
        };
      }
      return;
    }

    if (!pointerDragRef.current.isDown) return;
    const dy = e.clientY - pointerDragRef.current.lastY;

    if (Math.abs(dy) > 18) {
      const direction = dy > 0 ? 'down' : 'up';
      if (onDirectStrum) onDirectStrum(direction, 0.9);
      pointerDragRef.current.lastY = e.clientY;
    }
  };

  const handlePointerUp = (e) => {
    if (activeDragFingerRef.current) {
      const { finger, pointerId } = activeDragFingerRef.current;
      e.currentTarget.releasePointerCapture?.(pointerId);
      activeDragFingerRef.current = null;

      const {
        activeChord: curActiveChord,
        instrument: curInstrument,
        handData: propHandData,
        handDataRef: curHandDataRef,
        onAssessmentEval: curOnEval,
        onAssessmentFingerDrop: curOnFingerDrop,
      } = latestPropsRef.current;

      if (curActiveChord) {
        const { width, height } = viewportRef.current;
        const curHandData = curHandDataRef?.current ?? propHandData;
        const evalData = evaluateChordPlacement(
          curActiveChord,
          curHandData?.frettingHand || null,
          poseRef.current,
          width,
          height,
          curInstrument?.stringCount || 6,
          draggedFingersRef.current
        );
        if (curOnEval) curOnEval(evalData);
        if (curOnFingerDrop) {
          const fingerResult = evalData.fingerResults?.find((f) => f.finger === finger) || null;
          curOnFingerDrop({ finger, fingerResult, evalData });
        }
      }
      return;
    }

    if (pointerDragRef.current.isDown) {
      const totalDy = e.clientY - pointerDragRef.current.startY;
      if (Math.abs(totalDy) <= 15) {
        if (onDirectStrum) onDirectStrum('down', 0.85);
      }
      pointerDragRef.current.isDown = false;
    }
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full h-full overflow-hidden select-none touch-none cursor-pointer transition-colors duration-300 ${
        theme === 'light' ? 'bg-slate-100' : 'bg-black'
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="ar-mirror absolute inset-0 w-full h-full object-cover pointer-events-none"
      />
      {/* Low Vision Mode: Matte Camera Background Dimmer (eliminates visual clutter behind AR guitar) */}
      {lowVisionMode && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none bg-black transition-opacity duration-300"
          style={{ opacity: lowVisionDimmer }}
        />
      )}
      <canvas
        ref={canvasRef}
        className="ar-mirror absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {/* Low Vision Mode: Sleek High-Contrast Chord & Hand-Ready Banner (WCAG AAA) */}
      {lowVisionMode && activeChord && (
        <div
          role="status"
          aria-live="polite"
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-none absolute top-[11.25rem] sm:top-[10.5rem] md:top-[6.25rem] left-2 sm:left-4 z-20 flex items-center gap-3.5 px-3.5 py-2.5 rounded-2xl bg-[#11131A]/95 border-2 border-white/30 shadow-[0_14px_36px_rgba(0,0,0,0.9)] max-w-[calc(100vw-1rem)]"
        >
          <div className="flex items-center justify-center min-w-[3.75rem] h-14 px-3 rounded-xl bg-[#38BDF8] text-[#09090B] font-black text-3xl sm:text-4xl leading-none tracking-tight shadow-inner">
            {activeChord.id}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-sky-300">
              ACTIVE CHORD
            </span>
            <span className="text-lg sm:text-xl font-extrabold text-white leading-tight truncate">
              {activeChord.name}
            </span>
            <span
              className={`mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${
                handData?.strummingHand?.isInZone
                  ? 'text-emerald-300'
                  : 'text-sky-300'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full ${
                  handData?.strummingHand?.isInZone ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
              {handData?.strummingHand?.isInZone
                ? 'STRUM READY'
                : handData?.handsCount > 0
                  ? 'MOVE HAND TO BOX'
                  : 'TAP STRUM OR RAISE HAND'}
            </span>
          </div>
        </div>
      )}

      {/* Google MediaPipe Engine Status Pill (Top Left, hidden when full debug overlay is open) */}
      {!debugMode && isCameraOn && stream && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute top-2.5 left-2 sm:top-3 sm:left-4 z-20 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border backdrop-blur-md text-[10px] sm:text-[11px] font-mono shadow-lg transition-colors max-w-[calc(100vw-11rem)] truncate ${
            theme === 'light'
              ? 'bg-white/85 border-slate-900/15 text-slate-800'
              : 'bg-black/65 border-white/10 text-zinc-300'
          }`}
        >
          {trackingStatus === 'loading' && (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping shrink-0" />
              <span className="truncate">Loading Hands AI...</span>
            </>
          )}
          {trackingStatus === 'active' && (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#00FF7F] shrink-0" />
              <span className="truncate">
                <span className="hidden sm:inline">MediaPipe </span>
                {trackingDelegate || 'GPU'} •{' '}
                {handData?.handsCount > 0 ? `${handData.handsCount}H` : 'Ready'}
              </span>
            </>
          )}
          {trackingStatus === 'error' && (
            <>
              <span className="w-2 h-2 rounded-full bg-crimson shrink-0" />
              <span className={theme === 'light' ? 'text-rose-700 font-semibold' : 'text-rose-300'}>
                Tracking Error
              </span>
              {onRetryTracking && (
                <button
                  onClick={onRetryTracking}
                  className="ml-1 px-2 py-0.5 rounded bg-crimson text-on-accent font-bold hover:opacity-90 transition-opacity shrink-0"
                >
                  Retry
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* AR Environment & Body-to-Guitar Alignment Guidance HUD */}
      {hasActiveCameraStream && (() => {
        const isTooDark = guidance.lightingStatus === 'too_dark';
        const isLowLight = guidance.lightingStatus === 'low_light';
        const isTooClose = guidance.distanceStatus === 'too_close';
        const isTooFar = guidance.distanceStatus === 'too_far';
        const isJustAligned = guidance.justAligned && !isTooDark;

        if (!isTooDark && !isLowLight && !isTooClose && !isTooFar && !isJustAligned) {
          return null;
        }

        const fitPercent =
          guidance.fitRatio != null
            ? Math.max(6, Math.min(94, ((guidance.fitRatio - 0.45) / 1.1) * 100))
            : 50;

        const isLightTheme = theme === 'light';

        return (
          <div
            role="status"
            aria-live="assertive"
            onPointerDown={(e) => e.stopPropagation()}
            className={`pointer-events-none absolute ${
              lowVisionMode ? 'top-[17.5rem] md:top-[11.25rem]' : 'top-[10rem] md:top-[7.25rem]'
            } left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 max-w-[92vw] sm:max-w-md px-2`}
          >
            {/* Priority 1: Too Dark Warning */}
            {isTooDark && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border backdrop-blur-md shadow-xl transition-all ${
                  lowVisionMode
                    ? 'bg-[#11131A] border-2 border-sky-400 text-white px-4 py-2.5'
                    : isLightTheme
                      ? 'bg-rose-50/95 border-rose-400/70 text-rose-950'
                      : 'bg-rose-950/85 border-rose-400/55 text-rose-100'
                }`}
              >
                <div className="flex items-center justify-center w-7 h-7 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-400 shrink-0">
                  <Sun className="w-4 h-4 animate-pulse" />
                </div>
                <div className="flex flex-col leading-tight">
                  <span className={lowVisionMode ? 'text-sm font-extrabold text-white' : 'text-xs font-bold tracking-wide'}>
                    Too Dark — Move to a Brighter Area
                  </span>
                  <span
                    className={
                      lowVisionMode
                        ? 'text-xs text-zinc-200'
                        : `text-[10px] ${isLightTheme ? 'text-rose-700' : 'text-rose-200/80'}`
                    }
                  >
                    Go toward a light source so the camera can track your body &amp; hands
                  </span>
                </div>
              </div>
            )}

            {/* Priority 2: Body-to-Guitar Distance Guidance (Step Back / Move Closer) */}
            {(isTooClose || isTooFar) && (
              <div
                className={`flex flex-col gap-1 px-3 py-1.5 rounded-2xl border backdrop-blur-md shadow-xl transition-all w-full max-w-[340px] ${
                  lowVisionMode
                    ? 'bg-[#11131A] border-2 border-sky-400 text-white px-4 py-2.5'
                    : isTooClose
                      ? isLightTheme
                        ? 'bg-sky-50/95 border-sky-400/70 text-sky-950'
                        : 'bg-sky-950/85 border-sky-400/55 text-sky-100'
                      : isLightTheme
                        ? 'bg-amber-50/95 border-amber-400/70 text-amber-950'
                        : 'bg-amber-950/85 border-amber-400/55 text-amber-100'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`flex items-center justify-center w-7 h-7 rounded-xl border shrink-0 ${
                      lowVisionMode
                        ? 'bg-[#38BDF8] border-sky-200 text-[#09090B]'
                        : isTooClose
                          ? 'bg-sky-400/20 border-sky-400/50 text-sky-300'
                          : 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                    }`}
                  >
                    {isTooClose ? (
                      <ZoomOut className="w-3.5 h-3.5 animate-pulse" />
                    ) : (
                      <ZoomIn className="w-3.5 h-3.5 animate-pulse" />
                    )}
                  </div>
                  <div className="flex flex-col leading-tight">
                    <span className={lowVisionMode ? 'text-sm font-extrabold text-white' : 'text-xs font-bold tracking-wide'}>
                      {isTooClose ? 'Step Back (Umatras)' : 'Move Closer (Umabante)'}
                    </span>
                    <span
                      className={
                        lowVisionMode
                          ? 'text-xs text-zinc-200'
                          : `text-[10px] ${
                              isTooClose
                                ? isLightTheme
                                  ? 'text-sky-700'
                                  : 'text-sky-200/80'
                                : isLightTheme
                                  ? 'text-amber-800'
                                  : 'text-amber-200/80'
                            }`
                      }
                    >
                      {isTooClose
                        ? 'Move slightly back so your body fits the AR guitar'
                        : 'Move closer so your body lines up with the AR guitar'}
                    </span>
                  </div>
                </div>

                {/* Live Fit Distance Meter */}
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[9px] font-mono uppercase opacity-75">Far</span>
                  <div className="relative flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                    {/* Ideal center sweet-spot band */}
                    <div className="absolute inset-y-0 left-[26%] right-[26%] bg-emerald-400/45 rounded-full" />
                    {/* Live body position marker */}
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-white shadow transition-all duration-200 ${
                        isTooClose ? 'bg-sky-400' : 'bg-amber-400'
                      }`}
                      style={{ left: `${fitPercent}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-mono uppercase opacity-75">Close</span>
                </div>
              </div>
            )}

            {/* Priority 3: Mild Low Light Advisory (when not already too_dark) */}
            {!isTooDark && isLowLight && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border backdrop-blur-md shadow-lg text-[11px] font-medium ${
                  isLightTheme
                    ? 'bg-amber-50/90 border-amber-400/60 text-amber-900'
                    : 'bg-amber-950/80 border-amber-400/45 text-amber-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Dim lighting — move closer to a light source for better tracking</span>
              </div>
            )}

            {/* Brief Confirmation when user aligns into the sweet spot */}
            {isJustAligned && !isTooClose && !isTooFar && (
              <div
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border backdrop-blur-md shadow-lg text-xs font-bold ${
                  isLightTheme
                    ? 'bg-emerald-50/95 border-emerald-400/70 text-emerald-900'
                    : 'bg-emerald-950/85 border-emerald-400/55 text-emerald-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Perfect Distance — Body Aligned with Guitar</span>
              </div>
            )}
          </div>
        );
      })()}

      {/* Camera Status Overlay (only shown when camera isn't streaming) */}
      {(cameraLoading || cameraError || !isCameraOn || !stream) && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute top-24 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2.5 rounded-xl border backdrop-blur-md shadow-xl text-xs transition-colors ${
            theme === 'light'
              ? 'bg-white/90 border-slate-900/15 text-slate-800'
              : 'bg-zinc-950/85 border-white/15 text-zinc-200'
          }`}
        >
          {cameraLoading ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
              <span>Starting webcam feed...</span>
            </>
          ) : cameraError ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-crimson" />
              <span className={theme === 'light' ? 'text-rose-700 font-semibold' : 'text-rose-300 font-medium'}>
                {cameraError}
              </span>
              {onRetryCamera && (
                <button
                  onClick={onRetryCamera}
                  className="px-3 py-1 rounded-lg bg-crimson hover:opacity-90 text-on-accent font-bold transition-opacity"
                >
                  Retry Camera
                </button>
              )}
            </>
          ) : (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-zinc-500" />
              <span>Camera is off</span>
              {onRetryCamera && (
                <button
                  onClick={onRetryCamera}
                  className="px-3 py-1 rounded-lg bg-crimson hover:opacity-90 text-on-accent font-bold transition-opacity"
                >
                  Enable Camera
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default ARView;
