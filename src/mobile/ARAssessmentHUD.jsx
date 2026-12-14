import React, { useState, useEffect, useRef } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  X,
} from 'lucide-react';
import audioEngine from '../services/audioEngine';

export const ACTIVE_AR_ASSESSMENT_KEY = 'armonize_active_ar_assessment';
const ASSESSMENT_STORAGE_KEY = 'armonize_mobile_assessment_v2';

const NEXT_ACTIVITY_MAP = {
  'act-g-major': 'act-c-major',
  'act-c-major': 'act-d-major',
};

function saveAssessmentLog(task, passed, errors, durationSec) {
  try {
    const raw = localStorage.getItem(ASSESSMENT_STORAGE_KEY);
    const prev = raw
      ? JSON.parse(raw)
      : { unlockedIds: ['act-g-major'], completedIds: [], logs: [] };

    const nextAct = NEXT_ACTIVITY_MAP[task.id];
    const unlockedIds =
      passed && nextAct && !(prev.unlockedIds || []).includes(nextAct)
        ? [...(prev.unlockedIds || ['act-g-major']), nextAct]
        : prev.unlockedIds || ['act-g-major'];

    const completedIds =
      passed && !(prev.completedIds || []).includes(task.id)
        ? [...(prev.completedIds || []), task.id]
        : prev.completedIds || [];

    const logEntry = {
      id: `${task.id}-${Date.now()}`,
      activityId: task.id,
      title: task.title,
      level: task.level,
      status: passed ? 'Pass' : 'Fail',
      errors,
      durationSec,
      timestamp: new Date().toLocaleString(),
    };

    localStorage.setItem(
      ASSESSMENT_STORAGE_KEY,
      JSON.stringify({
        unlockedIds,
        completedIds,
        logs: [logEntry, ...(prev.logs || [])].slice(0, 20),
      })
    );
  } catch {
    /* ignore storage errors */
  }
}

export function ARAssessmentHUD() {
  const [task, setTask] = useState(() => {
    try {
      const raw = sessionStorage.getItem(ACTIVE_AR_ASSESSMENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [recordedStrums, setRecordedStrums] = useState([]);
  const [result, setResult] = useState(null);
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    if (!task || result) return undefined;

    const origPlayStrum = audioEngine.playStrum.bind(audioEngine);
    audioEngine.playStrum = (notes, direction = 'down', velocity = 0.8, strumDelay = null) => {
      origPlayStrum(notes, direction, velocity, strumDelay);

      const dirCode = direction === 'up' ? 'U' : 'D';
      setRecordedStrums((prev) => {
        if (prev.length >= task.pattern.length) return prev;
        const next = [...prev, { dir: dirCode, time: Date.now() }];

        if (next.length === task.pattern.length) {
          const errors = [];
          task.pattern.forEach((expected, idx) => {
            if (next[idx]?.dir !== expected) {
              errors.push(
                `Beat ${idx + 1}: expected ${expected === 'D' ? 'Down (↓)' : 'Up (↑)'}, got ${
                  next[idx]?.dir === 'D' ? 'Down (↓)' : 'Up (↑)'
                }.`
              );
            }
          });
          for (let i = 1; i < next.length; i++) {
            const dt = next[i].time - next[i - 1].time;
            if (dt < 180) {
              errors.push(`Timing too rushed between beat ${i} and ${i + 1}.`);
              break;
            }
            if (dt > 2800) {
              errors.push(`Timing pause too long between beat ${i} and ${i + 1}.`);
              break;
            }
          }

          const passed = errors.length === 0;
          const durationSec = Math.max(
            1,
            Math.round((Date.now() - startTimeRef.current) / 1000)
          );
          saveAssessmentLog(task, passed, errors, durationSec);
          setResult({ passed, errors, durationSec });
        }
        return next;
      });
    };

    return () => {
      audioEngine.playStrum = origPlayStrum;
    };
  }, [task, result]);

  if (!task) return null;

  const closeHUD = () => {
    try {
      sessionStorage.removeItem(ACTIVE_AR_ASSESSMENT_KEY);
    } catch {
      /* ignore */
    }
    setTask(null);
  };

  return (
    <div className="fixed bottom-24 left-3 z-40 max-w-xs w-[calc(100vw-1.5rem)] sm:w-80 pointer-events-auto">
      <div className="glass-panel p-3.5 border border-crimson/50 bg-black/85 shadow-2xl space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-white">
            <ClipboardCheck className="w-4 h-4 text-crimson shrink-0" />
            <span>
              AR Assessment: {task.chordName}
            </span>
          </div>
          <button
            type="button"
            onClick={closeHUD}
            aria-label="Close AR Assessment"
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {!result ? (
          <>
            <p className="text-[11px] text-zinc-300">
              Select <span className="text-crimson font-bold">{task.chordId}</span> and strum{' '}
              <span className="font-mono text-white font-bold">{task.patternLabel}</span> in AR:
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {task.pattern.map((dir, idx) => {
                const done = recordedStrums[idx];
                const ok = done && done.dir === dir;
                return (
                  <div
                    key={idx}
                    className={`py-1.5 rounded-lg text-center text-[11px] font-mono font-bold border ${
                      done
                        ? ok
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : 'bg-rose-500/20 border-rose-500 text-rose-300'
                        : 'bg-white/5 border-white/10 text-zinc-400'
                    }`}
                  >
                    {dir === 'D' ? '↓ D' : '↑ U'}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              {result.passed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span
                className={`text-xs font-bold ${
                  result.passed ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {result.passed ? 'Pass! Next level unlocked.' : 'Fail — Try the pattern again.'}
              </span>
            </div>
            {!result.passed && result.errors[0] && (
              <p className="text-[11px] text-rose-300">{result.errors[0]}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setRecordedStrums([]);
                  setResult(null);
                  startTimeRef.current = Date.now();
                }}
                className="px-3 py-1.5 rounded-lg bg-crimson text-white text-[11px] font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry in AR</span>
              </button>
              <button
                type="button"
                onClick={closeHUD}
                className="px-3 py-1.5 rounded-lg bg-white/10 text-zinc-200 text-[11px] font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default ARAssessmentHUD;
