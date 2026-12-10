import React, { useState, useEffect, useRef } from 'react';
import {
  Settings,
  Video,
  VideoOff,
  Bug,
  Activity,
  Sparkles,
  HelpCircle,
  Move,
  Lock,
  Home,
  Eye,
  Sun,
  Moon,
  Sliders,
  X,
  BookOpen,
  GraduationCap,
  Contrast,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
} from 'lucide-react';
import { getColorBlindPalette } from '../services/colorBlindConfig';

export function QuickActions({
  onSettingsClick,
  onCameraToggle,
  isCameraOn = true,
  debugMode = false,
  onDebugToggle,
  telemetryVisible = false,
  onTelemetryToggle,
  autoChordEnabled = false,
  onAutoChordToggle,
  anchorMode = 'fixed',
  onAnchorModeToggle,
  colorBlindMode = 'standard',
  onColorBlindCycle,
  lowVisionMode = false,
  onLowVisionToggle,
  voiceGuidance = false,
  onVoiceGuidanceToggle,
  voiceCommandsEnabled = false,
  voiceCommandsListening = false,
  voiceCommandsSupported = true,
  onVoiceCommandsToggle,
  theme = 'dark',
  onThemeToggle,
  onGuideClick,
  onHomeClick,
  skillLevel = null,
  onSkillCheckClick,
  onChordBasicsClick,
  className = '',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  const cbPalette = getColorBlindPalette(colorBlindMode, theme);
  const isCbActive = colorBlindMode !== 'standard';

  // Close slide-out panel when clicking outside or pressing Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative z-30 flex flex-col items-end ${className}`}>
      {/* Compact Trigger Pill — keeps top-right camera view completely clear */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'Close Quick Settings' : 'Open Quick Settings'}
        title={isOpen ? 'Close Quick Settings' : 'Quick Settings & Tools'}
        className={`glass-panel flex items-center gap-2 px-3 py-2 border shadow-xl transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isOpen
            ? 'border-crimson/60 bg-crimson/20 text-white'
            : 'border-white/15 text-zinc-200 hover:border-white/30 hover:text-white'
        }`}
      >
        {isOpen ? (
          <X className="w-4 h-4 transition-transform duration-300" aria-hidden="true" />
        ) : (
          <Settings className="w-4 h-4 transition-transform duration-300" aria-hidden="true" />
        )}
        <span className="text-xs font-bold tracking-wide">Settings</span>
      </button>

      {/* Smooth Slide-Out Quick Actions Drawer */}
      <div
        aria-hidden={!isOpen}
        className={`absolute right-0 top-full mt-2 w-60 origin-top-right transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isOpen
            ? 'opacity-100 translate-y-0 scale-100 pointer-events-auto'
            : 'opacity-0 -translate-y-3 scale-95 pointer-events-none'
        }`}
      >
        <div className="glass-panel p-2.5 border border-white/15 shadow-2xl space-y-1.5">
          {/* Navigation & Guide */}
          <div className="grid grid-cols-2 gap-1.5">
            {onHomeClick && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onHomeClick();
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/15 text-zinc-200 border border-white/10 transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Home</span>
              </button>
            )}
            {onGuideClick && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onGuideClick();
                }}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-crimson/20 hover:bg-crimson/30 text-crimson border border-crimson/35 transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Guide</span>
              </button>
            )}
          </div>

          {(onChordBasicsClick || onSkillCheckClick) && (
            <div className="grid grid-cols-2 gap-1.5">
              {onChordBasicsClick && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onChordBasicsClick();
                  }}
                  className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-zinc-200 border border-white/10 transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 text-crimson shrink-0" />
                  <span className="truncate">Read Chords</span>
                </button>
              )}
              {onSkillCheckClick && (
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onSkillCheckClick();
                  }}
                  className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-zinc-200 border border-white/10 transition-colors"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">
                    {skillLevel === 'new'
                      ? 'Lvl: New'
                      : skillLevel === 'beginner'
                        ? 'Lvl: Beginner'
                        : skillLevel === 'experienced'
                          ? 'Lvl: Pro'
                          : 'Skill Level'}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="h-px bg-white/10 my-1" />

          {/* AR Stance Toggle */}
          {onAnchorModeToggle && (
            <button
              type="button"
              onClick={onAnchorModeToggle}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                anchorMode === 'dynamic'
                  ? 'bg-purple-500/20 border border-purple-400/50 text-purple-300'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                {anchorMode === 'dynamic' ? <Move className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>Guitar Position</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-80">
                {anchorMode === 'dynamic' ? 'Follow' : 'Fixed'}
              </span>
            </button>
          )}

          {/* Auto-Fret Toggle */}
          {onAutoChordToggle && (
            <button
              type="button"
              onClick={onAutoChordToggle}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                autoChordEnabled
                  ? 'bg-cyan-500/20 border border-cyan-400/50 text-cyan-300'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Fret Sync</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-80">
                {autoChordEnabled ? 'On' : 'Off'}
              </span>
            </button>
          )}

          {/* Light / Dark Theme Toggle */}
          {onThemeToggle && (
            <button
              type="button"
              onClick={onThemeToggle}
              aria-pressed={theme === 'light'}
              className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-zinc-300 transition-colors"
            >
              <span className="flex items-center gap-2">
                {theme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-slate-300" />
                )}
                <span>Appearance</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-80">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </button>
          )}

          {/* Low Vision / Legally Blind Mode Toggle */}
          {onLowVisionToggle && (
            <button
              type="button"
              onClick={onLowVisionToggle}
              role="switch"
              aria-checked={lowVisionMode}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                lowVisionMode
                  ? 'bg-crimson text-on-accent border border-crimson font-extrabold'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <Contrast className={`w-3.5 h-3.5 ${lowVisionMode ? 'text-black' : 'text-amber-400'}`} />
                <span>Low Vision</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-90">
                {lowVisionMode ? 'AAA On' : 'Off'}
              </span>
            </button>
          )}

          {/* Voice Guidance Toggle */}
          {onVoiceGuidanceToggle && (
            <button
              type="button"
              onClick={onVoiceGuidanceToggle}
              role="switch"
              aria-checked={voiceGuidance}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                voiceGuidance
                  ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                {voiceGuidance ? (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span>Voice Guide</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-90">
                {voiceGuidance ? 'On (V)' : 'Off'}
              </span>
            </button>
          )}

          {/* Hands-Free Voice Commands Toggle */}
          {onVoiceCommandsToggle && (
            <button
              type="button"
              onClick={onVoiceCommandsToggle}
              role="switch"
              aria-checked={voiceCommandsEnabled}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                voiceCommandsEnabled
                  ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                {voiceCommandsEnabled ? (
                  <Mic className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span>Voice Cmds</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-90">
                {!voiceCommandsSupported
                  ? 'Chrome/Edge'
                  : voiceCommandsEnabled
                    ? voiceCommandsListening
                      ? 'Live'
                      : 'On (M)'
                    : 'Off'}
              </span>
            </button>
          )}

          {/* Color-Blind Mode Cycle */}
          {onColorBlindCycle && (
            <button
              type="button"
              onClick={onColorBlindCycle}
              aria-pressed={isCbActive}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isCbActive
                  ? 'bg-crimson/20 border border-crimson/60 text-white'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <Eye className="w-3.5 h-3.5 text-crimson" />
                <span>Vision Mode</span>
              </span>
              <span className="text-[10px] font-mono uppercase opacity-80">
                {cbPalette.shortLabel}
              </span>
            </button>
          )}

          {/* Compact Utility Icon Row: Camera / Debug / Telemetry */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={onCameraToggle}
              title={isCameraOn ? 'Turn Camera Off' : 'Turn Camera On'}
              className={`flex flex-col items-center gap-1 py-2 rounded-lg text-[10px] font-semibold transition-colors ${
                isCameraOn
                  ? 'bg-white/5 hover:bg-white/10 text-zinc-300'
                  : 'bg-crimson text-white'
              }`}
            >
              {isCameraOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
              <span>{isCameraOn ? 'Cam On' : 'Cam Off'}</span>
            </button>

            <button
              type="button"
              onClick={onDebugToggle}
              title="Toggle AR Diagnostics & STRUM_ZONE Box"
              className={`flex flex-col items-center gap-1 py-2 rounded-lg text-[10px] font-semibold transition-colors ${
                debugMode
                  ? 'bg-emerald-500/20 border border-emerald-500/60 text-emerald-300'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300'
              }`}
            >
              <Bug className="w-3.5 h-3.5" />
              <span>Debug</span>
            </button>

            <button
              type="button"
              onClick={onTelemetryToggle}
              title="Toggle Performance Telemetry"
              className={`flex flex-col items-center gap-1 py-2 rounded-lg text-[10px] font-semibold transition-colors ${
                telemetryVisible
                  ? 'bg-crimson/20 border border-crimson/60 text-white'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Stats</span>
            </button>
          </div>

          <div className="h-px bg-white/10 my-1" />

          {/* Open Full Settings Modal */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              if (onSettingsClick) onSettingsClick();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold bg-crimson hover:opacity-90 text-white transition-opacity"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Audio & Full Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default QuickActions;
