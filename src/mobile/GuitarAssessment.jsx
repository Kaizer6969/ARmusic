import React, { useState, useRef } from 'react';
import {
  BookOpen,
  Play,
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Lock,
  RotateCcw,
  Clock,
  ArrowRight,
  ArrowLeft,
  Zap,
  History,
} from 'lucide-react';
import { getChordById } from '../data/chords';
import ChordDiagram from '../components/ChordDiagram';
import { ACTIVE_AR_ASSESSMENT_KEY } from './ARAssessmentHUD';

const ASSESSMENT_STORAGE_KEY = 'armonize_mobile_assessment_v2';

const ASSESSMENT_ACTIVITIES = [
  {
    id: 'act-g-major',
    level: 'Beginner',
    title: 'G Major Groove',
    chordId: 'G',
    chordName: 'G Major',
    distractors: ['G', 'C', 'D', 'Em'],
    pattern: ['D', 'U', 'D', 'U'],
    patternLabel: 'D - U - D - U',
    tutorialNote:
      'Place your middle finger on the 3rd fret of Low E, index on 2nd fret of A, and ring finger on 3rd fret of High E. Alternate smooth Down (↓) and Up (↑) strums.',
  },
  {
    id: 'act-c-major',
    level: 'Intermediate',
    title: 'C Major Rhythm',
    chordId: 'C',
    chordName: 'C Major',
    distractors: ['C', 'G', 'Am', 'D'],
    pattern: ['D', 'D', 'U', 'D'],
    patternLabel: 'D - D - U - D',
    tutorialNote:
      'Curl your fingers cleanly on frets 1, 2, and 3 while muting the Low E string. Follow the Down-Down-Up-Down pattern.',
  },
  {
    id: 'act-d-major',
    level: 'Advanced',
    title: 'D Major Precision',
    chordId: 'D',
    chordName: 'D Major',
    distractors: ['D', 'Em', 'C', 'G'],
    pattern: ['D', 'U', 'D', 'D'],
    patternLabel: 'D - U - D - D',
    tutorialNote:
      'Form a compact triangle on the top 3 strings and strum only the top 4 strings. Execute Down-Up-Down-Down with steady timing.',
  },
];

function loadAssessmentState() {
  try {
    const raw = localStorage.getItem(ASSESSMENT_STORAGE_KEY);
    if (!raw) return { unlockedIds: ['act-g-major'], completedIds: [], logs: [] };
    const parsed = JSON.parse(raw);
    return {
      unlockedIds: Array.isArray(parsed?.unlockedIds) && parsed.unlockedIds.length > 0
        ? parsed.unlockedIds
        : ['act-g-major'],
      completedIds: Array.isArray(parsed?.completedIds) ? parsed.completedIds : [],
      logs: Array.isArray(parsed?.logs) ? parsed.logs : [],
    };
  } catch {
    return { unlockedIds: ['act-g-major'], completedIds: [], logs: [] };
  }
}

export function GuitarAssessment({
  onStrumChord,
  onLaunchARAssessment,
  cbMode = 'standard',
  themeMode = 'dark',
  cardSurface,
  subSurface,
}) {
  const [store, setStore] = useState(loadAssessmentState);
  const [activeId, setActiveId] = useState(null);
  const [step, setStep] = useState(1); // 1: Tutorial, 2: Guided Practice, 3: Assessment, 5: Result
  const [showLogs, setShowLogs] = useState(false);

  // Practice & Assessment interactive state
  const [selectedChord, setSelectedChord] = useState('G');
  const [practiceStrums, setPracticeStrums] = useState(0);
  const [recordedStrums, setRecordedStrums] = useState([]); // { dir: 'D'|'U', time: number }[]
  const [evalResult, setEvalResult] = useState(null); // { passed, errors[], durationSec }
  const practiceStartRef = useRef(Date.now());

  const persistStore = (updater) => {
    setStore((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(ASSESSMENT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const activeActivity =
    ASSESSMENT_ACTIVITIES.find((a) => a.id === activeId) || null;

  const openActivity = (act) => {
    setActiveId(act.id);
    setStep(1);
    setSelectedChord(act.chordId);
    setPracticeStrums(0);
    setRecordedStrums([]);
    setEvalResult(null);
    practiceStartRef.current = Date.now();
  };

  // Step 4: System Evaluation
  const evaluateAssessment = (finalStrums, act) => {
    const errors = [];

    // 1. Selected Chord check
    if (selectedChord !== act.chordId) {
      errors.push(`Wrong chord selected (${selectedChord} instead of ${act.chordId}).`);
    }

    // 2. Strumming direction & sequence check
    act.pattern.forEach((expectedDir, idx) => {
      const actual = finalStrums[idx]?.dir;
      if (actual !== expectedDir) {
        errors.push(
          `Beat ${idx + 1}: expected ${expectedDir === 'D' ? 'Down (↓)' : 'Up (↑)'}, got ${
            actual === 'D' ? 'Down (↓)' : 'Up (↑)'
          }.`
        );
      }
    });

    // 3. Timing check (intervals between strums should be steady: 180ms - 2500ms)
    for (let i = 1; i < finalStrums.length; i++) {
      const dt = finalStrums[i].time - finalStrums[i - 1].time;
      if (dt < 180) {
        errors.push(`Timing too rushed between beat ${i} and ${i + 1}.`);
        break;
      }
      if (dt > 2500) {
        errors.push(`Timing pause too long between beat ${i} and ${i + 1}.`);
        break;
      }
    }

    const passed = errors.length === 0;
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - practiceStartRef.current) / 1000)
    );

    const logEntry = {
      id: `${act.id}-${Date.now()}`,
      activityId: act.id,
      title: act.title,
      level: act.level,
      status: passed ? 'Pass' : 'Fail',
      errors,
      durationSec,
      timestamp: new Date().toLocaleString(),
    };

    persistStore((prev) => {
      const actIdx = ASSESSMENT_ACTIVITIES.findIndex((a) => a.id === act.id);
      const nextAct = ASSESSMENT_ACTIVITIES[actIdx + 1];
      const nextUnlocked =
        passed && nextAct && !prev.unlockedIds.includes(nextAct.id)
          ? [...prev.unlockedIds, nextAct.id]
          : prev.unlockedIds;
      const nextCompleted =
        passed && !prev.completedIds.includes(act.id)
          ? [...prev.completedIds, act.id]
          : prev.completedIds;

      return {
        unlockedIds: nextUnlocked,
        completedIds: nextCompleted,
        logs: [logEntry, ...prev.logs].slice(0, 20),
      };
    });

    setEvalResult({ passed, errors, durationSec });
    setStep(5);
  };

  const handleAssessmentStrum = (dir) => {
    if (!activeActivity) return;
    onStrumChord(selectedChord, dir === 'D' ? 'down' : 'up', 'alt-strum');
    const next = [...recordedStrums, { dir, time: Date.now() }];
    setRecordedStrums(next);

    if (next.length >= activeActivity.pattern.length) {
      evaluateAssessment(next, activeActivity);
    }
  };

  // ── Activity List & Step 6: Progress Monitoring Log ──
  if (!activeActivity) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-mono text-slate-600 dark:text-zinc-400">
            Completed: {store.completedIds.length}/{ASSESSMENT_ACTIVITIES.length}
          </div>
          <button
            type="button"
            onClick={() => setShowLogs((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 ${subSurface} text-slate-900 dark:text-white`}
          >
            <History className="w-3.5 h-3.5 text-crimson" />
            <span>{showLogs ? 'Activities' : `Progress Log (${store.logs.length})`}</span>
          </button>
        </div>

        {showLogs ? (
          <div className="space-y-2">
            {store.logs.length === 0 ? (
              <div className={`${cardSurface} p-5 text-center text-xs text-slate-500 dark:text-zinc-400`}>
                No assessment attempts yet. Start Level 1 (Beginner) to record your progress.
              </div>
            ) : (
              store.logs.map((log) => (
                <div key={log.id} className={`${cardSurface} p-3.5 space-y-1.5`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                      {log.level} &bull; {log.title}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${
                        log.status === 'Pass'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 dark:text-zinc-400 flex items-center gap-3">
                    <span>Duration: {log.durationSec}s</span>
                    <span>{log.timestamp}</span>
                  </div>
                  {log.errors.length > 0 && (
                    <div className="text-[11px] text-rose-400 pt-0.5">
                      {log.errors[0]}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className={`${cardSurface} p-3.5`}>
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                What is your guitar skill level?
              </div>
              <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5">
                Select Beginner, Intermediate, or Advanced to start your AR assessment.
              </p>
            </div>

            {ASSESSMENT_ACTIVITIES.map((act) => {
              const completed = store.completedIds.includes(act.id);
              return (
                <div
                  key={act.id}
                  className={`${cardSurface} p-4 flex items-center justify-between gap-3`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-full bg-crimson/15 text-crimson">
                        {act.level}
                      </span>
                      {completed && (
                        <span className="text-[10px] font-mono text-emerald-500 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Passed
                        </span>
                      )}
                    </div>
                    <div className="font-display text-sm font-bold text-slate-900 dark:text-white mt-1">
                      {act.title}
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 dark:text-zinc-400">
                      Pattern: {act.patternLabel}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openActivity(act)}
                    className="px-3.5 py-2 rounded-xl bg-crimson text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-md shadow-crimson/30"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{completed ? 'Retry' : 'Select'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const targetChordObj = getChordById(activeActivity.chordId);

  return (
    <div className={`${cardSurface} p-4 space-y-4`}>
      {/* Top Step Header */}
      <div className="flex items-center justify-between text-xs font-mono">
        <button
          type="button"
          onClick={() => setActiveId(null)}
          className="flex items-center gap-1 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{activeActivity.level}</span>
        </button>
        <span className="text-crimson font-bold">
          {step === 1 && 'Step 1: Tutorial'}
          {step === 2 && 'Step 2: Guided Practice'}
          {step === 3 && 'Step 3: Assessment'}
          {step === 5 && 'Step 5: Result'}
        </span>
      </div>

      {/* ── STEP 1: TUTORIAL ── */}
      {step === 1 && (
        <div className="space-y-3.5">
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-display font-bold text-sm">
            <BookOpen className="w-4 h-4 text-crimson" />
            <span>{activeActivity.chordName} Reference &amp; Guide</span>
          </div>

          <div className="flex justify-center">
            <ChordDiagram
              chord={targetChordObj}
              size="sm"
              colorBlindMode={cbMode}
              theme={themeMode}
              className="!bg-transparent !border-0 !shadow-none !p-0"
            />
          </div>

          <div className={`rounded-xl p-3 text-xs space-y-1.5 ${subSurface}`}>
            <div className="font-mono font-bold text-crimson">
              Required Pattern: {activeActivity.patternLabel}
            </div>
            <p className="text-slate-600 dark:text-zinc-400 leading-relaxed">
              {activeActivity.tutorialNote}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              practiceStartRef.current = Date.now();
              setStep(2);
            }}
            className="w-full py-2.5 rounded-xl bg-crimson text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-crimson/30"
          >
            <span>Proceed to Guided Practice</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── STEP 2: GUIDED PRACTICE ── */}
      {step === 2 && (
        <div className="space-y-3.5">
          <div className="text-xs text-slate-600 dark:text-zinc-400">
            Practice <span className="font-bold text-slate-900 dark:text-white">{activeActivity.chordName}</span>{' '}
            and the <span className="font-mono font-bold text-crimson">{activeActivity.patternLabel}</span>{' '}
            pattern as many times as you need ({practiceStrums} strums).
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPracticeStrums((c) => c + 1);
                onStrumChord(activeActivity.chordId, 'down', 'downstroke');
              }}
              className="py-3 rounded-xl bg-crimson text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-crimson/30 active:scale-95 transition-transform"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Strum Down (↓)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPracticeStrums((c) => c + 1);
                onStrumChord(activeActivity.chordId, 'up', 'upstroke');
              }}
              className={`py-3 rounded-xl text-xs font-bold active:scale-95 transition-transform ${subSurface} text-slate-900 dark:text-white`}
            >
              Strum Up (↑)
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              try {
                sessionStorage.setItem('armonize_mobile_dashboard_open', '1');
                sessionStorage.setItem(
                  ACTIVE_AR_ASSESSMENT_KEY,
                  JSON.stringify({
                    id: activeActivity.id,
                    level: activeActivity.level,
                    title: activeActivity.title,
                    chordId: activeActivity.chordId,
                    chordName: activeActivity.chordName,
                    pattern: activeActivity.pattern,
                    patternLabel: activeActivity.patternLabel,
                  })
                );
              } catch {
                /* ignore */
              }
              if (typeof onLaunchARAssessment === 'function') {
                onLaunchARAssessment(activeActivity);
              } else {
                const buttons = Array.from(
                  document.querySelectorAll('nav[aria-label="Primary Navigation"] button')
                );
                const launchBtn = buttons.find((btn) =>
                  /launch\s*ar/i.test(btn.textContent || '')
                );
                if (launchBtn) {
                  launchBtn.click();
                } else {
                  setSelectedChord(activeActivity.distractors[0]);
                  setRecordedStrums([]);
                  setStep(3);
                }
              }
            }}
            className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>Start Assessment in AR</span>
          </button>
        </div>
      )}

      {/* ── STEP 3: ASSESSMENT ── */}
      {step === 3 && (
        <div className="space-y-4">
          <div className={`rounded-xl p-3 text-xs space-y-1 ${subSurface}`}>
            <div className="font-bold text-slate-900 dark:text-white">
              Task: Select <span className="text-crimson">{activeActivity.chordName}</span> and strum{' '}
              <span className="font-mono text-crimson">{activeActivity.patternLabel}</span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-zinc-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              <span>Keep a steady rhythm between beats.</span>
            </div>
          </div>

          {/* Chord Selection */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              1. Select Chord
            </div>
            <div className="grid grid-cols-4 gap-2">
              {activeActivity.distractors.map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setSelectedChord(cid)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                    selectedChord === cid
                      ? 'bg-crimson border-crimson text-white'
                      : `${subSurface} text-slate-900 dark:text-white`
                  }`}
                >
                  {cid}
                </button>
              ))}
            </div>
          </div>

          {/* Pattern Progress */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-mono uppercase text-slate-500 dark:text-zinc-400">
              2. Execute Pattern ({recordedStrums.length}/{activeActivity.pattern.length})
            </div>
            <div className="grid grid-cols-4 gap-2">
              {activeActivity.pattern.map((dir, idx) => {
                const done = recordedStrums[idx];
                return (
                  <div
                    key={idx}
                    className={`py-2 rounded-xl text-center text-xs font-mono font-bold border ${
                      done
                        ? 'bg-crimson/20 border-crimson text-crimson'
                        : `${subSurface} text-slate-400 dark:text-zinc-500`
                    }`}
                  >
                    {dir === 'D' ? '↓ D' : '↑ U'}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleAssessmentStrum('D')}
              className="py-3 rounded-xl bg-crimson text-white text-xs font-bold active:scale-95 transition-transform"
            >
              Strum Down (↓)
            </button>
            <button
              type="button"
              onClick={() => handleAssessmentStrum('U')}
              className={`py-3 rounded-xl text-xs font-bold active:scale-95 transition-transform ${subSurface} text-slate-900 dark:text-white`}
            >
              Strum Up (↑)
            </button>
          </div>
        </div>
      )}

      {/* ── STEP 5: RESULT & FEEDBACK ── */}
      {step === 5 && evalResult && (
        <div className="space-y-4 text-center py-2">
          <div
            className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
              evalResult.passed
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'bg-rose-500/20 text-rose-400'
            }`}
          >
            {evalResult.passed ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : (
              <XCircle className="w-6 h-6" />
            )}
          </div>

          <div>
            <div
              className={`font-display text-lg font-bold ${
                evalResult.passed ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {evalResult.passed ? 'Pass — Activity Unlocked!' : 'Fail — Try Again'}
            </div>
            <div className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 mt-0.5">
              Duration: {evalResult.durationSec}s &bull; Logged to Progress Monitoring
            </div>
          </div>

          {!evalResult.passed && evalResult.errors.length > 0 && (
            <div className={`rounded-xl p-3 text-left text-xs space-y-1 ${subSurface}`}>
              {evalResult.errors.map((err, i) => (
                <div key={i} className="text-rose-400">
                  &bull; {err}
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 justify-center">
            <button
              type="button"
              onClick={() => setActiveId(null)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold ${subSurface} text-slate-900 dark:text-white`}
            >
              Back to Levels
            </button>
            <button
              type="button"
              onClick={() => {
                setRecordedStrums([]);
                setEvalResult(null);
                setStep(3);
              }}
              className="px-4 py-2.5 rounded-xl bg-crimson text-white text-xs font-bold flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Assessment</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default GuitarAssessment;
