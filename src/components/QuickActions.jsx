import React from 'react';
import {
  Settings,
  Video,
  VideoOff,
  Crosshair,
  Bug,
  Activity,
  Hand,
  Sparkles,
  HelpCircle,
  Move,
  Lock,
  Home,
  Eye,
  Sun,
  Moon,
} from 'lucide-react';
import { getColorBlindPalette } from '../services/colorBlindConfig';

export function QuickActions({
  onSettingsClick,
  onCameraToggle,
  onCalibrate,
  isCameraOn = true,
  debugMode = false,
  onDebugToggle,
  telemetryVisible = false,
  onTelemetryToggle,
  autoChordEnabled = false,
  onAutoChordToggle,
  anchorMode = 'dynamic',
  onAnchorModeToggle,
  colorBlindMode = 'standard',
  onColorBlindCycle,
  theme = 'dark',
  onThemeToggle,
  onGuideClick,
  onHomeClick,
  className = '',
}) {
  const cbPalette = getColorBlindPalette(colorBlindMode, theme);
  const isCbActive = colorBlindMode !== 'standard';
  return (
    <div
      className={`glass-panel flex items-center gap-1.5 p-1.5 border border-white/10 shadow-xl z-30 ${className}`}
    >
      {/* Home / Webpage Button */}
      {onHomeClick && (
        <button
          onClick={onHomeClick}
          title="Back to ARmonize Webpage / Home"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-zinc-200 border border-white/10 transition-all"
        >
          <Home className="w-3.5 h-3.5 text-zinc-300" />
          <span className="hidden sm:inline font-bold">Home</span>
        </button>
      )}

      {/* Playing Stance Guide Button */}
      {onGuideClick && (
        <button
          onClick={onGuideClick}
          title="How to Play Guitar (Stance & Gesture Guide)"
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-crimson/20 border border-crimson/40 text-crimson hover:bg-crimson/30 transition-all shadow-md shadow-crimson/20"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span className="hidden sm:inline font-bold">Guitar Guide</span>
        </button>
      )}

      {/* Anchor Mode Toggle (Follow Hands vs Fixed Stance) */}
      {onAnchorModeToggle && (
        <button
          onClick={onAnchorModeToggle}
          title={
            anchorMode === 'dynamic'
              ? 'AR Guitar Mode: FOLLOW HANDS (Guitar moves and tilts with your arms)'
              : 'AR Guitar Mode: FIXED STANCE (Guitar is locked in natural playing angle)'
          }
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            anchorMode === 'dynamic'
              ? 'bg-purple-500/25 border border-purple-400 text-purple-300 shadow-md shadow-purple-500/20'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          {anchorMode === 'dynamic' ? <Move className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">
            {anchorMode === 'dynamic' ? 'Follow Hands' : 'Fixed Stance'}
          </span>
        </button>
      )}

      {/* Auto-Chord by Left Hand Toggle */}
      {onAutoChordToggle && (
        <button
          onClick={onAutoChordToggle}
          title={
            autoChordEnabled
              ? 'Left Hand Auto-Chord: ACTIVE (Chords switch as your left hand moves frets)'
              : 'Left Hand Auto-Chord: OFF (Click to enable auto-chord switching by left hand)'
          }
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            autoChordEnabled
              ? 'bg-cyan-500/25 border border-cyan-400 text-cyan-300 shadow-md shadow-cyan-500/20'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Auto-Fret</span>
        </button>
      )}

      {/* Theme Light / Dark Toggle */}
      {onThemeToggle && (
        <button
          onClick={onThemeToggle}
          aria-pressed={theme === 'light'}
          aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            theme === 'light'
              ? 'bg-amber-500/20 border border-amber-500/50 text-amber-400'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          {theme === 'dark' ? <Sun className="w-3.5 h-3.5" aria-hidden="true" /> : <Moon className="w-3.5 h-3.5" aria-hidden="true" />}
          <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
        </button>
      )}

      {/* Color-Blind Safe Accessibility Mode Toggle */}
      {onColorBlindCycle && (
        <button
          onClick={onColorBlindCycle}
          aria-pressed={isCbActive}
          aria-label={`Color-Blind Accessibility Mode: ${cbPalette.label}. Click to cycle modes.`}
          title={`Color-Blind Mode: ${cbPalette.label} (Click to switch palette + shape cues)`}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
            isCbActive
              ? 'bg-crimson/25 border border-crimson text-white shadow-md shadow-crimson/25'
              : 'text-zinc-400 hover:text-white hover:bg-white/10'
          }`}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">
            {isCbActive ? cbPalette.shortLabel : 'CB Mode'}
          </span>
        </button>
      )}

      {/* Camera Toggle */}
      <button
        onClick={onCameraToggle}
        title={isCameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
        className={`p-2 rounded-lg transition-colors ${
          isCameraOn
            ? 'text-zinc-300 hover:text-white hover:bg-white/10'
            : 'bg-crimson text-white shadow-md shadow-crimson/50'
        }`}
      >
        {isCameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
      </button>

      {/* Debug Mode Toggle */}
      <button
        onClick={onDebugToggle}
        title="Toggle AR Diagnostics HUD"
        className={`p-2 rounded-lg transition-colors ${
          debugMode
            ? 'bg-emerald-500/25 border border-emerald-500 text-emerald-400'
            : 'text-zinc-400 hover:text-white hover:bg-white/10'
        }`}
      >
        <Bug className="w-4 h-4" />
      </button>

      {/* Capstone Evaluation Telemetry Toggle */}
      <button
        onClick={onTelemetryToggle}
        title="Capstone Evaluation Telemetry"
        className={`p-2 rounded-lg transition-colors ${
          telemetryVisible
            ? 'bg-crimson/25 border border-crimson text-white shadow-md shadow-crimson/40'
            : 'text-zinc-400 hover:text-white hover:bg-white/10'
        }`}
      >
        <Activity className="w-4 h-4" />
      </button>

      {/* Settings Modal Toggle */}
      <button
        onClick={onSettingsClick}
        title="Audio & Instrument Settings"
        className="p-2 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
      >
        <Settings className="w-4 h-4" />
      </button>
    </div>
  );
}

export default QuickActions;
