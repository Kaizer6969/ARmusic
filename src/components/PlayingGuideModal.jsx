import React from 'react';
import { X, Sparkles, Hand, Zap, CheckCircle2, Move, Video } from 'lucide-react';

export function PlayingGuideModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
      <div className="glass-panel w-full max-w-lg p-6 border border-white/15 shadow-2xl relative max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-5">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-crimson animate-pulse" />
            <h2 className="text-lg font-bold text-white tracking-wide">
              How to Play ARmonize Like a Real Guitar
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Steps */}
        <div className="space-y-4 text-xs text-zinc-300">
          {/* Step 1: Stance & Camera Distance */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400 flex-shrink-0 mt-0.5">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm mb-1">
                1. Sit at the Right Distance (1 to 1.5 meters)
              </h4>
              <p className="text-zinc-400 leading-relaxed">
                Position your webcam so your head, chest, and both arms are clearly visible. Good lighting helps the hand tracking track all 10 fingers smoothly.
              </p>
            </div>
          </div>

          {/* Step 2: Left Hand Fretting */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 flex-shrink-0 mt-0.5">
              <Hand className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm mb-1">
                2. Left Hand on the Neck (Fretting Chords)
              </h4>
              <p className="text-zinc-400 leading-relaxed">
                Raise your left hand on the left side of the screen like holding a guitar neck.
                Notice the colored finger markers:
              </p>
              <div className="flex items-center gap-2 mt-2 font-mono text-[11px]">
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold">[1] Index</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">[2] Middle</span>
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">[3] Ring</span>
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold">[4] Pinky</span>
              </div>
            </div>
          </div>

          {/* Step 3: Right Hand Strumming */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-crimson/20 text-crimson flex-shrink-0 mt-0.5">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm mb-1">
                3. Right Hand over the Soundhole (Strumming)
              </h4>
              <p className="text-zinc-400 leading-relaxed">
                Place your right hand over the soundhole on the right side. A glowing guitar pick appears at your fingertips.
                Wave your hand <span className="text-white font-bold">down (↓)</span> or <span className="text-white font-bold">up (↑)</span> through the strings to hear the chord ring out!
              </p>
            </div>
          </div>

          {/* Step 4: Auto-Fret Chord Switching */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 flex-shrink-0 mt-0.5">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm mb-1">
                4. Auto-Fret (Hands-Free Chord Switching)
              </h4>
              <p className="text-zinc-400 leading-relaxed">
                With <span className="text-cyan-300 font-bold">Auto-Fret</span> enabled, shifting your left hand automatically selects the chord:
              </p>
              <div className="grid grid-cols-3 gap-2 mt-2 text-center font-mono text-[11px]">
                <div className="bg-black/40 p-1.5 rounded border border-white/10">
                  <span className="text-zinc-400">Fret 1</span> → <span className="text-white font-bold">C Major</span>
                </div>
                <div className="bg-black/40 p-1.5 rounded border border-white/10">
                  <span className="text-zinc-400">Fret 2</span> → <span className="text-white font-bold">D Major</span>
                </div>
                <div className="bg-black/40 p-1.5 rounded border border-white/10">
                  <span className="text-zinc-400">Fret 3</span> → <span className="text-white font-bold">G Major</span>
                </div>
              </div>
            </div>
          </div>

          {/* Step 5: Follow Hands / Stance Mode */}
          <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-start gap-3">
            <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 flex-shrink-0 mt-0.5">
              <Move className="w-5 h-5" />
            </div>
            <div>
              <h4 className="font-bold text-white text-sm mb-1">
                5. Dynamic Guitar Pose (Follow Hands Mode)
              </h4>
              <p className="text-zinc-400 leading-relaxed">
                The AR Guitar naturally tilts and bridges between your left and right hands! If you move or tilt your hands, the guitar rotates with your body.
              </p>
            </div>
          </div>
        </div>

        {/* Close Button */}
        <div className="pt-4 mt-2">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-crimson hover:bg-crimson/90 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-crimson/40 transition-colors"
          >
            Got it, Let's Play!
          </button>
        </div>
      </div>
    </div>
  );
}

export default PlayingGuideModal;
