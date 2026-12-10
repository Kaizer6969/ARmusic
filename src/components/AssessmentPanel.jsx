import React from 'react';
import {
  Award,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Hand,
  RotateCcw,
  X,
  Play,
  Clock,
  Target,
  ChevronRight,
  ChevronLeft,
  Video,
  Download,
  Volume2,
  ArrowDown,
  ArrowUp,
  Lock,
  Unlock,
  BookOpen,
  ClipboardCheck,
  BarChart3,
  Music,
  RefreshCw,
} from 'lucide-react';
import { FINGER_INFO, STRING_LABELS } from '../services/chordAssessment';
import ChordDiagram from './ChordDiagram';

const STEP_LABELS = [
  { id: 1, key: 'tutorial', label: '1. Tutorial' },
  { id: 2, key: 'practice', label: '2. Practice' },
  { id: 3, key: 'assessment', label: '3. Assessment' },
  { id: 4, key: 'evaluation', label: '4. Evaluation' },
  { id: 5, key: 'results', label: '5. Result' },
  { id: 6, key: 'progress', label: '6. Progress' },
];

function formatDuration(sec = 0) {
  const s = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function StepperBar({ currentStep }) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
      {STEP_LABELS.map((step) => {
        const isActive = step.id === currentStep;
        const isDone = step.id < currentStep;
        return (
          <div
            key={step.id}
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap border transition-colors ${
              isActive
                ? 'bg-crimson text-on-accent border-crimson shadow-sm'
                : isDone
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : 'bg-white/5 text-zinc-400 border-white/10'
            }`}
          >
            {step.label}
          </div>
        );
      })}
    </div>
  );
}

export function AssessmentPanel({
  stage = 'closed', // 'closed' | 'tutorial' | 'practice' | 'assessment' | 'results' | 'progress'
  onClose,
  activities = [],
  currentActivity = null,
  unlockedActivityOrder = 1,
  completedActivities = [],
  onSelectActivity,
  onStartPractice,
  onStartAssessment,
  onBackToTutorial,
  onOpenProgress,
  onPreviewChord,
  chords = [],
  activeChordId = 'G',
  onSelectChord,
  targetChord = null,
  liveEval = null,
  wrongNotice = null,
  practiceDurationSec = 0,
  practiceStrumCount = 0,
  strumLogs = [],
  beatPulse = 0,
  metronomeOn = true,
  onToggleMetronome,
  onStrumDown,
  onStrumUp,
  onRestartPattern,
  onResetFingers,
  isCameraOn = true,
  onEnableCamera,
  latestReport = null,
  attemptsHistory = [],
  onNextUnlockedActivity,
  colorBlindMode = 'standard',
  theme = 'dark',
}) {
  if (stage === 'closed') return null;

  const fingerGuideItems = [];
  if (targetChord?.strings) {
    const seen = new Set();
    targetChord.strings.forEach((s, idx) => {
      if (s.fret > 0 && s.finger && FINGER_INFO[s.finger] && !seen.has(s.finger)) {
        seen.add(s.finger);
        fingerGuideItems.push({
          finger: s.finger,
          fingerName: FINGER_INFO[s.finger].name,
          fret: s.fret,
          stringLabel: STRING_LABELS[idx] || `String ${6 - idx}`,
        });
      }
    });
    fingerGuideItems.sort((a, b) => a.finger - b.finger);
  }

  // ── STEP 1: TUTORIAL ────────────────────────────────────────────────────────
  if (stage === 'tutorial' && currentActivity) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-4 animate-fade-in">
        <div className="glass-panel w-full max-w-2xl max-h-[92dvh] overflow-y-auto border border-white/15 shadow-2xl p-5 sm:p-6 space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <StepperBar currentStep={1} />
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-crimson/20 border border-crimson/40 flex items-center justify-center text-crimson shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    Step 1: Tutorial — {currentActivity.title}
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Chord reference, finger-positioning guide, at required strumming pattern.
                  </p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Assessment"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Activity Progression Strip (Locked / Unlocked / Completed) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold uppercase tracking-wider text-zinc-400">
                Activities ({completedActivities.length}/{activities.length} Completed)
              </span>
              <button
                type="button"
                onClick={onOpenProgress}
                className="flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Step 6: Progress Monitoring</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {activities.map((act) => {
                const isLocked = act.order > unlockedActivityOrder;
                const isDone = completedActivities.includes(act.id);
                const isSelected = act.id === currentActivity.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => onSelectActivity?.(act.id)}
                    className={`p-2 rounded-xl border text-left transition-all ${
                      isLocked
                        ? 'bg-white/[0.03] border-white/10 text-zinc-500 cursor-not-allowed opacity-60'
                        : isSelected
                          ? 'bg-crimson/20 border-crimson text-white shadow-md shadow-crimson/20'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <span className="text-[10px] font-mono uppercase">Act {act.order}</span>
                      {isDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      ) : isLocked ? (
                        <Lock className="w-3.5 h-3.5 text-zinc-500" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5 text-sky-400" />
                      )}
                    </div>
                    <p className="text-xs font-bold truncate">
                      {act.title.replace(/^Activity \d+:\s*/, '')}
                    </p>
                    <p className="text-[10px] text-zinc-400 truncate">{act.bpm} BPM</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Main Tutorial Content: Chord Reference + Finger Guide + Strumming Pattern */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
            {/* Left: Chord Reference Diagram */}
            <div className="md:col-span-5 rounded-xl bg-white/5 border border-white/10 p-3 flex flex-col items-center gap-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Chord Reference
              </p>
              {targetChord && (
                <ChordDiagram
                  chord={targetChord}
                  size="sm"
                  colorBlindMode={colorBlindMode}
                  theme={theme}
                />
              )}
              {onPreviewChord && targetChord && (
                <button
                  type="button"
                  onClick={() => onPreviewChord(targetChord.id)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Listen to {targetChord.name}</span>
                </button>
              )}
            </div>

            {/* Right: Finger-Positioning Guide + Strumming Pattern */}
            <div className="md:col-span-7 space-y-3">
              {/* Finger Positioning Guide */}
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Hand className="w-3.5 h-3.5 text-emerald-400" />
                  Finger-Positioning Guide
                </p>
                <div className="space-y-1.5">
                  {fingerGuideItems.map((item) => (
                    <div
                      key={item.finger}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 text-xs"
                    >
                      <span className="w-5 h-5 rounded-full bg-emerald-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                        {item.finger}
                      </span>
                      <span className="text-zinc-200">
                        <strong className="text-white">{item.fingerName}</strong> — Fret{' '}
                        <strong className="text-emerald-300">{item.fret}</strong>, {item.stringLabel}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-300 leading-relaxed pt-0.5">
                  {currentActivity.tutorialNote}
                </p>
              </div>

              {/* Required Strumming Pattern */}
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-crimson" />
                    Required Strumming Pattern
                  </p>
                  <span className="text-[11px] font-mono text-amber-300 font-bold">
                    {currentActivity.bpm} BPM
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {currentActivity.pattern.map((dir, i) => (
                    <div
                      key={i}
                      className="flex flex-col items-center justify-center py-2 rounded-lg bg-black/35 border border-white/10"
                    >
                      <span className="text-[10px] text-zinc-400 font-mono">Beat {i + 1}</span>
                      {dir === 'down' ? (
                        <ArrowDown className="w-4 h-4 text-crimson my-0.5" />
                      ) : (
                        <ArrowUp className="w-4 h-4 text-emerald-400 my-0.5" />
                      )}
                      <span className="text-[10px] font-bold uppercase text-white">{dir}</span>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Tip: Drag the numbered fingertips onto the strings (<span className="text-emerald-400 font-semibold">Green = tama</span>,{' '}
                  <span className="text-red-400 font-semibold">Red = mali + ibang music</span>).
                </p>
              </div>
            </div>
          </div>

          {/* Camera note if off */}
          {!isCameraOn && (
            <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs">
              <div className="flex items-center gap-2">
                <Video className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Camera is off — you can drag fingertips &amp; strum with mouse/touch/keyboard, or enable camera.</span>
              </div>
              {onEnableCamera && (
                <button
                  type="button"
                  onClick={onEnableCamera}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 text-black font-bold text-[11px] shrink-0 hover:bg-amber-400"
                >
                  Enable
                </button>
              )}
            </div>
          )}

          {/* Footer CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-zinc-300"
            >
              Exit
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onStartAssessment}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition-colors"
              >
                Skip to Step 3: Assessment
              </button>
              <button
                type="button"
                onClick={onStartPractice}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-crimson hover:bg-crimson/90 text-on-accent font-bold text-xs sm:text-sm shadow-lg shadow-crimson/40 transition-all"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Proceed to Step 2: Guided Practice</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── STEP 2 (GUIDED PRACTICE) & STEP 3 (ASSESSMENT) LIVE HUD ─────────────────
  if ((stage === 'practice' || stage === 'assessment') && currentActivity) {
    const isPractice = stage === 'practice';
    const accuracy = liveEval?.overallAccuracy ?? 0;
    const isFingerCorrect = Boolean(liveEval?.isChordCorrect);
    const isChordSelectedRight = activeChordId === currentActivity.chordId;
    const isFullyReady = isFingerCorrect && isChordSelectedRight;
    const fingerResults = liveEval?.fingerResults || [];
    const quickChords = chords.filter((c) => ['G', 'Em', 'C', 'D', 'Am', 'E', 'A'].includes(c.id));

    return (
      <>
        {/* Top Center Live Header (Step 2 Practice OR Step 3 Assessment) */}
        <div className="fixed top-2.5 left-1/2 -translate-x-1/2 z-40 w-[min(calc(100vw-1rem),36rem)] pointer-events-auto">
          <div className="glass-panel border border-white/15 shadow-2xl px-3.5 py-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border shrink-0 ${
                    isPractice
                      ? 'bg-sky-500/20 border-sky-400/45 text-sky-300'
                      : 'bg-crimson/25 border-crimson/45 text-crimson'
                  }`}
                >
                  {isPractice ? <Play className="w-3 h-3" /> : <ClipboardCheck className="w-3 h-3" />}
                  {isPractice ? 'Step 2: Guided Practice' : 'Step 3: Assessment'}
                </span>
                <h2 className="text-sm sm:text-base font-black text-white truncate">
                  {currentActivity.title}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isPractice ? (
                  <>
                    <span className="text-[11px] font-mono text-zinc-300 flex items-center gap-1 px-1.5">
                      <Clock className="w-3 h-3 text-sky-400" />
                      {formatDuration(practiceDurationSec)}
                    </span>
                    <button
                      type="button"
                      onClick={onBackToTutorial}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-zinc-200"
                    >
                      <ChevronLeft className="w-3 h-3" />
                      <span>Tutorial</span>
                    </button>
                    <button
                      type="button"
                      onClick={onStartAssessment}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-crimson hover:bg-crimson/90 text-on-accent text-[11px] font-bold shadow-md shadow-crimson/30"
                    >
                      <span>Start Step 3</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onToggleMetronome}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                        metronomeOn
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : 'bg-white/5 border-white/15 text-zinc-400'
                      }`}
                    >
                      Beat: {metronomeOn ? `${currentActivity.bpm} BPM` : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={onRestartPattern}
                      title="Restart strumming sequence"
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-zinc-200"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Retry</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  title="Exit"
                  className="p-1 rounded-lg bg-white/5 hover:bg-red-500/25 border border-white/15 text-zinc-300 hover:text-red-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Chord Selection Row (Evaluated in Step 4: "Kung tama ang selected chord") */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[10px] font-bold uppercase text-zinc-400 mr-1">
                  Chord:
                </span>
                {quickChords.map((c) => {
                  const selected = c.id === activeChordId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectChord?.(c.id)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold border transition-colors ${
                        selected
                          ? c.id === currentActivity.chordId
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : 'bg-red-500/25 border-red-400 text-red-200'
                          : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {c.id}
                    </button>
                  );
                })}
              </div>
              {isPractice && (
                <span className="text-[11px] text-zinc-400">
                  Practice Strums: <strong className="text-white">{practiceStrumCount}</strong>
                </span>
              )}
            </div>

            {/* Step 3 Required Strumming Sequence & Timing Tracker */}
            {!isPractice && (
              <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                {currentActivity.pattern.map((expectedDir, idx) => {
                  const log = strumLogs[idx];
                  const isNext = idx === strumLogs.length;
                  const isPulsing = isNext && beatPulse === idx;
                  const stepOk =
                    log &&
                    log.direction === expectedDir &&
                    log.selectedChordId === currentActivity.chordId &&
                    log.fingerPlacementCorrect;

                  return (
                    <div
                      key={idx}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border text-xs font-bold transition-all ${
                        log
                          ? stepOk
                            ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                            : 'bg-red-500/25 border-red-400 text-red-200'
                          : isNext
                            ? isPulsing
                              ? 'bg-crimson/35 border-crimson text-white scale-[1.03]'
                              : 'bg-white/15 border-white/40 text-white'
                            : 'bg-white/5 border-white/10 text-zinc-400'
                      }`}
                    >
                      <span className="text-[10px] font-mono opacity-75">{idx + 1}</span>
                      {expectedDir === 'down' ? (
                        <ArrowDown className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUp className="w-3.5 h-3.5" />
                      )}
                      <span className="uppercase text-[10px]">{expectedDir}</span>
                      {log &&
                        (stepOk ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-red-400" />
                        ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Wrong Position / Wrong Direction Warning Banner */}
        {wrongNotice && (
          <div className="fixed top-36 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
            <div className="px-4 py-2 rounded-full bg-red-600/95 text-white font-bold text-xs sm:text-sm shadow-2xl shadow-red-600/40 flex items-center gap-2 border border-red-300/40">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>{wrongNotice}</span>
            </div>
          </div>
        )}

        {/* Bottom-Left Live Finger Placement & Down/Up Strum Controls */}
        <div className="fixed bottom-3 left-2 sm:left-4 z-40 w-[min(calc(100vw-1rem),22rem)] pointer-events-auto">
          <div className="glass-panel border border-white/15 shadow-2xl p-3 space-y-2">
            {/* Status */}
            <div
              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                isFullyReady
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                  : !isChordSelectedRight
                    ? 'bg-red-500/15 border-red-400/40 text-red-200'
                    : liveEval?.hasWrongPlacedFinger
                      ? 'bg-red-500/15 border-red-400/40 text-red-200'
                      : 'bg-white/5 border-white/15 text-zinc-300'
              }`}
            >
              <Hand className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {!isChordSelectedRight
                  ? `Select ${currentActivity.chordId} chord first!`
                  : liveEval?.handPlacement?.message || 'Drag numbered fingertips onto the strings'}
              </span>
            </div>

            {/* Per-Finger Green/Red Checklist */}
            <div className="space-y-1">
              {fingerResults.map((fr) => {
                const isOk = fr.status === 'correct';
                const isWrongPlaced = Boolean(fr.placed && !isOk);
                return (
                  <div
                    key={fr.finger}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                      isOk
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                        : isWrongPlaced
                          ? 'bg-red-500/15 border-red-400/40 text-red-100'
                          : 'bg-white/5 border-white/10 text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-[10px] shrink-0 ${
                          isOk
                            ? 'bg-emerald-500 text-white'
                            : isWrongPlaced
                              ? 'bg-red-500 text-white'
                              : 'bg-slate-600 text-white'
                        }`}
                      >
                        {fr.finger}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold leading-tight truncate">
                          {fr.fingerName} • Fret {fr.fret}, {fr.stringLabel}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      {isOk ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : isWrongPlaced ? (
                        <XCircle className="w-4 h-4 text-red-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-zinc-400" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Down / Up Strum Controls + Reset Fingers */}
            <div className="grid grid-cols-3 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={onStrumDown}
                className={`flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
                  isFullyReady
                    ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-black'
                    : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Down</span>
              </button>
              <button
                type="button"
                onClick={onStrumUp}
                className={`flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg text-xs font-bold border transition-colors ${
                  isFullyReady
                    ? 'bg-sky-400 hover:bg-sky-300 border-sky-200 text-black'
                    : 'bg-white/10 hover:bg-white/15 border-white/15 text-white'
                }`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Up</span>
              </button>
              <button
                type="button"
                onClick={onResetFingers}
                title="Reset dragged fingertips"
                className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-xs font-semibold text-zinc-300 hover:text-white"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="flex items-center justify-between text-[10px] text-zinc-400">
              <span>Placement Accuracy: <strong className="text-white">{accuracy}%</strong></span>
              <span>Swipe strings ↓/↑ or use keys ↓/↑</span>
            </div>
          </div>
        </div>

        {/* Bottom-Right Reference Chord Diagram */}
        {targetChord && (
          <div className="hidden md:block fixed bottom-3 right-4 z-40 pointer-events-auto">
            <ChordDiagram
              chord={targetChord}
              size="sm"
              colorBlindMode={colorBlindMode}
              theme={theme}
            />
          </div>
        )}
      </>
    );
  }

  // ── STEP 4 (SYSTEM EVALUATION) & STEP 5 (RESULT AND FEEDBACK) ───────────────
  if (stage === 'results' && latestReport) {
    const passed = Boolean(latestReport.passed);
    const hasNextActivity = activities.some(
      (a) => a.order === (latestReport.activityOrder || 1) + 1
    );

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-fade-in">
        <div className="glass-panel w-full max-w-xl max-h-[92dvh] overflow-y-auto border border-white/15 shadow-2xl p-5 sm:p-6 space-y-4">
          <StepperBar currentStep={5} />

          {/* Step 5 Verdict Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase border ${
                  passed
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-red-500/20 border-red-400/50 text-red-300'
                }`}
              >
                {passed ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {passed ? 'PASS — Activity Completed!' : 'FAIL — Retake Required'}
              </span>
              <h2 className="text-xl font-black text-white tracking-tight">
                {latestReport.activityTitle}
              </h2>
              <p className="text-xs text-zinc-400">
                Attempt #{latestReport.attemptNumber || 1} • Practice: {formatDuration(latestReport.practiceDurationSec)} •{' '}
                {formatDateTime(latestReport.date)}
              </p>
            </div>
            <div className="text-right">
              <p className={`text-3xl sm:text-4xl font-black leading-none ${passed ? 'text-emerald-400' : 'text-red-400'}`}>
                {latestReport.overallScore}%
              </p>
              <p className="text-[10px] font-mono uppercase text-zinc-400 mt-1">Score</p>
            </div>
          </div>

          {/* Step 5 Feedback Banner */}
          <div
            className={`rounded-xl p-3.5 text-xs sm:text-sm leading-relaxed border ${
              passed
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-100'
                : 'bg-red-500/10 border-red-400/30 text-red-100'
            }`}
          >
            {latestReport.feedback}
            {passed && hasNextActivity && (
              <p className="mt-1.5 font-bold text-emerald-300 flex items-center gap-1.5">
                <Unlock className="w-4 h-4" />
                Next activity is now UNLOCKED!
              </p>
            )}
          </div>

          {/* Step 4: System Evaluation Breakdown */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Step 4: System Evaluation Breakdown
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                latestReport.checks?.chord,
                latestReport.checks?.direction,
                latestReport.checks?.sequenceTiming,
              ]
                .filter(Boolean)
                .map((chk, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3 border ${
                      chk.passed
                        ? 'bg-emerald-500/10 border-emerald-400/35'
                        : 'bg-red-500/10 border-red-400/35'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      {chk.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400" />
                      )}
                      <span className={`font-mono font-bold text-xs ${chk.passed ? 'text-emerald-300' : 'text-red-300'}`}>
                        {chk.score}%
                      </span>
                    </div>
                    <p className="text-xs font-bold text-white leading-snug">{chk.label}</p>
                  </div>
                ))}
            </div>
          </div>

          {/* Identified Errors (if any) */}
          {latestReport.errors?.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-red-300">
                Identified Errors ({latestReport.errors.length})
              </p>
              <div className="max-h-36 overflow-y-auto space-y-1 rounded-xl bg-black/40 border border-red-400/25 p-2.5">
                {latestReport.errors.map((err, i) => (
                  <p key={i} className="text-[11px] text-red-200 flex items-start gap-1.5">
                    <span className="text-red-400 font-bold">•</span>
                    <span>{err}</span>
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenProgress}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-200 text-xs font-bold transition-colors"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Step 6: Progress</span>
            </button>

            <div className="flex items-center gap-2">
              {!passed && (
                <button
                  type="button"
                  onClick={onStartPractice}
                  className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-zinc-200"
                >
                  Practice Again
                </button>
              )}
              <button
                type="button"
                onClick={onStartAssessment}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors ${
                  passed
                    ? 'bg-white/10 hover:bg-white/15 border border-white/15 text-white'
                    : 'bg-crimson hover:bg-crimson/90 text-on-accent shadow-lg shadow-crimson/40'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{passed ? 'Retake' : 'Repeat Assessment'}</span>
              </button>
              {passed && (
                <button
                  type="button"
                  onClick={onNextUnlockedActivity}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black shadow-lg shadow-emerald-500/30 transition-colors"
                >
                  <span>{hasNextActivity ? 'Next Activity' : 'View Progress'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── STEP 6: PROGRESS MONITORING ─────────────────────────────────────────────
  if (stage === 'progress') {
    const totalPracticeSec = attemptsHistory.reduce(
      (sum, a) => sum + (a.practiceDurationSec || 0),
      0
    );

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 animate-fade-in">
        <div className="glass-panel w-full max-w-2xl max-h-[92dvh] overflow-y-auto border border-white/15 shadow-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <StepperBar currentStep={6} />
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300 shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    Step 6: Progress Monitoring
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Recorded assessment attempts, identified errors, completion status, practice duration, at date &amp; time.
                  </p>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Progress Monitoring"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
              <Target className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-base font-black text-white">
                {completedActivities.length}/{activities.length}
              </p>
              <p className="text-[10px] text-zinc-400">Activities Completed</p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
              <Award className="w-4 h-4 text-crimson mx-auto mb-1" />
              <p className="text-base font-black text-white">{attemptsHistory.length}</p>
              <p className="text-[10px] text-zinc-400">Total Attempts</p>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-center">
              <Clock className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <p className="text-base font-black text-white">{formatDuration(totalPracticeSec)}</p>
              <p className="text-[10px] text-zinc-400">Total Practice Time</p>
            </div>
          </div>

          {/* Attempts Log */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Recorded Activity Attempts
            </p>
            {attemptsHistory.length === 0 ? (
              <div className="rounded-xl bg-white/5 border border-white/10 p-6 text-center text-xs text-zinc-400">
                No assessment attempts recorded yet. Complete Step 3 Assessment to see your progress here!
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {attemptsHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-white/5 border border-white/10 p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        {item.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                        )}
                        <span className="font-bold text-white">
                          {item.activityTitle} (Attempt #{item.attemptNumber || 1})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            item.passed
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-red-500/20 text-red-300'
                          }`}
                        >
                          {item.status || (item.passed ? 'Passed' : 'Failed')} • {item.overallScore}%
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-400">
                      <span>Practice Duration: <strong className="text-zinc-200">{formatDuration(item.practiceDurationSec)}</strong></span>
                      <span>Date &amp; Time: <strong className="text-zinc-200">{formatDateTime(item.date)}</strong></span>
                    </div>

                    {item.errors?.length > 0 ? (
                      <div className="rounded-lg bg-red-500/10 border border-red-400/20 px-2.5 py-1.5 space-y-0.5">
                        <p className="text-[10px] font-bold uppercase text-red-300">
                          Identified Errors ({item.errors.length}):
                        </p>
                        {item.errors.slice(0, 4).map((e, i) => (
                          <p key={i} className="text-[10px] text-red-200">• {e}</p>
                        ))}
                        {item.errors.length > 4 && (
                          <p className="text-[10px] text-red-300/80">
                            +{item.errors.length - 4} more error(s)
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-[10px] text-emerald-300/90">
                        No errors identified — clean chord &amp; strumming execution!
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onBackToTutorial}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Back to Step 1: Tutorial</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    const payload = {
                      app: 'ARmonize – 6-Step Progress Monitoring Log',
                      exportedAt: new Date().toISOString(),
                      completedActivities,
                      unlockedActivityOrder,
                      attempts: attemptsHistory,
                    };
                    const blob = new Blob([JSON.stringify(payload, null, 2)], {
                      type: 'application/json',
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `armonize-progress-monitoring-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                  } catch (err) {
                    console.warn('Export failed:', err);
                  }
                }}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-zinc-200 hover:text-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Log (JSON)</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-crimson hover:bg-crimson/90 text-on-accent text-xs font-bold shadow-lg shadow-crimson/40"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export default AssessmentPanel;
