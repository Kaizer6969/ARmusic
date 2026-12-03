import React, { useEffect, useRef } from 'react';
import { DEFAULT_STRUM_ZONE, HAND_CONNECTIONS, toRawZone } from '../services/handTracking';
import { getColorBlindPalette } from '../services/colorBlindConfig';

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
  activeChord,
  instrument,
  strumZone = DEFAULT_STRUM_ZONE,
  debugMode = false,
  colorBlindMode = 'standard',
  theme = 'dark',
  lastStrumFeedback = null,
  onStringPositionsCalculated = null,
  onDirectStrum = null,
  anchorMode = 'fixed', // 'fixed' (locked guitar) | 'dynamic' (follows hands)
}) {
  const animFrameRef = useRef(null);
  const vibratingStringsRef = useRef(new Map());
  const strumRipplesRef = useRef([]);
  const strumTrailRef = useRef([]);
  const fpsRef = useRef({ lastTime: performance.now(), frames: 0, fps: 60 });
  const lastReportedStringsRef = useRef([]);

  const latestPropsRef = useRef({
    handData,
    activeChord,
    instrument,
    strumZone,
    debugMode,
    anchorMode,
    colorBlindMode,
    theme,
    hasCameraStream: Boolean(isCameraOn && stream),
    onStringPositionsCalculated,
    trackingDelegate,
    trackingStatus,
  });
  latestPropsRef.current = {
    handData,
    activeChord,
    instrument,
    strumZone,
    debugMode,
    anchorMode,
    colorBlindMode,
    theme,
    hasCameraStream: Boolean(isCameraOn && stream),
    onStringPositionsCalculated,
    trackingDelegate,
    trackingStatus,
  };

  // Smooth anti-jitter pose state + tracking hold persistence
  const poseRef = useRef({
    soundholeX: 0,
    soundholeY: 0,
    angle: -0.17, // Natural -10° UP-RIGHT neck tilt in mirrored selfie view (body left, neck right)
    scale: 1.0,
    initialized: false,
    lastTrackedTime: 0,
    heldX: 0,
    heldY: 0,
    heldAngle: -0.17,
    heldScale: 1.0,
  });

  const pointerDragRef = useRef({ isDown: false, lastY: 0, startY: 0 });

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
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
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

  // Vibration triggers
  useEffect(() => {
    if (lastStrumFeedback) {
      const { stringIndex = 0, velocity = 0.8, direction = 'down', isChordStrum = false } = lastStrumFeedback;
      const stringCount = instrument?.stringCount || 6;

      if (isChordStrum) {
        for (let i = 0; i < stringCount; i++) {
          vibratingStringsRef.current.set(i, {
            startTime: performance.now() + i * 16,
            intensity: Math.min(1.2, Math.max(0.4, velocity)),
            freq: 18 + i * 6,
          });
        }
      } else {
        vibratingStringsRef.current.set(stringIndex, {
          startTime: performance.now(),
          intensity: Math.min(1.2, Math.max(0.4, velocity)),
          freq: 20 + stringIndex * 8,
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
          maxRadius: 110,
          alpha: 1,
          color: direction === 'down' ? activePalette.primaryHex : activePalette.perfectHex,
          direction,
        });
      }
    }
  }, [lastStrumFeedback, instrument]);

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
        handData: curHandData,
        activeChord: curActiveChord,
        instrument: curInstrument,
        strumZone: curStrumZone,
        debugMode: curDebugMode,
        anchorMode: curAnchorMode,
        colorBlindMode: curColorBlindMode,
        theme: curTheme,
        hasCameraStream: curHasCameraStream,
        onStringPositionsCalculated: curOnStrings,
        trackingDelegate: curDelegate,
      } = latestPropsRef.current;

      // Buffer size: video frame dims when streaming (set on `loadeddata`; this guard only
      // catches camera switches), otherwise the element size so the guitar still renders.
      const video = videoRef?.current;
      const hasVideoFrame = !!(curHasCameraStream && video && video.videoWidth > 0 && video.videoHeight > 0);
      const targetW = hasVideoFrame ? video.videoWidth : canvas.clientWidth || window.innerWidth;
      const targetH = hasVideoFrame ? video.videoHeight : canvas.clientHeight || window.innerHeight;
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

      // ── Guitar Pose (Mirrored Selfie Orientation: Body on LEFT, Neck extending UP-RIGHT) ──
      // Neck extends along +X and Canvas +Y is DOWN, so a NEGATIVE angle tilts the neck UP-RIGHT.
      const pose = poseRef.current;
      const defaultSoundholeX = visX + visW * 0.34;
      const defaultSoundholeY = visY + visH * 0.62;
      const defaultAngle = -0.17; // -10° natural UP-RIGHT neck angle matching mirrored selfie holding posture
      // Clean holographic acoustic proportions (~750w × 236h local units)
      const defaultScale = Math.min((visW * 0.62) / 750, (visH * 0.42) / 236);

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
        // Fretting hand (RIGHT side of screen): finger-wrap centerline along knuckles/middle PIP
        const fMcpX = ((fLm[5]?.x ?? fLm[0].x) + (fLm[13]?.x ?? fLm[0].x)) * 0.5;
        const fMcpY = ((fLm[5]?.y ?? fLm[0].y) + (fLm[13]?.y ?? fLm[0].y)) * 0.5;
        const fx = (fMcpX * 0.68 + (fLm[10]?.x ?? fMcpX) * 0.32) * width;
        const fy = (fMcpY * 0.68 + (fLm[10]?.y ?? fMcpY) * 0.32) * height;

        // Strumming hand (LEFT side of screen): palm center blended slightly toward wrist
        const sx = ((sLm[9]?.x ?? sLm[0].x) * 0.72 + sLm[0].x * 0.28) * width;
        const sy = ((sLm[9]?.y ?? sLm[0].y) * 0.72 + sLm[0].y * 0.28) * height;

        // Plausible selfie posture: Strumming hand is to the LEFT of Fretting hand (sx < fx)
        if (sx < fx && fx - sx > visW * 0.14) {
          targetX = sx;
          targetY = sy;
          const rawAngle = Math.atan2(fy - sy, fx - sx);
          targetAngle = Math.max(-0.48, Math.min(0.14, rawAngle));
          const handDist = Math.hypot(fx - sx, fy - sy);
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
        const localY = -16 + (i / (stringCount - 1 || 1)) * 32;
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

      // 1. Spruce-top Dreadnought Body & Tortoiseshell Pickguard
      drawRealisticGuitarBody(ctx, palette);

      // 2. Soundhole & Rosette (drawn beneath strings so strings cross over the hole)
      drawRealisticSoundhole(ctx, rightHand?.isInZone, palette);

      // 3. Sculpted Rosewood Bridge, Bone Saddle & 6 Bridge Pins
      drawRealisticBridge(ctx, stringCount, palette);

      // 4. Rosewood Fretboard, Nickel Frets, Inlays & Chord Markers
      drawRealisticFretboard(ctx, stringCount, curActiveChord, leftHand, palette, isLightBackdrop);

      // 5. Mahogany Headstock with 3-on-a-side Chrome Tuners
      drawHeadstock(ctx, palette);

      // 6. Six Phosphor-Bronze & Steel Strings with Contact Shadows & Vibration
      drawRealisticStrings(ctx, stringCount, curActiveChord, now, palette);

      ctx.restore();

      // ── Z-Layer 3: Real Live-Video Hand Occlusion (Fingers wrap IN FRONT of fretboard & strings) ──
      if (hasVideoFrame && (leftHand || rightHand)) {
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
        drawFrettingHand(ctx, width, height, leftHand, now, palette, curDebugMode || palette.useShapeCues);
      }

      if (rightHand) {
        drawStrummingHand(ctx, width, height, rightHand, now, palette, curDebugMode || palette.useShapeCues);
      } else if (!leftHand) {
        ctx.save();
        enterScreenSpace(ctx, width);
        drawIdleGuide(ctx, pose.soundholeX, pose.soundholeY, now, isLightBackdrop);
        ctx.restore();
      }

      // 8b. Alignment aids: STRUM_ZONE box (debug toggle) + index fingertip (landmark 8) dot
      if (curDebugMode) {
        drawStrumZoneDebug(ctx, width, height, curStrumZone || DEFAULT_STRUM_ZONE, rightHand, palette);
      }
      if (rightHand) {
        drawFingertipDot(ctx, width, height, rightHand, palette);
      }

      // 9 & 10. HUD layer: screen space, laid out in CSS pixels of the visible (cropped) area
      ctx.save();
      enterScreenSpace(ctx, width);
      ctx.translate(visX, visY);
      ctx.scale(1 / displayScale, 1 / displayScale);

      // 9. Dual Hand Status Badges
      drawHandsHUD(ctx, clientW, clientH, curHandData, curAnchorMode, palette, isLightBackdrop);

      // 10. Debug Info
      if (curDebugMode) {
        drawDebugOverlay(ctx, clientW, clientH, curHandData, pose, curDelegate, palette);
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

    // Debug: STRUM_ZONE bounding box, converted to raw MediaPipe X for this canvas
    function drawStrumZoneDebug(ctx, w, h, zone, rightHand, palette) {
      const raw = toRawZone(zone);
      const active = !!rightHand?.isInZone;
      ctx.save();
      ctx.strokeStyle = active ? palette.zoneActiveHex : 'rgba(255, 255, 255, 0.45)';
      ctx.fillStyle = active ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.025)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(raw.x * w, raw.y * h, raw.width * w, raw.height * h);
      ctx.strokeRect(raw.x * w, raw.y * h, raw.width * w, raw.height * h);
      ctx.setLineDash([]);

      // Label at the box's on-screen top-left corner (= raw top-right)
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = active ? palette.zoneActiveHex : 'rgba(255, 255, 255, 0.7)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      fillTextUnmirrored(ctx, active ? 'STRUM_ZONE • ACTIVE' : 'STRUM_ZONE', (raw.x + raw.width) * w - 6, raw.y * h + 6);
      ctx.restore();
    }

    // Tracking dot on the strumming hand's index fingertip (landmark 8)
    function drawFingertipDot(ctx, w, h, rightHand, palette) {
      const tip = rightHand.rawIndexTip || getRawLandmarks(rightHand)[8];
      if (!tip) return;
      const x = tip.x * w;
      const y = tip.y * h;
      ctx.save();
      ctx.fillStyle = rightHand.isInZone ? palette.zoneActiveHex : '#FFFFFF';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 8;
      ctx.shadowColor = ctx.fillStyle;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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

        // Subtle contact shadow cast by the hand onto the guitar surface
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.filter = 'blur(5px)';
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
    // Mirrored Selfie Orientation: Lower Bout extends LEFT (-X), Neck & Headstock extend RIGHT (+X)

    // Helper: Holographic Cyan glow in Standard mode; accessible palette glow in Color-Blind modes
    function getHoloAccent(palette) {
      if (palette.id === 'standard') {
        return {
          glow: '#38E8FF',
          core: '#E8FCFF',
          soft: 'rgba(56, 232, 255, 0.35)',
          bodyFillA: 'rgba(8, 16, 26, 0.44)',
          bodyFillB: 'rgba(5, 11, 20, 0.62)',
          neckFill: 'rgba(8, 18, 30, 0.56)',
          stringBase: '#C8F4FF',
        };
      }
      return {
        glow: palette.guitarRimHex,
        core: palette.id === 'high-contrast' ? '#FFFFFF' : palette.secondaryHex,
        soft: palette.guitarGlowRgba,
        bodyFillA: 'rgba(10, 14, 24, 0.48)',
        bodyFillB: 'rgba(6, 9, 16, 0.66)',
        neckFill: 'rgba(10, 14, 24, 0.60)',
        stringBase: palette.secondaryHex,
      };
    }

    // 1. Sleek Translucent Holographic Acoustic Guitar Body (Glowing Cyan Outline, Body LEFT → Neck RIGHT)
    function drawRealisticGuitarBody(ctx, palette) {
      ctx.save();
      const holo = getHoloAccent(palette);

      const traceBodyPath = () => {
        ctx.beginPath();
        // Neck heel joins upper bout on the RIGHT (+124)
        ctx.moveTo(124, -24);
        // Top edge: Upper bout (+X) → Waist → Lower bout (-X) → Tail (-226)
        ctx.bezierCurveTo(124, -84, 84, -104, 28, -94);
        ctx.bezierCurveTo(-6, -88, -22, -68, -50, -72);
        ctx.bezierCurveTo(-96, -80, -128, -124, -178, -118);
        ctx.bezierCurveTo(-216, -112, -228, -62, -228, 0);
        // Bottom edge: Tail (-228) → Lower bout → Waist → Upper bout (+124)
        ctx.bezierCurveTo(-228, 62, -216, 112, -178, 118);
        ctx.bezierCurveTo(-128, 124, -96, 80, -50, 72);
        ctx.bezierCurveTo(-22, 68, -6, 88, 28, 94);
        ctx.bezierCurveTo(84, 104, 124, 84, 124, 24);
        ctx.closePath();
      };

      // Semi-transparent dark glass interior so user's shirt & arm subtly show through like real AR
      traceBodyPath();
      const glassGrad = ctx.createRadialGradient(-30, -8, 20, -40, 0, 220);
      glassGrad.addColorStop(0, holo.bodyFillA);
      glassGrad.addColorStop(1, holo.bodyFillB);
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Subtle glossy highlight along upper rim
      ctx.save();
      ctx.clip();
      const sheen = ctx.createLinearGradient(110, -115, -190, 115);
      sheen.addColorStop(0, 'rgba(200, 248, 255, 0.12)');
      sheen.addColorStop(0.35, 'rgba(56, 232, 255, 0.03)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
      ctx.fillStyle = sheen;
      ctx.fillRect(-240, -135, 380, 270);
      ctx.restore();

      // Outer glowing holographic neon rim
      traceBodyPath();
      ctx.shadowBlur = 22;
      ctx.shadowColor = holo.glow;
      ctx.strokeStyle = holo.glow;
      ctx.lineWidth = palette.useShapeCues ? 3.8 : 3.2;
      ctx.stroke();

      // Crisp ice-white/cyan inner outline core
      ctx.shadowBlur = 6;
      ctx.shadowColor = holo.glow;
      ctx.strokeStyle = holo.core;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
    }

    // 2. Sleek Holographic Fretboard (Neck extending RIGHT from +52 to Nut at +435)
    function drawRealisticFretboard(ctx, stringCount, chord, leftHand, palette, isLightBackdrop = false) {
      ctx.save();
      const holo = getHoloAccent(palette);
      const neckJointX = 52;
      const nutX = 435;
      const neckWidthAtJoint = 46;
      const neckWidthAtNut = 36;
      const totalActiveFrets = 5;

      // Translucent dark-glass fretboard surface
      ctx.beginPath();
      ctx.moveTo(neckJointX, -neckWidthAtJoint / 2);
      ctx.lineTo(nutX, -neckWidthAtNut / 2);
      ctx.lineTo(nutX, neckWidthAtNut / 2);
      ctx.lineTo(neckJointX, neckWidthAtJoint / 2);
      ctx.closePath();

      ctx.fillStyle = holo.neckFill;
      ctx.fill();

      // Glowing top & bottom fretboard rails
      ctx.shadowBlur = 10;
      ctx.shadowColor = holo.glow;
      ctx.strokeStyle = holo.glow;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = holo.core;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Fret wires: Fret 1 starts near the Nut (+435) and progresses inward toward the Soundhole (+52)
      const fretXPositions = [nutX];
      const neckLength = Math.abs(nutX - neckJointX);
      const activeSpan = neckLength * 0.64;

      for (let f = 1; f <= totalActiveFrets; f++) {
        const ratio = (1 - Math.pow(0.92, f)) / (1 - Math.pow(0.92, totalActiveFrets));
        const fx = nutX - activeSpan * ratio;
        fretXPositions.push(fx);

        const t = (nutX - fx) / neckLength;
        const currentWidth = neckWidthAtNut + (neckWidthAtJoint - neckWidthAtNut) * t;
        const isHovered = leftHand?.hoveredFret === f;

        ctx.strokeStyle = isHovered ? holo.core : holo.glow;
        ctx.globalAlpha = isHovered ? 1 : 0.72;
        ctx.lineWidth = isHovered ? 2.6 : 1.5;
        ctx.shadowBlur = isHovered ? 12 : 4;
        ctx.shadowColor = holo.glow;

        ctx.beginPath();
        ctx.moveTo(fx, -currentWidth / 2 + 1);
        ctx.lineTo(fx, currentWidth / 2 - 1);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.font = isHovered ? 'bold 10px Inter, sans-serif' : '9px Inter, sans-serif';
        ctx.fillStyle = isHovered
          ? (isLightBackdrop ? '#0f172a' : holo.core)
          : (isLightBackdrop ? 'rgba(15, 23, 42, 0.72)' : 'rgba(200, 245, 255, 0.62)');
        ctx.textAlign = 'center';
        ctx.fillText(`Fret ${f}`, (fretXPositions[f - 1] + fx) / 2, currentWidth / 2 + 13);
      }

      // Upper acoustic fret wires (6..12) running cleanly into the soundhole edge
      const upperStart = fretXPositions[totalActiveFrets];
      const upperSpan = upperStart - neckJointX - 4;
      const upperFrets = 7;
      for (let uf = 1; uf <= upperFrets; uf++) {
        const r = (1 - Math.pow(0.89, uf)) / (1 - Math.pow(0.89, upperFrets));
        const fx = upperStart - upperSpan * r;
        const t = (nutX - fx) / neckLength;
        const currentWidth = neckWidthAtNut + (neckWidthAtJoint - neckWidthAtNut) * t;

        ctx.strokeStyle = holo.glow;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(fx, -currentWidth / 2 + 1);
        ctx.lineTo(fx, currentWidth / 2 - 1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Glowing Nut bar at +435
      ctx.fillStyle = holo.core;
      ctx.shadowBlur = 8;
      ctx.shadowColor = holo.glow;
      ctx.fillRect(nutX - 1, -neckWidthAtNut / 2 - 1, 5, neckWidthAtNut + 2);
      ctx.shadowBlur = 0;

      // Active Chord Position Markers (glowing cyan dots in standard mode; accessible colors/shapes in CB modes)
      if (chord && chord.strings) {
        chord.strings.forEach((strObj, sIdx) => {
          if (sIdx >= stringCount) return;
          const { fret, finger } = strObj;
          const strY = -16 + (sIdx / (stringCount - 1)) * 32;

          if (fret === 0) {
            if (palette.useShapeCues) {
              ctx.strokeStyle = palette.openHex;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.arc(nutX + 14, strY, 6, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.font = 'bold 10px Inter, sans-serif';
            ctx.fillStyle = palette.id === 'standard' ? '#38E8FF' : palette.openHex;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('O', nutX + 14, strY + 0.5);
          } else if (fret === -1) {
            if (palette.useShapeCues) {
              ctx.strokeStyle = palette.muteHex;
              ctx.lineWidth = 1.3;
              ctx.strokeRect(nutX + 9, strY - 5, 10, 10);
            }
            ctx.font = 'bold 11px Inter, sans-serif';
            ctx.fillStyle = palette.muteHex;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×', nutX + 14, strY);
          } else if (fret > 0 && fret <= totalActiveFrets) {
            const markerX = (fretXPositions[fret - 1] + fretXPositions[fret]) / 2;
            const dotColor = palette.id === 'standard' ? '#22D3EE' : palette.primaryHex;

            ctx.shadowBlur = 12;
            ctx.shadowColor = dotColor;
            ctx.fillStyle = dotColor;
            ctx.strokeStyle = palette.id === 'high-contrast' ? '#000000' : '#FFFFFF';
            ctx.lineWidth = 1.5;

            ctx.beginPath();
            if (palette.useShapeCues && finger === 1) {
              ctx.roundRect(markerX - 8, strY - 8, 16, 16, 3);
            } else if (palette.useShapeCues && finger === 3) {
              ctx.moveTo(markerX, strY - 9);
              ctx.lineTo(markerX + 9, strY);
              ctx.lineTo(markerX, strY + 9);
              ctx.lineTo(markerX - 9, strY);
              ctx.closePath();
            } else if (palette.useShapeCues && finger === 4) {
              ctx.moveTo(markerX, strY - 9);
              ctx.lineTo(markerX + 9, strY + 7);
              ctx.lineTo(markerX - 9, strY + 7);
              ctx.closePath();
            } else {
              ctx.arc(markerX, strY, 7.5, 0, Math.PI * 2);
            }
            ctx.fill();
            ctx.stroke();

            ctx.shadowBlur = 0;
            ctx.font = 'bold 9.5px Inter, sans-serif';
            ctx.fillStyle = palette.id === 'standard' ? '#04121C' : palette.onPrimaryTextHex;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(finger ? `${finger}` : '', markerX, strY + 0.5);
          }
        });
      }

      ctx.restore();
    }

    // 3. Sleek Holographic Headstock (extending RIGHT from Nut at +435)
    function drawHeadstock(ctx, palette) {
      ctx.save();
      const holo = getHoloAccent(palette);
      const nutX = 435;

      // Minimal glowing headstock outline
      ctx.beginPath();
      ctx.moveTo(nutX + 4, -18);
      ctx.lineTo(nutX + 78, -23);
      ctx.quadraticCurveTo(nutX + 90, -22, nutX + 91, -12);
      ctx.lineTo(nutX + 91, 12);
      ctx.quadraticCurveTo(nutX + 90, 22, nutX + 78, 23);
      ctx.lineTo(nutX + 4, 18);
      ctx.closePath();

      ctx.fillStyle = holo.neckFill;
      ctx.fill();
      ctx.shadowBlur = 10;
      ctx.shadowColor = holo.glow;
      ctx.strokeStyle = holo.glow;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3-on-a-side holographic tuner keys
      const pegXPositions = [nutX + 24, nutX + 46, nutX + 68];
      pegXPositions.forEach((px) => {
        [-27, 27].forEach((py) => {
          ctx.strokeStyle = holo.glow;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px, py > 0 ? py - 6 : py + 6);
          ctx.lineTo(px, py);
          ctx.stroke();

          ctx.fillStyle = holo.core;
          ctx.beginPath();
          ctx.ellipse(px, py, 4.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      });

      ctx.restore();
    }

    // 4. Six Crisp Glowing Silver-Cyan Holographic Strings (Bridge -118 → Nut +435)
    function drawRealisticStrings(ctx, stringCount, chord, now, palette) {
      ctx.save();
      const holo = getHoloAccent(palette);
      const isStandard = palette.id === 'standard';
      const startX = -118;
      const endX = 435;
      const noteLabels = stringCount === 4 ? ['E', 'A', 'D', 'G'] : ['E', 'A', 'D', 'G', 'B', 'e'];

      for (let idx = 0; idx < stringCount; idx++) {
        const baseY = -16 + (idx / (stringCount - 1 || 1)) * 32;
        const vibration = vibratingStringsRef.current.get(idx);
        let amplitude = 0;

        if (vibration) {
          const elapsed = (now - vibration.startTime) / 1000;
          if (elapsed < 0.38) {
            const decay = Math.exp(-elapsed * 9);
            amplitude = vibration.intensity * 5.5 * decay * Math.sin(elapsed * vibration.freq * Math.PI);
          } else {
            vibratingStringsRef.current.delete(idx);
          }
        }

        const isVibrating = amplitude !== 0;
        const stringColor = isStandard
          ? holo.stringBase
          : (palette.stringColors[idx] || holo.stringBase);

        const strChordState = chord?.strings?.[idx];
        const isMuted = strChordState?.fret === -1;
        if (palette.useShapeCues && isMuted) {
          ctx.setLineDash([4, 4]);
        } else if (palette.useShapeCues && idx % 2 === 1) {
          ctx.setLineDash([14, 3]);
        } else {
          ctx.setLineDash([]);
        }

        const gauge = isVibrating ? 2.4 : 0.85 + (stringCount - 1 - idx) * 0.22;

        ctx.shadowBlur = isVibrating ? 14 : 4;
        ctx.shadowColor = isVibrating ? '#FFFFFF' : holo.glow;
        ctx.strokeStyle = isVibrating ? '#FFFFFF' : stringColor;
        ctx.globalAlpha = isVibrating ? 1 : 0.86;
        ctx.lineWidth = gauge;

        ctx.beginPath();
        if (amplitude === 0) {
          ctx.moveTo(startX, baseY);
          ctx.lineTo(endX, baseY);
        } else {
          ctx.moveTo(startX, baseY);
          const midX = (startX + endX) / 2;
          ctx.quadraticCurveTo(midX, baseY + amplitude, endX, baseY);
        }
        ctx.stroke();

        // String letter cues behind bridge when Color-Blind Shape Cues are active
        if (palette.useShapeCues) {
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
          ctx.shadowBlur = 0;
          ctx.font = 'bold 8px monospace';
          ctx.fillStyle = stringColor;
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(noteLabels[idx] || '', startX - 18, baseY);
        }
      }

      ctx.restore();
    }

    // 5. Concentric Glowing Cyan Holographic Soundhole & Rosette (matches reference image)
    function drawRealisticSoundhole(ctx, isHandInZone, palette) {
      ctx.save();
      const holo = getHoloAccent(palette);
      const radius = 44;

      // Subtle translucent dark soundhole interior
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      const interior = ctx.createRadialGradient(0, 0, 6, 0, 0, radius);
      interior.addColorStop(0, 'rgba(6, 14, 24, 0.55)');
      interior.addColorStop(1, 'rgba(2, 6, 12, 0.82)');
      ctx.fillStyle = interior;
      ctx.fill();

      // 3 crisp concentric glowing cyan holographic rings
      const activeGlow = isHandInZone ? (palette.id === 'standard' ? '#38E8FF' : palette.zoneActiveHex) : holo.glow;
      const rings = [
        { r: radius, w: isHandInZone ? 2.8 : 2.0, alpha: 0.95, blur: isHandInZone ? 18 : 10 },
        { r: radius + 7, w: isHandInZone ? 2.0 : 1.4, alpha: 0.72, blur: 8 },
        { r: radius + 14, w: 1.1, alpha: 0.42, blur: 5 },
      ];

      rings.forEach(({ r, w, alpha, blur }) => {
        ctx.save();
        ctx.strokeStyle = activeGlow;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = w;
        ctx.shadowBlur = blur;
        ctx.shadowColor = activeGlow;
        if (palette.useShapeCues && isHandInZone && r === radius) {
          ctx.setLineDash([8, 4]);
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      if (palette.useShapeCues && isHandInZone) {
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.fillStyle = palette.zoneActiveHex;
        ctx.textAlign = 'center';
        ctx.fillText('STRUM READY ✓', 0, radius + 28);
      }

      ctx.restore();
    }

    // 6. Minimal Holographic Bridge (LEFT of Soundhole at -118)
    function drawRealisticBridge(ctx, stringCount, palette) {
      ctx.save();
      const holo = getHoloAccent(palette);
      const bx = -118;

      ctx.fillStyle = holo.neckFill;
      ctx.strokeStyle = holo.glow;
      ctx.shadowBlur = 8;
      ctx.shadowColor = holo.glow;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx - 14, -26, 24, 52, 5);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Glowing saddle bar
      ctx.fillStyle = holo.core;
      ctx.fillRect(bx + 2, -19, 2.5, 38);

      // 6 glowing bridge pin dots
      for (let i = 0; i < stringCount; i++) {
        const py = -16 + (i / (stringCount - 1 || 1)) * 32;
        ctx.fillStyle = holo.core;
        ctx.beginPath();
        ctx.arc(bx - 6, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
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

    // 8. LEFT FRETTING HAND (Compact fingertip cues over the real wrapped fingers; full skeleton in debug/CB mode)
    function drawFrettingHand(ctx, w, h, hand, now, palette, showFullSkeleton = false) {
      ctx.save();
      const lm = getRawLandmarks(hand);
      if (!lm || lm.length < 21) {
        ctx.restore();
        return;
      }

      if (showFullSkeleton) {
        ctx.strokeStyle = palette.secondaryHex;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = palette.useShapeCues ? 2.2 : 1.8;
        ctx.lineCap = 'round';
        if (palette.useShapeCues) ctx.setLineDash([6, 3]);

        // Only draw front distal finger segments here (palm behind neck is drawn in Layer 1)
        const frontEdges = [
          [6, 7], [7, 8], [10, 11], [11, 12], [14, 15], [15, 16], [18, 19], [19, 20], [3, 4],
        ];
        frontEdges.forEach(([start, end]) => {
          const p1 = lm[start];
          const p2 = lm[end];
          ctx.beginPath();
          ctx.moveTo(p1.x * w, p1.y * h);
          ctx.lineTo(p2.x * w, p2.y * h);
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      const fingerConfig = [
        { idx: 8, label: '1', color: palette.fingerColors.index, shape: 'square' },
        { idx: 12, label: '2', color: palette.fingerColors.middle, shape: 'circle' },
        { idx: 16, label: '3', color: palette.fingerColors.ring, shape: 'diamond' },
        { idx: 20, label: '4', color: palette.fingerColors.pinky, shape: 'triangle' },
      ];

      fingerConfig.forEach(({ idx, label, color, shape }) => {
        const pt = lm[idx];
        const px = pt.x * w;
        const py = pt.y * h;
        const r = showFullSkeleton ? 8 : 6.5;

        ctx.globalAlpha = showFullSkeleton ? 0.95 : 0.72;
        ctx.fillStyle = color;
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = palette.id === 'high-contrast' ? '#000000' : '#FFFFFF';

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
        ctx.font = 'bold 9px Inter, sans-serif';
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        fillTextUnmirrored(ctx, label, px, py);
      });

      ctx.restore();
    }

    // 9. RIGHT STRUMMING HAND (Subtle Pick & Motion Trail over real occluded hand; full skeleton in debug/CB mode)
    function drawStrummingHand(ctx, w, h, hand, now, palette, showFullSkeleton = false) {
      ctx.save();
      const lm = getRawLandmarks(hand);
      if (!lm || lm.length < 21) {
        ctx.restore();
        return;
      }

      const isZ = hand.isInZone;

      if (showFullSkeleton) {
        ctx.strokeStyle = isZ ? palette.primaryHex : 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = isZ ? 2.2 : 1.6;
        ctx.lineCap = 'round';

        HAND_CONNECTIONS.forEach(([start, end]) => {
          const p1 = lm[start];
          const p2 = lm[end];
          ctx.beginPath();
          ctx.moveTo(p1.x * w, p1.y * h);
          ctx.lineTo(p2.x * w, p2.y * h);
          ctx.stroke();
        });
      }

      const ix = lm[8].x * w;
      const iy = lm[8].y * h;
      const tx = lm[4].x * w;
      const ty = lm[4].y * h;
      const pickX = (ix + tx) / 2;
      const pickY = (iy + ty) / 2;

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

      // Compact realistic guitar pick held between thumb & index
      ctx.save();
      ctx.translate(pickX, pickY);
      ctx.globalAlpha = isZ ? 0.92 : 0.6;
      ctx.fillStyle = isZ ? palette.primaryHex : '#E5E7EB';
      ctx.beginPath();
      ctx.moveTo(0, 10);
      ctx.lineTo(7, -7);
      ctx.quadraticCurveTo(0, -10, -7, -7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = palette.id === 'high-contrast' && isZ ? '#000000' : '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    // 10. Dual Hands HUD Status Indicator
    function drawHandsHUD(ctx, w, h, hand, mode, palette, isLightBackdrop = false) {
      ctx.save();
      const hasLeft = !!hand?.frettingHand;
      const hasRight = !!hand?.strummingHand;

      const padX = 96;
      const padY = Math.max(92, h * 0.20);

      ctx.font = 'bold 11px Inter, sans-serif';
      const activePillFill = isLightBackdrop ? 'rgba(15, 23, 42, 0.88)' : 'rgba(0, 0, 0, 0.75)';
      const idlePillFill = isLightBackdrop ? 'rgba(255, 255, 255, 0.86)' : 'rgba(255, 255, 255, 0.05)';
      const idlePillStroke = isLightBackdrop ? 'rgba(15, 23, 42, 0.22)' : 'rgba(255, 255, 255, 0.25)';
      const idlePillText = isLightBackdrop ? 'rgba(30, 41, 59, 0.85)' : 'rgba(255, 255, 255, 0.5)';
      const activeRightStroke = palette.primaryHex === '#09090B' ? '#FFFFFF' : palette.primaryHex;

      // Left Pill: Strumming Zone (over guitar soundhole on LEFT side of selfie view)
      ctx.fillStyle = hasRight ? activePillFill : idlePillFill;
      ctx.strokeStyle = hasRight ? activeRightStroke : idlePillStroke;
      ctx.lineWidth = hasRight ? 1.8 : 1;
      ctx.beginPath();
      ctx.roundRect(padX, padY, 190, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hasRight ? activeRightStroke : idlePillText;
      ctx.textAlign = 'left';
      ctx.fillText(
        hasRight
          ? (hand.strummingHand.isInZone ? '■ STRUM READY' : '✓ STRUM HAND')
          : '○ STRUM HERE',
        padX + 8,
        padY + 16
      );

      // Right Pill: Fretting Neck (on RIGHT side of selfie view)
      const rightX = w - 205;
      ctx.fillStyle = hasLeft ? activePillFill : idlePillFill;
      ctx.strokeStyle = hasLeft ? palette.secondaryHex : idlePillStroke;
      ctx.lineWidth = hasLeft ? 1.5 : 1;
      if (palette.useShapeCues) ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.roundRect(rightX, padY, 185, 26, 6);
      ctx.fill();
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.fillStyle = hasLeft ? palette.secondaryHex : idlePillText;
      ctx.textAlign = 'left';
      ctx.fillText(
        hasLeft
          ? `✓ FRET ${hand.frettingHand.hoveredFret || 1} LOCKED`
          : '○ HOLD NECK HERE',
        rightX + 8,
        padY + 16
      );

      ctx.restore();
    }

    // 11. Idle Stance Guide (When no hands are in view)
    function drawIdleGuide(ctx, cx, cy, now, isLightBackdrop = false) {
      ctx.save();
      const hintOffset = Math.sin(now / 300) * 6;
      ctx.fillStyle = isLightBackdrop ? 'rgba(15, 23, 42, 0.78)' : 'rgba(200, 248, 255, 0.82)';
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Strum over Soundhole (Left) • Fret on Neck (Right)', cx + 115, cy - 140 + hintOffset);
      ctx.fillText('⌄', cx, cy + 72 + hintOffset);
      ctx.restore();
    }

    // 12. Debug Diagnostics
    function drawDebugOverlay(ctx, w, h, hand, pose, mpDelegate, palette) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
      ctx.strokeStyle = palette.primaryHex;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(14, 14, 256, 162, 8);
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

      ctx.restore();
    }

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [videoRef, canvasRef]);

  // Pointer drag to strum
  const handlePointerDown = (e) => {
    pointerDragRef.current = {
      isDown: true,
      lastY: e.clientY,
      startY: e.clientY,
    };
  };

  const handlePointerMove = (e) => {
    if (!pointerDragRef.current.isDown) return;
    const dy = e.clientY - pointerDragRef.current.lastY;

    if (Math.abs(dy) > 18) {
      const direction = dy > 0 ? 'down' : 'up';
      if (onDirectStrum) onDirectStrum(direction, 0.9);
      pointerDragRef.current.lastY = e.clientY;
    }
  };

  const handlePointerUp = (e) => {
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
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`relative w-full h-full overflow-hidden select-none cursor-pointer transition-colors duration-300 ${
        theme === 'light' ? 'bg-slate-100' : 'bg-black'
      }`}
      title="Hold both hands up like a real guitar! Left hand frets chords, Right hand strums soundhole."
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="ar-mirror absolute inset-0 w-full h-full object-cover pointer-events-none"
      />
      <canvas
        ref={canvasRef}
        className="ar-mirror absolute inset-0 w-full h-full object-cover pointer-events-none"
      />

      {/* Google MediaPipe Engine Status Pill (Top Left, hidden when full debug overlay is open) */}
      {!debugMode && isCameraOn && stream && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute top-3 left-4 z-20 flex items-center gap-2 px-3 py-1.5 rounded-xl border backdrop-blur-md text-[11px] font-mono shadow-lg transition-colors ${
            theme === 'light'
              ? 'bg-white/85 border-slate-900/15 text-slate-800'
              : 'bg-black/65 border-white/10 text-zinc-300'
          }`}
        >
          {trackingStatus === 'loading' && (
            <>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              <span>Loading Google MediaPipe Hands...</span>
            </>
          )}
          {trackingStatus === 'active' && (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#00FF7F]" />
              <span>
                MediaPipe {trackingDelegate || 'GPU'} •{' '}
                {handData?.handsCount > 0 ? `${handData.handsCount} Hand${handData.handsCount > 1 ? 's' : ''}` : 'Ready'}
              </span>
            </>
          )}
          {trackingStatus === 'error' && (
            <>
              <span className="w-2 h-2 rounded-full bg-crimson" />
              <span className={theme === 'light' ? 'text-rose-700 font-semibold' : 'text-rose-300'}>
                MediaPipe Error
              </span>
              {onRetryTracking && (
                <button
                  onClick={onRetryTracking}
                  className="ml-1 px-2 py-0.5 rounded bg-crimson text-on-accent font-bold hover:opacity-90 transition-opacity"
                >
                  Retry
                </button>
              )}
            </>
          )}
        </div>
      )}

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
