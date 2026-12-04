import { useState, useEffect, useCallback } from 'react';

/**
 * Captures the browser's `beforeinstallprompt` event for one-tap Android/Desktop
 * PWA installation, detects iOS Safari (manual "Add to Home Screen"), and tracks
 * whether the app is already running as an installed standalone mobile app.
 */
export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('armonize_pwa_dismissed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator.standalone === true;
    setIsInstalled(Boolean(standalone));

    const ua = window.navigator.userAgent || '';
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    setIsIOS(iosDevice);

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === 'accepted') {
      setIsInstalled(true);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const dismissPrompt = useCallback(() => {
    setDismissed(true);
    try {
      sessionStorage.setItem('armonize_pwa_dismissed', '1');
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const canInstallNatively = Boolean(deferredPrompt) && !isInstalled;
  const showInstallBanner = !isInstalled && !dismissed && (canInstallNatively || isIOS);

  return {
    isInstalled,
    isIOS,
    canInstallNatively,
    showInstallBanner,
    promptInstall,
    dismissPrompt,
  };
}

export default usePWAInstall;
