import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  X,
  Share,
  MoreVertical,
  Maximize2,
  Minimize2,
  WifiOff,
} from 'lucide-react';
import './mobile.css';
import { useWakeLock } from './useWakeLock';
import { useMobileRuntime } from './useMobileRuntime';
import { MobileDashboard } from './MobileDashboard';
import { ARAssessmentHUD } from './ARAssessmentHUD';

const MOBILE_DASHBOARD_OPEN_KEY = 'armonize_mobile_dashboard_open';

function readMobileDashboardOpen() {
  try {
    return sessionStorage.getItem(MOBILE_DASHBOARD_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Mobile PWA, Dashboard & Simulator runtime layer:
 * - Landing (Mobile / < 768px): Renders the Web-aligned Mobile Studio Dashboard
 * - Landing (Desktop): Keeps the Web Landing Page intact + "Open Mobile App" button + PWA install banner
 * - Simulator: Keeps screen awake (Wake Lock), locks touch/overscroll on the
 *   AR canvas, offers 1-tap Fullscreen + Landscape lock on supported mobile
 *   browsers, and displays a non-overlapping, dismissible rotate hint in portrait.
 */
export function InstallPWABanner({
  showInstallBanner = false,
  canInstallNatively = false,
  isIOS = false,
  onInstall,
  onDismiss,
  onLaunchSimulator,
  onThemeToggle,
  onColorBlindCycle,
  inSimulator = false,
}) {
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false);
  const [desktopPreviewOpen, setDesktopPreviewOpen] = useState(readMobileDashboardOpen);

  const setMobileDashboardOpen = (open) => {
    setDesktopPreviewOpen(open);
    try {
      sessionStorage.setItem(MOBILE_DASHBOARD_OPEN_KEY, open ? '1' : '0');
    } catch {
      /* ignore storage errors */
    }
  };

  // Keep phone screen awake during hands-free AR guitar practice
  useWakeLock(inSimulator);

  const {
    isIOS: detectedIOS,
    isIOSSafari,
    isAndroid,
    isMobile,
    isStandalone,
    isPortrait,
    isNarrowViewport,
    isFullscreen,
    isOnline,
    canFullscreen,
    toggleFullscreenLandscape,
  } = useMobileRuntime(inSimulator);

  const effectiveIOS = isIOS || detectedIOS;
  const isPhoneView = isMobile || isNarrowViewport;
  const showMobileDashboard = !inSimulator && (isPhoneView || desktopPreviewOpen);

  return (
    <>
      {/* ── Web-Aligned Mobile Studio Dashboard (Mobile & <768px, or Desktop Preview) ── */}
      {showMobileDashboard && (
        <MobileDashboard
          showInstallBanner={showInstallBanner}
          canInstallNatively={canInstallNatively}
          isIOS={effectiveIOS}
          isIOSSafari={isIOSSafari}
          isAndroid={isAndroid}
          onInstall={onInstall}
          onDismissInstall={onDismiss}
          onLaunchSimulator={onLaunchSimulator}
          onThemeToggle={onThemeToggle}
          onColorBlindCycle={onColorBlindCycle}
          onCloseDesktopPreview={!isPhoneView ? () => setMobileDashboardOpen(false) : null}
        />
      )}

      {/* Desktop shortcut button to open the Mobile Application */}
      {!inSimulator && !showMobileDashboard && (
        <button
          type="button"
          onClick={() => setMobileDashboardOpen(true)}
          className="fixed bottom-5 left-5 z-[60] flex items-center gap-2 px-4 py-2.5 rounded-full bg-crimson hover:opacity-90 text-white text-xs font-bold shadow-xl shadow-crimson/40 border border-white/20 transition-all active:scale-95"
        >
          <Smartphone className="w-4 h-4" aria-hidden="true" />
          <span>Open Mobile App</span>
        </button>
      )}

      {/* ── Simulator Mobile Ergonomics ── */}
      {inSimulator && (
        <>
          <ARAssessmentHUD />
          {/* Non-overlapping, dismissible rotate-to-landscape hint in portrait */}
          {isMobile && isPortrait && !rotateHintDismissed && (
            <div className="fixed bottom-28 inset-x-4 md:hidden portrait:flex hidden items-center justify-center z-40 pointer-events-none">
              <div className="glass-panel pointer-events-auto px-3 py-2 border border-amber-400/40 bg-black/85 text-amber-200 text-[11px] font-semibold flex items-center gap-2 shadow-2xl max-w-sm">
                <Smartphone className="w-4 h-4 rotate-90 text-amber-400 shrink-0" aria-hidden="true" />
                <span className="leading-tight">
                  Rotate to Landscape for full guitar neck view
                </span>
                {canFullscreen && !isFullscreen && (
                  <button
                    type="button"
                    onClick={toggleFullscreenLandscape}
                    className="px-2 py-1 rounded-md bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-bold text-[10px] shrink-0 transition-colors"
                  >
                    Landscape
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRotateHintDismissed(true)}
                  aria-label="Dismiss rotate hint"
                  className="p-1 rounded-md text-amber-200/70 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Compact Fullscreen + Landscape toggle for mobile browsers (hidden in standalone PWA) */}
          {isMobile && !isStandalone && canFullscreen && !isPortrait && (
            <button
              type="button"
              onClick={toggleFullscreenLandscape}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen AR Mode'}
              className="fixed left-2 top-[9.25rem] md:left-4 md:top-12 z-20 glass-panel flex items-center gap-1.5 px-2.5 py-1.5 border border-white/15 text-[10px] font-semibold text-zinc-200 hover:text-white hover:border-white/30 shadow-lg transition-colors"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-crimson" aria-hidden="true" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-crimson" aria-hidden="true" />
              )}
              <span>{isFullscreen ? 'Exit Full' : 'Fullscreen'}</span>
            </button>
          )}

          {/* Subtle Offline Mode indicator when playing without network */}
          {!isOnline && (
            <div
              role="status"
              className="fixed left-2 bottom-20 md:left-4 md:bottom-auto md:top-[5.25rem] z-20 glass-panel flex items-center gap-1.5 px-2.5 py-1 border border-amber-400/35 text-[10px] font-mono text-amber-300 shadow-lg pointer-events-none"
            >
              <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Offline Mode</span>
            </div>
          )}
        </>
      )}

      {/* ── Desktop Landing Page Install App Banner ── */}
      {!showMobileDashboard && showInstallBanner && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 left-4 sm:left-auto sm:w-96 z-50 animate-fade-in">
          <div className="glass-panel p-3.5 border border-crimson/40 shadow-2xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/icons/icon-192.png"
                alt="ARmonize App Icon"
                className="w-10 h-10 rounded-xl border border-white/15 shrink-0 bg-black object-cover"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  Install ARmonize App
                </div>
                {canInstallNatively ? (
                  <p className="text-[11px] text-zinc-400 leading-tight mt-0.5">
                    Add to Home Screen for fullscreen AR guitar &amp; offline use.
                  </p>
                ) : effectiveIOS ? (
                  <p className="text-[11px] text-zinc-400 leading-tight mt-0.5 flex items-center gap-1 flex-wrap">
                    {isIOSSafari ? (
                      <>
                        <span>Tap</span>
                        <Share className="w-3 h-3 text-crimson inline" aria-hidden="true" />
                        <span>then &ldquo;Add to Home Screen&rdquo;.</span>
                      </>
                    ) : (
                      <span>Open in Safari, tap Share &rarr; &ldquo;Add to Home Screen&rdquo;.</span>
                    )}
                  </p>
                ) : isAndroid ? (
                  <p className="text-[11px] text-zinc-400 leading-tight mt-0.5 flex items-center gap-1 flex-wrap">
                    <span>Tap menu</span>
                    <MoreVertical className="w-3 h-3 text-crimson inline" aria-hidden="true" />
                    <span>then &ldquo;Add to Home screen&rdquo;.</span>
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {canInstallNatively && (
                <button
                  type="button"
                  onClick={onInstall}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-crimson hover:opacity-90 text-white shadow-md shadow-crimson/30 transition-opacity"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Install</span>
                </button>
              )}
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss install prompt"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default InstallPWABanner;
