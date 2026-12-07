import { useState, useEffect, useRef, useCallback } from 'react';
import HandTrackingService, {
  DEFAULT_STRUM_ZONE,
  MIN_VELOCITY_THRESHOLD,
  MUTED_CHORD_SIGN,
} from '../services/handTracking';

export function useHandTracking(videoRef, options = {}) {
  const {
    enabled = true,
    onStrum,
    stringPositions = [],
    strumZone = DEFAULT_STRUM_ZONE,
    handedness = 'right',
    sensitivity = 1.0,
    debugMode = false,
  } = options;

  const [isTracking, setIsTracking] = useState(false);
  const [trackingStatus, setTrackingStatus] = useState('idle'); // 'idle' | 'loading' | 'active' | 'error'
  const [trackingError, setTrackingError] = useState(null);
  const [delegate, setDelegate] = useState(null);
  const [modelSource, setModelSource] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const initialHandState = {
    frettingHand: null,
    strummingHand: null,
    detectedChord: MUTED_CHORD_SIGN,
    handsCount: 0,
    isInZone: false,
    strumming: false,
  };

  const [handData, setHandData] = useState(initialHandState);
  const handDataRef = useRef(initialHandState);
  const [debugInfo, setDebugInfo] = useState(null);

  const serviceRef = useRef(null);
  const rafIdRef = useRef(null);
  const onStrumRef = useRef(onStrum);
  const debugModeRef = useRef(debugMode);
  const sensitivityRef = useRef(sensitivity);

  onStrumRef.current = onStrum;
  debugModeRef.current = debugMode;
  sensitivityRef.current = sensitivity;

  // Sensitivity maps to min velocity threshold: higher sensitivity = lower threshold
  const setSensitivity = useCallback((value) => {
    sensitivityRef.current = value || 1.0;
    if (serviceRef.current) {
      const threshold = Math.max(0.06, MIN_VELOCITY_THRESHOLD / (value || 1));
      serviceRef.current._minVelocityThreshold = threshold;
    }
  }, []);

  useEffect(() => {
    setSensitivity(sensitivity);
  }, [sensitivity, setSensitivity]);

  const setStrumZone = useCallback((zone) => {
    if (serviceRef.current) {
      serviceRef.current.setStrumZone(zone);
    }
  }, []);

  const calibrate = useCallback(() => {
    if (serviceRef.current) {
      serviceRef.current.setStrumZone(DEFAULT_STRUM_ZONE);
    }
  }, []);

  const retryTracking = useCallback(() => {
    setRetryToken((t) => t + 1);
  }, []);

  // Update string positions in service
  useEffect(() => {
    if (serviceRef.current && stringPositions.length > 0) {
      serviceRef.current.updateStringPositions(stringPositions);
    }
  }, [stringPositions]);

  // Update strum zone & handedness in service
  useEffect(() => {
    if (serviceRef.current && strumZone) {
      serviceRef.current.setStrumZone(strumZone);
    }
  }, [strumZone]);

  useEffect(() => {
    if (serviceRef.current) {
      serviceRef.current.setHandedness(handedness);
    }
  }, [handedness]);

  // Init Google MediaPipe HandLandmarker and VIDEO tracking loop
  useEffect(() => {
    if (!enabled) {
      setIsTracking(false);
      setTrackingStatus('idle');
      setTrackingError(null);
      const empty = {
        frettingHand: null,
        strummingHand: null,
        detectedChord: MUTED_CHORD_SIGN,
        handsCount: 0,
        isInZone: false,
        strumming: false,
      };
      handDataRef.current = empty;
      setHandData(empty);
      return;
    }

    let isMounted = true;
    let service = null;
    let lastReactSyncTime = 0;
    let lastReactSig = '';

    async function initService() {
      try {
        setTrackingStatus('loading');
        setTrackingError(null);

        service = new HandTrackingService({
          onStrum: (event) => {
            if (onStrumRef.current) {
              onStrumRef.current(event);
            }
          },
          onHandUpdate: (data) => {
            if (!isMounted) return;
            // Always update the mutable ref at full framerate for 60fps canvas rendering
            handDataRef.current = data;

            // Only trigger React re-renders when UI-facing state changes or at ~6Hz,
            // cutting React main-thread overhead by ~85% on mobile and low-end devices.
            const now = performance.now();
            const sig = `${data.handsCount}|${data.detectedChord?.id || ''}|${data.isInZone ? 1 : 0}`;
            if (sig !== lastReactSig || now - lastReactSyncTime >= 160) {
              lastReactSig = sig;
              lastReactSyncTime = now;
              setHandData(data);
              if (debugModeRef.current && service) {
                setDebugInfo(service.getDebugInfo());
              }
            }
          },
          strumZone,
          handedness,
          debugMode: debugModeRef.current,
        });

        // Apply initial sensitivity & string positions
        const initThreshold = Math.max(0.06, MIN_VELOCITY_THRESHOLD / (sensitivityRef.current || 1));
        service._minVelocityThreshold = initThreshold;
        if (stringPositions.length > 0) {
          service.updateStringPositions(stringPositions);
        }

        await service.init();

        if (!isMounted) {
          service.destroy();
          return;
        }

        const engine = service.getEngineInfo();
        serviceRef.current = service;
        setDelegate(engine.delegate);
        setModelSource(engine.modelSource);
        setIsTracking(true);
        setTrackingStatus('active');

        // Adaptive cross-device inference loop:
        // - Pauses automatically when tab is hidden (saves battery & prevents throttling)
        // - Uses requestVideoFrameCallback when available (reliable on iOS Safari & Android Chrome)
        // - Dynamically paces inference interval based on measured per-frame inference time so
        //   low-end phones/laptops stay responsive without dropping audio or UI responsiveness.
        let vfcHandle = null;
        let vfcVideo = null;
        let lastRunTime = 0;
        let avgInferMs = 12;

        const getMinFrameInterval = () => {
          if (avgInferMs > 38) return 58; // ~17fps on low-end CPU devices (keeps UI smooth)
          if (avgInferMs > 22) return 42; // ~24fps on mid-tier mobile
          return 32;                      // ~30fps on fast desktop/mobile GPU
        };

        const runInference = (nowMs, force = false) => {
          if (typeof document !== 'undefined' && document.hidden) return;
          if (nowMs - lastRunTime < getMinFrameInterval()) return;

          const video = videoRef?.current;
          if (
            video &&
            video.readyState >= 2 &&
            video.videoWidth > 0 &&
            !video.paused &&
            !video.ended &&
            service
          ) {
            lastRunTime = nowMs;
            const t0 = performance.now();
            try {
              service.processFrame(video, nowMs, force);
              const inferMs = performance.now() - t0;
              avgInferMs = avgInferMs * 0.8 + inferMs * 0.2;
              const currentEngine = service.getEngineInfo();
              setDelegate((prev) => (prev !== currentEngine.delegate ? currentEngine.delegate : prev));
            } catch (e) {
              console.warn('MediaPipe frame processing error:', e);
            }
          }
        };

        const loop = (nowMs) => {
          if (!isMounted) return;
          const video = videoRef?.current;

          if (video && typeof video.requestVideoFrameCallback === 'function') {
            vfcVideo = video;
            vfcHandle = video.requestVideoFrameCallback((frameTime) => {
              if (!isMounted) return;
              runInference(frameTime || performance.now(), true);
              loop(performance.now());
            });
            return;
          }

          runInference(nowMs, true);
          rafIdRef.current = requestAnimationFrame(loop);
        };

        rafIdRef.current = requestAnimationFrame(loop);

        const prevDestroy = service.destroy.bind(service);
        service.destroy = () => {
          if (vfcHandle !== null && vfcVideo && typeof vfcVideo.cancelVideoFrameCallback === 'function') {
            try {
              vfcVideo.cancelVideoFrameCallback(vfcHandle);
            } catch {
              /* ignore */
            }
          }
          prevDestroy();
        };
      } catch (err) {
        console.error('Failed to initialize Google MediaPipe HandLandmarker:', err);
        if (isMounted) {
          setIsTracking(false);
          setTrackingStatus('error');
          setTrackingError(err?.message || 'Google MediaPipe initialization failed');
        }
      }
    }

    initService();

    return () => {
      isMounted = false;
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
      if (serviceRef.current) {
        serviceRef.current.destroy();
        serviceRef.current = null;
      }
      setIsTracking(false);
    };
  }, [enabled, videoRef, retryToken]);

  return {
    isTracking,
    trackingStatus,
    trackingError,
    delegate,
    modelSource,
    handData,
    handDataRef,
    debugInfo,
    calibrate,
    setStrumZone,
    setSensitivity,
    retryTracking,
  };
}

export default useHandTracking;
