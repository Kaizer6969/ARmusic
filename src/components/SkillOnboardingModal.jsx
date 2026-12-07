import React, { useState, useEffect } from 'react';
import {
  X,
  Guitar,
  Sparkles,
  BookOpen,
  ChevronRight,
  ChevronLeft,
  Volume2,
  CheckCircle2,
  Award,
  Info,
  Hand,
} from 'lucide-react';
import ChordDiagram from './ChordDiagram';
import { getChordById } from '../data/chords';

const CHORD_STEPS = [
  { id: 'grid', label: '1. Grid' },
  { id: 'fingers', label: '2. Fingers' },
  { id: 'symbols', label: '3. O & ×' },
  { id: 'practice', label: '4. Try Em' },
];

export function SkillOnboardingModal({
  isOpen = false,
  initialMode = 'question', // 'question' | 'chord-basics'
  currentSkillLevel = null,
  onComplete, // (level, action) => void
  onPreviewChord,
  onClose,
  colorBlindMode = 'standard',
  theme = 'dark',
}) {
  const [mode, setMode] = useState(initialMode); // 'question' | 'chord-basics' | 'experienced-note'
  const [chordStep, setChordStep] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode || 'question');
      setChordStep(0);
    }
  }, [isOpen, initialMode]);

  if (!isOpen) return null;

  const isLight = theme === 'light';
  const cChord = getChordById('C');
  const emChord = getChordById('Em');

  const handleSelectOption = (level) => {
    if (level === 'new') {
      setMode('chord-basics');
      setChordStep(0);
    } else if (level === 'beginner') {
      if (onComplete) onComplete('beginner', 'start-beginner');
    } else if (level === 'experienced') {
      setMode('experienced-note');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in"
    >
      <div className="glass-panel w-full max-w-2xl border border-white/20 shadow-2xl relative max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-4 sm:py-5 border-b border-white/15 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-crimson/20 text-crimson shrink-0">
              {mode === 'chord-basics' ? (
                <BookOpen className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Guitar className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="skill-onboarding-title"
                className="text-lg sm:text-2xl font-extrabold text-white tracking-tight leading-snug"
              >
                {mode === 'question' && "What's Your Guitar Level?"}
                {mode === 'chord-basics' && 'How to Read a Guitar Chord'}
                {mode === 'experienced-note' && 'For Experienced Players'}
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300 mt-0.5">
                {mode === 'question' && 'Web & Mobile AR Guitar Setup'}
                {mode === 'chord-basics' && `Beginner Basics • Step ${chordStep + 1} of ${CHORD_STEPS.length}`}
                {mode === 'experienced-note' && 'Beginner-focused lessons notice'}
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/15 transition-colors shrink-0"
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-5">
          {/* ── MODE 1: SKILL LEVEL QUESTION ── */}
          {mode === 'question' && (
            <>
              <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-start gap-3">
                <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                  ARmonize&apos;s guided tutorials on <strong className="text-white">web &amp; mobile</strong> are made for{' '}
                  <strong className="text-white">beginners</strong>. If you&apos;re brand new, we&apos;ll teach you how to read guitar chords first!
                </p>
              </div>

              <div className="space-y-3.5">
                {/* Option 1: Brand New */}
                <button
                  type="button"
                  onClick={() => handleSelectOption('new')}
                  className={`w-full text-left p-4 sm:p-5 rounded-2xl border-2 transition-all group flex items-center justify-between gap-4 ${
                    currentSkillLevel === 'new'
                      ? 'bg-crimson/20 border-crimson shadow-lg shadow-crimson/25'
                      : 'bg-white/5 border-white/15 hover:border-crimson/70 hover:bg-white/10'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-base sm:text-lg font-extrabold text-white">
                        1. Brand New to Guitar
                      </span>
                      <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-crimson/25 text-crimson border border-crimson/50">
                        Learn Chords First
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                      I&apos;m just starting out and don&apos;t know how to read guitar chord charts yet.
                    </p>
                    <p className="text-xs sm:text-sm text-zinc-300 font-medium">
                      → Starts with a quick 1-minute guide on reading chord diagrams.
                    </p>
                  </div>
                  <ChevronRight className="w-6 h-6 text-zinc-300 group-hover:text-white shrink-0 transition-transform group-hover:translate-x-1" />
                </button>

                {/* Option 2: Beginner */}
                <button
                  type="button"
                  onClick={() => handleSelectOption('beginner')}
                  className={`w-full text-left p-4 sm:p-5 rounded-2xl border-2 transition-all group flex items-center justify-between gap-4 ${
                    currentSkillLevel === 'beginner'
                      ? 'bg-crimson/20 border-crimson shadow-lg shadow-crimson/25'
                      : 'bg-white/5 border-white/15 hover:border-crimson/70 hover:bg-white/10'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-base sm:text-lg font-extrabold text-white">
                        2. Beginner
                      </span>
                      <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        Open Chord Drills
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                      I already know how to read basic chord diagrams and want to practice open chords (G, Em, C, D).
                    </p>
                    <p className="text-xs sm:text-sm text-zinc-300 font-medium">
                      → Loads Lesson 1: Basic Open Chords right away.
                    </p>
                  </div>
                  <ChevronRight className="w-6 h-6 text-zinc-300 group-hover:text-white shrink-0 transition-transform group-hover:translate-x-1" />
                </button>

                {/* Option 3: Experienced */}
                <button
                  type="button"
                  onClick={() => handleSelectOption('experienced')}
                  className={`w-full text-left p-4 sm:p-5 rounded-2xl border-2 transition-all group flex items-center justify-between gap-4 ${
                    currentSkillLevel === 'experienced'
                      ? 'bg-crimson/20 border-crimson shadow-lg shadow-crimson/25'
                      : 'bg-white/5 border-white/15 hover:border-white/35 hover:bg-white/10'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-base sm:text-lg font-extrabold text-white">
                        3. Intermediate / Experienced
                      </span>
                      <span className="text-xs font-bold uppercase px-2.5 py-0.5 rounded-full bg-white/15 text-zinc-200 border border-white/20">
                        Free Play
                      </span>
                    </div>
                    <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                      I already play guitar well and know my open &amp; barre chords.
                    </p>
                    <p className="text-xs sm:text-sm text-zinc-300 font-medium">
                      → Skip beginner onboarding and jump into Free Play or Barre Chords.
                    </p>
                  </div>
                  <ChevronRight className="w-6 h-6 text-zinc-300 group-hover:text-white shrink-0 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </>
          )}

          {/* ── MODE 2: EXPERIENCED PLAYER NOTICE ── */}
          {mode === 'experienced-note' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-white/5 border border-white/15 space-y-3">
                <div className="flex items-center gap-2.5 text-amber-400">
                  <Award className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <h3 className="text-base sm:text-lg font-extrabold text-white">
                    Nice! You already know your way around a guitar.
                  </h3>
                </div>
                <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                  Just a quick heads-up: ARmonize&apos;s guided lessons on web and mobile are currently designed for{' '}
                  <strong className="text-white">beginner guitarists</strong> (open chords, basic minors, 7th, power, and introductory barre chords).
                </p>
                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
                  You can still jam freely with all chords, switch instruments &amp; effects, or test our AR hand tracking with the Barre Chord Challenge!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onComplete && onComplete('experienced', 'free-play')}
                  className="py-3.5 px-5 rounded-xl bg-crimson hover:bg-crimson/90 text-on-accent font-bold text-sm sm:text-base tracking-wide shadow-lg shadow-crimson/30 transition-colors"
                >
                  Start Free Play
                </button>
                <button
                  type="button"
                  onClick={() => onComplete && onComplete('experienced', 'barre-challenge')}
                  className="py-3.5 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-sm sm:text-base tracking-wide transition-colors"
                >
                  Try Barre Chords
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMode('question')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-300 hover:text-white transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                Back to level selection
              </button>
            </div>
          )}

          {/* ── MODE 3: INTERACTIVE "HOW TO READ A CHORD" TUTORIAL ── */}
          {mode === 'chord-basics' && (
            <div className="space-y-5">
              {/* Step Pills */}
              <div className="grid grid-cols-4 gap-2">
                {CHORD_STEPS.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setChordStep(idx)}
                    className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold border transition-all truncate ${
                      idx === chordStep
                        ? 'bg-crimson text-on-accent border-crimson shadow-sm shadow-crimson/30'
                        : idx < chordStep
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-white/5 text-zinc-300 border-white/15 hover:bg-white/10'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Step 1: Grid (Strings & Frets) */}
              {chordStep === 0 && (
                <div className="space-y-4">
                  <h3 className="text-base sm:text-lg font-extrabold text-white">
                    Step 1: Vertical Lines = Strings, Horizontal Spaces = Frets
                  </h3>
                  <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                    A chord chart is a picture of the guitar neck standing upright. The{' '}
                    <strong className="text-white">thick bar at the top</strong> is the{' '}
                    <strong className="text-white">Nut</strong> (top of the neck).
                  </p>

                  {/* Annotated Mini Fretboard SVG */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/15 flex flex-col sm:flex-row items-center gap-5">
                    <svg
                      width="205"
                      height="175"
                      viewBox="0 0 185 160"
                      className="shrink-0 select-none"
                      aria-label="Annotated guitar chord diagram grid showing 6 strings and 3 frets"
                    >
                      {/* Nut */}
                      <line
                        x1="28"
                        y1="28"
                        x2="128"
                        y2="28"
                        stroke={isLight ? '#0F172A' : '#FFFFFF'}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                      />
                      <text
                        x="136"
                        y="32"
                        fill={isLight ? '#334155' : '#D4D4D8'}
                        fontSize="11"
                        fontWeight="bold"
                      >
                        Nut
                      </text>

                      {/* Frets */}
                      {[1, 2, 3].map((f) => (
                        <g key={f}>
                          <line
                            x1="28"
                            y1={28 + f * 34}
                            x2="128"
                            y2={28 + f * 34}
                            stroke={isLight ? 'rgba(15,23,42,0.3)' : 'rgba(255,255,255,0.32)'}
                            strokeWidth="1.5"
                          />
                          <text
                            x="136"
                            y={28 + (f - 0.5) * 34 + 4}
                            fill={isLight ? '#0F172A' : '#F4F4F5'}
                            fontSize="11"
                            fontWeight="bold"
                            fontFamily="monospace"
                          >
                            Fret {f}
                          </text>
                        </g>
                      ))}

                      {/* 6 Strings */}
                      {['E', 'A', 'D', 'G', 'B', 'e'].map((name, i) => {
                        const x = 28 + i * 20;
                        return (
                          <g key={name + i}>
                            <line
                              x1={x}
                              y1="28"
                              x2={x}
                              y2="130"
                              stroke={isLight ? 'rgba(15,23,42,0.58)' : 'rgba(255,255,255,0.6)'}
                              strokeWidth={2.8 - i * 0.3}
                            />
                            <text
                              x={x}
                              y="16"
                              fill={isLight ? '#334155' : '#D4D4D8'}
                              fontSize="10"
                              fontWeight="bold"
                              textAnchor="middle"
                              fontFamily="monospace"
                            >
                              {6 - i}
                            </text>
                            <text
                              x={x}
                              y="150"
                              fill={isLight ? '#0F172A' : '#FFFFFF'}
                              fontSize="13"
                              fontWeight="bold"
                              textAnchor="middle"
                              fontFamily="monospace"
                            >
                              {name}
                            </text>
                          </g>
                        );
                      })}
                    </svg>

                    <div className="space-y-3 text-sm sm:text-base text-zinc-200">
                      <p>
                        <strong className="text-white">Leftmost line (6 / E)</strong> is the{' '}
                        <strong className="text-white">thickest</strong> string (closest to your face).
                      </p>
                      <p>
                        <strong className="text-white">Rightmost line (1 / e)</strong> is the{' '}
                        <strong className="text-white">thinnest</strong> string (closest to the floor).
                      </p>
                      <div className="p-3 rounded-xl bg-black/30 border border-white/15 text-xs sm:text-sm font-mono text-zinc-200 leading-relaxed">
                        Memory tip: <span className="text-white font-bold">E</span>ddie{' '}
                        <span className="text-white font-bold">A</span>te{' '}
                        <span className="text-white font-bold">D</span>ynamite,{' '}
                        <span className="text-white font-bold">G</span>ood{' '}
                        <span className="text-white font-bold">B</span>ye{' '}
                        <span className="text-white font-bold">e</span>ddie
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: Finger Numbers */}
              {chordStep === 1 && (
                <div className="space-y-4">
                  <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                    <Hand className="w-5 h-5 text-cyan-400" aria-hidden="true" />
                    Step 2: Dots &amp; Finger Numbers (1–4)
                  </h3>
                  <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                    A <strong className="text-white">colored dot</strong> on the grid shows which{' '}
                    <strong className="text-white">string &amp; fret</strong> to press down. The{' '}
                    <strong className="text-white">number inside the dot</strong> tells you which left-hand finger to use:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { num: '1', name: 'Index Finger', cls: 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300' },
                      { num: '2', name: 'Middle Finger', cls: 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300' },
                      { num: '3', name: 'Ring Finger', cls: 'bg-amber-500/15 border-amber-400/50 text-amber-300' },
                      { num: '4', name: 'Pinky Finger', cls: 'bg-purple-500/15 border-purple-400/50 text-purple-300' },
                    ].map((f) => (
                      <div
                        key={f.num}
                        className={`p-3.5 rounded-xl border-2 flex items-center gap-3.5 ${f.cls}`}
                      >
                        <span className="w-9 h-9 rounded-full bg-black/30 border-2 border-current flex items-center justify-center font-mono font-black text-base shrink-0">
                          {f.num}
                        </span>
                        <div>
                          <div className="text-sm sm:text-base font-bold text-white">{f.name}</div>
                          <div className="text-xs opacity-90">Left-hand marker [{f.num}]</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                    Tip: In ARmonize, these same numbers &amp; colors appear on your left hand on screen so you can match them easily!
                  </p>
                </div>
              )}

              {/* Step 3: Open (O) vs Muted (×) */}
              {chordStep === 2 && (
                <div className="space-y-4">
                  <h3 className="text-base sm:text-lg font-extrabold text-white">
                    Step 3: Open (<span className="text-emerald-400">O</span>) vs. Muted (<span className="text-rose-400">×</span>) Strings
                  </h3>
                  <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                    Look right above the top bar (Nut) on a chord diagram — you&apos;ll see{' '}
                    <strong className="text-emerald-400">O</strong> or{' '}
                    <strong className="text-rose-400">×</strong> symbols:
                  </p>

                  <div className="flex flex-col sm:flex-row items-center gap-5 p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/15">
                    <div className="shrink-0">
                      <ChordDiagram
                        chord={cChord}
                        size="md"
                        colorBlindMode={colorBlindMode}
                        theme={theme}
                      />
                    </div>

                    <div className="space-y-3.5 text-sm sm:text-base text-zinc-200 flex-1">
                      <div className="flex items-start gap-3">
                        <span className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-extrabold text-base flex items-center justify-center shrink-0">
                          O
                        </span>
                        <p className="leading-relaxed">
                          <strong className="text-white">Open String:</strong> Strum this string{' '}
                          <em>without</em> pressing any fret on it.
                        </p>
                      </div>

                      <div className="flex items-start gap-3">
                        <span className="w-8 h-8 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-300 font-extrabold text-base flex items-center justify-center shrink-0">
                          ×
                        </span>
                        <p className="leading-relaxed">
                          <strong className="text-white">Muted / Skip:</strong> Do <em>not</em> strum this string. In C Major, skip the 6th (thickest E) string!
                        </p>
                      </div>

                      {onPreviewChord && (
                        <button
                          type="button"
                          onClick={() => onPreviewChord('C')}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-crimson text-white text-sm font-bold transition-colors"
                        >
                          <Volume2 className="w-4 h-4" />
                          <span>Hear C Major</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 4: Try Reading Your First Chord (Em) */}
              {chordStep === 3 && (
                <div className="space-y-4">
                  <h3 className="text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-crimson" aria-hidden="true" />
                    Step 4: Read Your First Chord — E Minor (Em)
                  </h3>
                  <p className="text-sm sm:text-base text-zinc-200 leading-relaxed">
                    <strong className="text-white">E Minor</strong> is the easiest beginner chord — only{' '}
                    <strong className="text-white">2 fingers</strong> and zero muted strings!
                  </p>

                  <div className="flex flex-col sm:flex-row items-center gap-5 p-4 sm:p-5 rounded-2xl bg-white/5 border border-white/15">
                    <div className="shrink-0">
                      <ChordDiagram
                        chord={emChord}
                        size="md"
                        colorBlindMode={colorBlindMode}
                        theme={theme}
                      />
                    </div>

                    <ul className="space-y-3 text-sm sm:text-base text-zinc-200 flex-1">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-white">5th string (A), Fret 2</strong> → Press with{' '}
                          <strong className="text-emerald-300">Finger 2 (Middle)</strong>
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-white">4th string (D), Fret 2</strong> → Press with{' '}
                          <strong className="text-amber-300">Finger 3 (Ring)</strong>
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>
                          All other strings show <strong className="text-emerald-400">O</strong> → Strum all 6 strings!
                        </span>
                      </li>
                    </ul>
                  </div>

                  {onPreviewChord && (
                    <button
                      type="button"
                      onClick={() => onPreviewChord('Em')}
                      className="w-full py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-sm sm:text-base font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Volume2 className="w-5 h-5 text-crimson" />
                      <span>Tap to Hear E Minor (Em)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        {mode === 'chord-basics' && (
          <div className="px-5 sm:px-7 py-4 border-t border-white/15 flex items-center justify-between gap-3 shrink-0 bg-black/25">
            <button
              type="button"
              onClick={() => {
                if (chordStep === 0) {
                  setMode('question');
                } else {
                  setChordStep((prev) => prev - 1);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm sm:text-base font-bold text-zinc-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>{chordStep === 0 ? 'Levels' : 'Back'}</span>
            </button>

            {chordStep < CHORD_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setChordStep((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-crimson hover:bg-crimson/90 text-on-accent text-sm sm:text-base font-bold shadow-md shadow-crimson/30 transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onComplete && onComplete('new', 'start-basics-done')}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-crimson hover:bg-crimson/90 text-on-accent text-sm sm:text-base font-bold shadow-md shadow-crimson/30 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start Playing Em!</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default SkillOnboardingModal;
