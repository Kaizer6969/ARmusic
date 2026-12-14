import { useEffect, useRef, useState } from 'react';

/**
 * Keeps the mobile screen awake during hands-free AR guitar practice using the
 * Screen Wake Lock API, and automatically re-acquires the lock when returning
 * to the app tab/PWA.
 */
export function useWakeLock(active = false) {
  const sentinelRef = useRef(null);
  const [isWakeLocked, setIsWakeLocked] = useState(false);
  const isSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  useEffect(() => {
    if (!active || !isSupported) {
      if (sentinelRef.current) {
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
      setIsWakeLocked(false);
      return undefined;
    }

    let cancelled = false;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (sentinelRef.current && !sentinelRef.current.released) return;

      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        sentinelRef.current = sentinel;
        setIsWakeLocked(true);

        sentinel.addEventListener('release', () => {
          if (sentinelRef.current === sentinel) {
            sentinelRef.current = null;
            setIsWakeLocked(false);
          }
        });
      } catch {
        setIsWakeLocked(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        acquire();
      }
    };

    acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinelRef.current) {
        sentinelRef.current.release().catch(() => {});
        sentinelRef.current = null;
      }
      setIsWakeLocked(false);
    };
  }, [active, isSupported]);

  return { isSupported, isWakeLocked };
}

export default useWakeLock;
