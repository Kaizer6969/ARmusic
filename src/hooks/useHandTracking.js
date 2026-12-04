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

  const [handData, setHandData] = useState({
    frettingHand: null,
    strummingHand: null,
    detectedChord: MUTED_CHORD_SIGN,
    handsCount: 0,
    isInZone: false,
    strumming: false,
  });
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
      setHandData({
        frettingHand: null,
        strummingHand: null,
        detectedChord: MUTED_CHORD_SIGN,
        handsCount: 0,
        isInZone: false,
        strumming: false,
      });
      return;
    }

    let isMounted = true;
    let service = null;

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
            if (isMounted) {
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

        // MediaPipe inference loop: run once per *new* decoded camera frame (no fixed 30fps
        // throttle that could skip frames and drop fast strum crossings; no duplicate
        // processing of the same frame that would corrupt frame-to-frame finger deltas).
        let lastVideoTime = -1;

        const loop = () => {
          if (!isMounted) return;

          const video = videoRef?.current;
          if (
            video &&
            video.readyState >= 2 &&
            video.videoWidth > 0 &&
            !video.paused &&
            !video.ended &&
            service &&
            video.currentTime !== lastVideoTime
          ) {
            lastVideoTime = video.currentTime;
            try {
              service.processFrame(video, performance.now());
            } catch (e) {
              console.warn('MediaPipe frame processing error:', e);
            }
          }

          rafIdRef.current = requestAnimationFrame(loop);
        };

        rafIdRef.current = requestAnimationFrame(loop);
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
    debugInfo,
    calibrate,
    setStrumZone,
    setSensitivity,
    retryTracking,
  };
}

export default useHandTracking;
