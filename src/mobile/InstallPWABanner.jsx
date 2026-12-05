import React from 'react';
import { Download, Smartphone, X, Share } from 'lucide-react';

/**
 * Floating mobile PWA install prompt (Android/Desktop one-tap install or iOS
 * Safari "Add to Home Screen" guide) + subtle rotate-to-landscape hint when
 * using the AR Camera Simulator on a vertical phone screen.
 */
export function InstallPWABanner({
  showInstallBanner = false,
  canInstallNatively = false,
  isIOS = false,
  onInstall,
  onDismiss,
  inSimulator = false,
}) {
  return (
    <>
      {/* Rotate-to-landscape hint on mobile portrait inside AR Simulator */}
      {inSimulator && (
        <div className="fixed inset-x-4 top-20 z-50 md:hidden portrait:flex hidden items-center justify-center pointer-events-none">
          <div className="glass-panel px-4 py-2 border border-amber-400/40 bg-black/80 text-amber-200 text-xs font-semibold flex items-center gap-2 shadow-xl">
            <Smartphone className="w-4 h-4 rotate-90 text-amber-400 shrink-0" />
            <span>Rotate phone to Landscape for full guitar neck view</span>
          </div>
        </div>
      )}

      {/* Install App Banner */}
      {showInstallBanner && (
        <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-96 z-50 animate-fade-in">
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
                    Add to Home Screen for fullscreen AR guitar & offline use.
                  </p>
                ) : isIOS ? (
                  <p className="text-[11px] text-zinc-400 leading-tight mt-0.5 flex items-center gap-1 flex-wrap">
                    <span>Tap</span>
                    <Share className="w-3 h-3 text-crimson inline" aria-hidden="true" />
                    <span>then &ldquo;Add to Home Screen&rdquo;.</span>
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
