import React from 'react';
import { Music, RotateCcw, X, Plus, Minus, Volume2 } from 'lucide-react';

const PRESETS = [
  { id: 'standard', name: 'Standard (E A D G B E)' },
  { id: 'dropD', name: 'Drop D (D A D G B E)' },
  { id: 'openG', name: 'Open G (D G D G B D)' },
  { id: 'halfStepDown', name: 'Half Step Down (Eb Ab Db Gb Bb Eb)' },
];

export function TuningPanel({
  isOpen = false,
  onClose,
  tuning = [],
  onTuningChange,
  onPresetSelect,
  onTestString,
  instrument,
  className = '',
}) {
  if (!isOpen) return null;

  const stringCount = instrument?.stringCount || 6;
  const isBass = stringCount === 4;

  const notesList = [
    'C1', 'C#1', 'D1', 'D#1', 'E1', 'F1', 'F#1', 'G1', 'G#1', 'A1', 'A#1', 'B1',
    'C2', 'C#2', 'D2', 'D#2', 'E2', 'F2', 'F#2', 'G2', 'G#2', 'A2', 'A#2', 'B2',
    'C3', 'C#3', 'D3', 'D#3', 'E3', 'F3', 'F#3', 'G3', 'G#3', 'A3', 'A#3', 'B3',
    'C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4',
    'C5', 'D5', 'E5',
  ];

  // Normalize flat preset spellings (Eb2 -> D#2) so semitone shifting works smoothly
  const normalizeNote = (n) => ({
    Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#',
  }[n?.slice(0, 2)] ? `${{ Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' }[n.slice(0, 2)]}${n.slice(2)}` : n);

  const shiftNote = (currentNote, delta) => {
    const idx = notesList.indexOf(normalizeNote(currentNote));
    if (idx === -1) return currentNote;
    const newIdx = Math.max(0, Math.min(notesList.length - 1, idx + delta));
    return notesList[newIdx];
  };

  const handleTuneString = (sIdx, delta) => {
    const newTuning = [...tuning];
    const nextNote = shiftNote(newTuning[sIdx], delta);
    newTuning[sIdx] = nextNote;
    if (onTuningChange) onTuningChange(newTuning);
    if (onTestString) onTestString(sIdx, nextNote);
  };

  const handleResetStandard = () => {
    if (isBass) {
      if (onTuningChange) onTuningChange(['E1', 'A1', 'D2', 'G2']);
    } else if (onPresetSelect) {
      onPresetSelect('standard');
    }
  };

  return (
    <div
      className={`glass-panel fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-40 max-w-md w-[92vw] p-5 border border-white/15 shadow-2xl animate-fade-in ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
        <div className="flex items-center gap-2">
          <Music className="w-5 h-5 text-crimson" />
          <h3 className="text-sm font-bold text-white tracking-wide uppercase">
            {instrument?.name || 'Guitar'} Tuning
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetStandard}
            title="Reset to Standard Tuning"
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/5 hover:bg-white/15 text-zinc-300 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* String Tuning Pegs */}
      <div className="space-y-2 mb-4">
        {tuning.slice(0, stringCount).map((note, idx) => (
          <div
            key={idx}
            className="flex items-center justify-between p-2.5 rounded-lg bg-white/5 border border-white/10"
          >
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center font-mono text-xs font-bold text-zinc-300">
                {idx + 1}
              </span>
              <span className="text-xs text-zinc-400">
                String {idx + 1}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleTuneString(idx, -1)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-zinc-300 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              <span className="w-12 text-center font-mono font-bold text-base text-crimson">
                {note}
              </span>

              <button
                type="button"
                onClick={() => handleTuneString(idx, 1)}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-zinc-300 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>

              {onTestString && (
                <button
                  type="button"
                  onClick={() => onTestString(idx, note)}
                  title={`Pluck String ${idx + 1} (${note})`}
                  className="p-1.5 rounded bg-white/10 hover:bg-crimson text-zinc-300 hover:text-white transition-colors ml-1"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Presets */}
      {!isBass && (
        <div>
          <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
            Tuning Presets
          </label>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => onPresetSelect && onPresetSelect(preset.id)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-zinc-300 text-left transition-colors"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-3 text-[11px] text-zinc-400 text-center">
        Chord notes transpose automatically to match your active tuning.
      </p>
    </div>
  );
}

export default TuningPanel;
