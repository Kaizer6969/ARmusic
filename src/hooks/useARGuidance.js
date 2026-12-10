import { useState, useEffect, useRef } from 'react';
import ARGuidanceService from '../services/arGuidance';

const INITIAL_GUIDANCE = {
  lightingStatus: 'good', // 'good' | 'low_light' | 'too_dark'
  brightness: 128,
  distanceStatus: 'unknown', // 'unknown' | 'too_close' | 'too_far' | 'aligned'
  fitRatio: null,
  source: 'none', // 'none' | 'pose' | 'hands'
  horizontalOffset: 0,
  justAligned: false,
};

export function useARGuidance(videoRef, handDataRef, enabled = false) {
  const [guidance, setGuidance] = useState(INITIAL_GUIDANCE);
  const guidanceRef = useRef(INITIAL_GUIDANCE);
  const serviceRef = useRef(null);
  const prevDistanceStatusRef = useRef('unknown');
  const alignedTimerRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      if (alignedTimerRef.current) {
        clearTimeout(alignedTimerRef.current);
        alignedTimerRef.current = null;
      }
      prevDistanceStatusRef.current = 'unknown';
      guidanceRef.current = INITIAL_GUIDANCE;
      setGuidance(INITIAL_GUIDANCE);
      return;
    }

    let isMounted = true;
    const service = new ARGuidanceService();
    service.resetSession();
    serviceRef.current = service;

    // Kick off optional PoseLandmarker initialization in the background (non-blocking)
    service.initPoseOptional();

    let lastLightCheckAt = 0;
    let lastLightingResult = { brightness: 128, darkRatio: 0, lightingStatus: 'good' };

    const tick = () => {
      if (!isMounted) return;
      if (typeof document !== 'undefined' && document.hidden) return;

      const video = videoRef?.current;
      if (!video || video.readyState < 2 || !video.videoWidth || video.paused || video.ended) {
        return;
      }

      const now = performance.now();

      // Lighting check every ~380ms
      if (now - lastLightCheckAt >= 380) {
        lastLightCheckAt = now;
        lastLightingResult = service.analyzeLighting(video, now);
      }

      // Distance check every ~250ms
      const distResult = service.analyzeDistance(video, handDataRef?.current, now);

      // Detect transition from too_close/too_far -> aligned to briefly celebrate alignment
      let justAligned = guidanceRef.current.justAligned;
      const prevDist = prevDistanceStatusRef.current;
      if (
        distResult.distanceStatus === 'aligned' &&
        (prevDist === 'too_close' || prevDist === 'too_far')
      ) {
        justAligned = true;
        if (alignedTimerRef.current) clearTimeout(alignedTimerRef.current);
        alignedTimerRef.current = setTimeout(() => {
          if (!isMounted) return;
          guidanceRef.current = { ...guidanceRef.current, justAligned: false };
          setGuidance((prev) => (prev.justAligned ? { ...prev, justAligned: false } : prev));
        }, 2600);
      } else if (distResult.distanceStatus !== 'aligned' && justAligned) {
        justAligned = false;
        if (alignedTimerRef.current) {
          clearTimeout(alignedTimerRef.current);
          alignedTimerRef.current = null;
        }
      }
      prevDistanceStatusRef.current = distResult.distanceStatus;

      const nextState = {
        lightingStatus: lastLightingResult.lightingStatus,
        brightness: lastLightingResult.brightness,
        distanceStatus: distResult.distanceStatus,
        fitRatio: distResult.fitRatio,
        source: distResult.source,
        horizontalOffset: distResult.horizontalOffset,
        justAligned,
      };

      const prev = guidanceRef.current;
      guidanceRef.current = nextState;

      // Only re-render React when visible HUD state or meter value changes meaningfully
      const statusChanged =
        prev.lightingStatus !== nextState.lightingStatus ||
        prev.distanceStatus !== nextState.distanceStatus ||
        prev.justAligned !== nextState.justAligned ||
        prev.source !== nextState.source;

      const meterChanged =
        (nextState.distanceStatus === 'too_close' || nextState.distanceStatus === 'too_far') &&
        Math.abs((prev.fitRatio ?? 0) - (nextState.fitRatio ?? 0)) >= 0.04;

      const lightMeterChanged =
        nextState.lightingStatus !== 'good' &&
        Math.abs(prev.brightness - nextState.brightness) >= 4;

      const horizontalChanged =
        nextState.distanceStatus === 'aligned' &&
        Math.abs((prev.horizontalOffset ?? 0) - (nextState.horizontalOffset ?? 0)) >= 0.14;

      if (statusChanged || meterChanged || lightMeterChanged || horizontalChanged) {
        setGuidance(nextState);
      }
    };

    const intervalId = setInterval(tick, 250);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      if (alignedTimerRef.current) {
        clearTimeout(alignedTimerRef.current);
        alignedTimerRef.current = null;
      }
      service.destroy();
      serviceRef.current = null;
    };
  }, [enabled, videoRef, handDataRef]);

  return { guidance, guidanceRef };
}

export default useARGuidance;
