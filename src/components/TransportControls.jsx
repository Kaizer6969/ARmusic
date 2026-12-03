import React from 'react';
import { SkipBack, Play, Pause, SkipForward, RotateCcw, Zap, Plus, Minus } from 'lucide-react';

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
  className = '',
}) {
  return (
    <div
      className={`glass-panel flex items-center gap-3 px-4 py-2 border border-white/10 shadow-2xl z-30 ${className}`}
    >
      {/* Tap to Strum Button (Instant Guitar Playing) */}
      {onStrum && (
        <>
          <button
            onClick={() => onStrum('down', 0.9)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-crimson to-red-600 hover:from-crimson/90 hover:to-red-500 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-crimson/40 hover:scale-105 active:scale-95 transition-all"
            title="Click or press Space to strum"
          >
            <Zap className="w-4 h-4 fill-current animate-pulse" />
            <span>STRUM</span>
          </button>
          <div className="h-6 w-[1px] bg-white/10" />
        </>
      )}

      {/* Beat & Drill Progress Display */}
      <div className="flex flex-col items-center min-w-[55px]">
        <span className="text-[9px] uppercase font-mono tracking-wider text-zinc-400">
          BEAT
        </span>
        <div className="flex items-baseline gap-1">
          <span className="text-sm font-bold font-mono text-white">
            {((currentBeat % 4) + 1)}
          </span>
          <span className="text-xs text-zinc-500 font-mono">/ 4</span>
        </div>
      </div>

      <div className="h-6 w-[1px] bg-white/10" />

      {/* Main Transport Buttons */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onReset}
          title="Reset sequence"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onPrevious}
          title="Previous Chord (Left Arrow)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <SkipBack className="w-3.5 h-3.5" />
        </button>

        {/* Play / Pause Primary Button */}
        <button
          onClick={isPlaying ? onPause : onPlay}
          title={isPlaying ? 'Pause Drill' : 'Start Drill'}
          className="flex items-center justify-center w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white shadow-md hover:scale-105 active:scale-95 transition-all"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <button
          onClick={onNext}
          title="Next Chord (Right Arrow)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="h-6 w-[1px] bg-white/10" />

      {/* BPM Controls */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onBpmChange && onBpmChange(Math.max(40, bpm - 5))}
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          title="Decrease BPM"
        >
          <Minus className="w-3 h-3" />
        </button>

        <div className="flex flex-col items-center min-w-[40px]">
          <span className="text-[8px] text-zinc-400 font-mono uppercase">BPM</span>
          <span className="text-xs font-bold font-mono text-zinc-200">{bpm}</span>
        </div>

        <button
          onClick={() => onBpmChange && onBpmChange(Math.min(220, bpm + 5))}
          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          title="Increase BPM"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

export default TransportControls;
