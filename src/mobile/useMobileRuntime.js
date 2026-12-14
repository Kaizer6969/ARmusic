import { useState, useEffect, useCallback, useRef } from 'react';
import * as Tone from 'tone';

export function detectMobileEnvironment() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isIOS: false,
      isIOSSafari: false,
      isAndroid: false,
      isMobile: false,
      isStandalone: false,
    };
  }

  const ua = navigator.userAgent || '';
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const isIOS = (/iPad|iPhone|iPod/.test(ua) && !window.MSStream) || isIPadOS;
  const isIOSSafari = isIOS && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const isCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const isMobile = isIOS || isAndroid || isCoarsePointer;
  const isStandalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
      window.navigator.standalone === true
  );

  return {
    isIOS,
    isIOSSafari,
    isAndroid,
    isMobile,
    isStandalone,
  };
}

/**
 * Coordinates mobile browser runtime behavior for the AR Simulator:
 * - Marks `data-mobile-simulator="true"` on <html> for touch/overscroll CSS
 * - Tracks orientation, fullscreen state, and network online/offline status
 * - Provides 1-tap Fullscreen + Landscape orientation lock on supported mobile browsers
 * - Automatically resumes an interrupted/suspended Tone.js AudioContext when returning to the app
 */
export function useMobileRuntime(inSimulator = false) {
  const [env, setEnv] = useState(detectMobileEnvironment);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );
  const [isNarrowViewport, setIsNarrowViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const audioWasRunningRef = useRef(false);

  // Sync simulator attribute for scoped mobile CSS protections
  useEffect(() => {
    const root = document.documentElement;
    if (inSimulator) {
      root.dataset.mobileSimulator = 'true';
    } else {
      delete root.dataset.mobileSimulator;
    }
    return () => {
      delete root.dataset.mobileSimulator;
    };
  }, [inSimulator]);

  // Track standalone display-mode, orientation, fullscreen, and connectivity
  useEffect(() => {
    const syncViewport = () => {
      setEnv(detectMobileEnvironment());
      setIsPortrait(window.innerHeight > window.innerWidth);
      setIsNarrowViewport(window.innerWidth < 768);
      setIsFullscreen(Boolean(document.fullscreenElement || document.webkitFullscreenElement));
    };

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    syncViewport();

    const standaloneMq = window.matchMedia?.('(display-mode: standalone)');
    const fullscreenMq = window.matchMedia?.('(display-mode: fullscreen)');

    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('fullscreenchange', syncViewport);
    document.addEventListener('webkitfullscreenchange', syncViewport);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    standaloneMq?.addEventListener?.('change', syncViewport);
    fullscreenMq?.addEventListener?.('change', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('fullscreenchange', syncViewport);
      document.removeEventListener('webkitfullscreenchange', syncViewport);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      standaloneMq?.removeEventListener?.('change', syncViewport);
      fullscreenMq?.removeEventListener?.('change', syncViewport);
    };
  }, []);

  // Apply default Purple & Black accent when using standard palette (never override WCAG AAA Low Vision)
  useEffect(() => {
    const applyDefaultPurple = () => {
      const root = document.documentElement;
      const mode = root.dataset.cbMode || 'standard';
      if (mode === 'standard' && root.dataset.lowVision !== 'true') {
        root.style.setProperty('--color-accent-rgb', '139 92 246');
        root.style.setProperty('--color-accent-dark-rgb', '91 33 182');
        root.style.setProperty('--color-on-accent', '#ffffff');
      }
    };

    applyDefaultPurple();
    const observer = new MutationObserver(applyDefaultPurple);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-cb-mode', 'data-theme', 'data-low-vision'],
    });
    return () => observer.disconnect();
  }, []);

  // Prevent Spacebar from triggering App.jsx's global window strum shortcut ONLY when outside the AR Simulator
  // (ensures typing spaces in Mobile Dashboard inputs works normally without breaking Desktop Spacebar strum).
  useEffect(() => {
    if (inSimulator) return undefined;
    const preventSpaceStrum = (e) => {
      if (e.code === 'Space' || e.key === ' ') {
        e.stopPropagation();
      }
    };
    document.addEventListener('keydown', preventSpaceStrum);
    return () => document.removeEventListener('keydown', preventSpaceStrum);
  }, [inSimulator]);

  // Recover Tone.js AudioContext if mobile OS interrupts/suspends audio on backgrounding
  useEffect(() => {
    const checkRunning = () => {
      try {
        const ctx = Tone.getContext();
        if (ctx?.state === 'running') {
          audioWasRunningRef.current = true;
        }
      } catch {
        /* ignore before audio init */
      }
    };

    const tryResumeAudio = async () => {
      try {
        const ctx = Tone.getContext();
        if (!ctx) return;
        if (ctx.state === 'running') {
          audioWasRunningRef.current = true;
          return;
        }
        if (audioWasRunningRef.current || ctx.state === 'interrupted') {
          await Tone.start();
          if (ctx.state !== 'running') {
            await ctx.resume();
          }
        }
      } catch {
        /* ignore; browser will allow resume on next user tap */
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        checkRunning();
      } else if (document.visibilityState === 'visible') {
        tryResumeAudio();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('touchend', tryResumeAudio, { passive: true });
    window.addEventListener('pointerdown', tryResumeAudio, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('touchend', tryResumeAudio);
      window.removeEventListener('pointerdown', tryResumeAudio);
    };
  }, []);

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(
      document.documentElement?.requestFullscreen ||
        document.documentElement?.webkitRequestFullscreen
    );

  const toggleFullscreenLandscape = useCallback(async () => {
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        }
        if (window.screen?.orientation?.unlock) {
          try {
            window.screen.orientation.unlock();
          } catch {
            /* ignore unsupported unlock */
          }
        }
        return false;
      }

      const target = document.documentElement;
      if (target.requestFullscreen) {
        await target.requestFullscreen({ navigationUI: 'hide' });
      } else if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
      }

      if (window.screen?.orientation?.lock) {
        try {
          await window.screen.orientation.lock('landscape');
        } catch {
          /* iOS / desktop browsers ignore orientation lock */
        }
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    ...env,
    isPortrait,
    isNarrowViewport,
    isFullscreen,
    isOnline,
    canFullscreen,
    toggleFullscreenLandscape,
  };
}

export default useMobileRuntime;
