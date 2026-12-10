import React from 'react';
import { SkipBack, Play, Pause, SkipForward, RotateCcw, Zap, Plus, Minus, Volume2, VolumeX } from 'lucide-react';

export function TransportControls({
  isPlaying,
  onPlay,
  onPause,
  onPrevious,
  onNext,
  onReset,
  onStrum,
  currentBeat = 0,
  totalBeats = 16,
  bpm = 80,
  onBpmChange,
  metronomeEnabled = true,
  onMetronomeToggle,
  lowVisionMode = false,
  className = '',
}) {
  return (
    <div
      className={`glass-panel flex items-center justify-between sm:justify-start gap-1.5 sm:gap-3 px-2.5 sm:px-4 py-1.5 sm:py-2 border border-white/10 shadow-2xl z-30 max-w-[calc(100vw-1rem)] ${className}`}
    >
      {/* Tap to Strum Button (Instant Guitar Playing) */}
      {onStrum && (
        <>
          <button
            onClick={() => onStrum('down', 0.9)}
            aria-label="Strum active guitar chord"
            className={`flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-crimson to-purple-700 hover:from-crimson/90 hover:to-purple-600 text-white font-bold uppercase tracking-wider shadow-lg shadow-crimson/40 hover:scale-105 active:scale-95 transition-all shrink-0 ${
              lowVisionMode
                ? 'px-6 py-3.5 text-base min-h-[56px] tracking-widest'
                : 'px-3 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-xs'
            }`}
            title="Click or press Space to strum"
          >
            <Zap className={lowVisionMode ? 'w-5 h-5 fill-current' : 'w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current animate-pulse'} aria-hidden="true" />
            <span>STRUM</span>
          </button>
          <div className="hidden sm:block h-6 w-[1px] bg-white/10" />
        </>
      )}

      {/* Beat & Drill Progress Display */}
      <div className="flex flex-col items-center min-w-[38px] sm:min-w-[55px]">
        <span className="text-[8px] sm:text-[9px] uppercase font-mono tracking-wider text-zinc-400">
          BEAT
        </span>
        <div className="flex items-baseline gap-0.5 sm:gap-1">
          <span className="text-xs sm:text-sm font-bold font-mono text-white">
            {((currentBeat % 4) + 1)}
          </span>
          <span className="text-[10px] sm:text-xs text-zinc-500 font-mono">/ 4</span>
        </div>
      </div>

      <div className="hidden sm:block h-6 w-[1px] bg-white/10" />

      {/* Main Transport Buttons */}
      <div className={`flex items-center ${lowVisionMode ? 'gap-2' : 'gap-0.5 sm:gap-1.5'}`}>
        <button
          onClick={onReset}
          aria-label="Reset drill beat"
          title="Reset sequence"
          className="hidden sm:inline-flex items-center justify-center p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <RotateCcw className={lowVisionMode ? 'w-5 h-5' : 'w-3.5 h-3.5'} aria-hidden="true" />
        </button>

        <button
          onClick={onPrevious}
          aria-label="Previous Chord"
          title="Previous Chord (Left Arrow)"
          className={`flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ${
            lowVisionMode ? 'min-w-[48px] min-h-[48px] p-2.5 border-2 border-[#FFD600]/80' : 'p-1 sm:p-1.5'
          }`}
        >
          <SkipBack className={lowVisionMode ? 'w-5 h-5' : 'w-3.5 h-3.5'} aria-hidden="true" />
        </button>

        {/* Play / Pause Primary Button */}
        <button
          onClick={isPlaying ? onPause : onPlay}
          aria-label={isPlaying ? 'Pause Drill' : 'Start Drill'}
          title={isPlaying ? 'Pause Drill' : 'Start Drill'}
          className={`flex items-center justify-center rounded-full bg-white/15 hover:bg-white/25 text-white shadow-md hover:scale-105 active:scale-95 transition-all ${
            lowVisionMode ? 'w-14 h-14 border-2 border-[#FFD600]' : 'w-8 h-8 sm:w-9 sm:h-9'
          }`}
        >
          {isPlaying ? (
            <Pause className={lowVisionMode ? 'w-6 h-6 fill-current' : 'w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current'} aria-hidden="true" />
          ) : (
            <Play className={lowVisionMode ? 'w-6 h-6 fill-current ml-0.5' : 'w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current ml-0.5'} aria-hidden="true" />
          )}
        </button>

        <button
          onClick={onNext}
          aria-label="Next Chord"
          title="Next Chord (Right Arrow)"
          className={`flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors ${
            lowVisionMode ? 'min-w-[48px] min-h-[48px] p-2.5 border-2 border-[#FFD600]/80' : 'p-1 sm:p-1.5'
          }`}
        >
          <SkipForward className={lowVisionMode ? 'w-5 h-5' : 'w-3.5 h-3.5'} aria-hidden="true" />
        </button>
      </div>

      <div className="hidden sm:block h-6 w-[1px] bg-white/10" />

      {/* BPM Controls */}
      <div className="flex items-center gap-0.5 sm:gap-1">
        <button
          onClick={() => onBpmChange && onBpmChange(Math.max(40, bpm - 5))}
          aria-label="Decrease BPM"
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          title="Decrease BPM"
        >
          <Minus className="w-3 h-3" aria-hidden="true" />
        </button>

        <div className="flex flex-col items-center min-w-[30px] sm:min-w-[40px]">
          <span className="text-[7px] sm:text-[8px] text-zinc-400 font-mono uppercase">BPM</span>
          <span className="text-[11px] sm:text-xs font-bold font-mono text-zinc-200">{bpm}</span>
        </div>

        <button
          onClick={() => onBpmChange && onBpmChange(Math.min(220, bpm + 5))}
          aria-label="Increase BPM"
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          title="Increase BPM"
        >
          <Plus className="w-3 h-3" aria-hidden="true" />
        </button>

        {onMetronomeToggle && (
          <button
            type="button"
            onClick={onMetronomeToggle}
            aria-label={metronomeEnabled ? 'Mute Metronome Click' : 'Enable Metronome Click'}
            title={metronomeEnabled ? 'Mute Metronome Click' : 'Enable Metronome Click'}
            aria-pressed={metronomeEnabled}
            className={`ml-0.5 sm:ml-1 p-1.5 rounded-lg border transition-colors ${
              metronomeEnabled
                ? 'bg-crimson/20 border-crimson/50 text-crimson hover:bg-crimson/30'
                : 'bg-white/5 border-white/10 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {metronomeEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}

export default TransportControls;
