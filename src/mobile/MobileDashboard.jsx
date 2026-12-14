import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  Guitar,
  Bell,
  Video,
  ArrowRight,
  Flame,
  ListMusic,
  GraduationCap,
  ChevronRight,
  Home,
  BookOpen,
  FileMusic,
  Settings as SettingsIcon,
  Zap,
  Volume2,
  CheckCircle2,
  Download,
  Sparkles,
  Pencil,
  Play,
  Pause,
  ArrowLeft,
  Sun,
  Moon,
  Eye,
  RotateCcw,
  X,
} from 'lucide-react';
import chords, { getChordById } from '../data/chords';
import lessons from '../data/lessons';
import { INSTRUMENTS } from '../services/instrumentConfig';
import audioEngine from '../services/audioEngine';
import dataLayer from '../services/dataLayer';
import { getColorBlindPalette } from '../services/colorBlindConfig';
import ChordDiagram from '../components/ChordDiagram';
import {
  MOBILE_SONGS,
  STRUMMING_DRILLS,
  TUNING_OPTIONS,
} from './songsData';
import { useMobileDashboardData } from './useMobileDashboardData';
import { GuitarAssessment } from './GuitarAssessment';

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const INSTRUMENT_SHORT = {
  acoustic: 'Acoustic',
  electric: 'Electric',
};

const MOBILE_INSTRUMENT_IDS = ['acoustic', 'electric'];
const MOBILE_INSTRUMENTS = MOBILE_INSTRUMENT_IDS.map((id) => INSTRUMENTS[id]).filter(Boolean);

function triggerLaunchARSimulator() {
  const buttons = Array.from(
    document.querySelectorAll('nav[aria-label="Primary Navigation"] button')
  );
  const launchBtn = buttons.find((btn) =>
    /launch\s*ar/i.test(btn.textContent || '')
  );
  if (launchBtn) {
    launchBtn.click();
    return true;
  }
  return false;
}

function triggerCoreThemeToggle() {
  const btn = document.querySelector(
    'nav[aria-label="Primary Navigation"] button[aria-label*="Light Mode"], nav[aria-label="Primary Navigation"] button[aria-label*="Dark Mode"]'
  );
  if (btn) btn.click();
}

function triggerCoreColorBlindCycle() {
  const btn = document.querySelector(
    'nav[aria-label="Primary Navigation"] button[title*="Vision Mode"]'
  );
  if (btn) btn.click();
}

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
        checked
          ? 'bg-crimson'
          : 'bg-slate-300 dark:bg-white/15'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform duration-200 shadow ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function MobileDashboard({
  showInstallBanner = false,
  canInstallNatively = false,
  isIOS = false,
  isIOSSafari = false,
  isAndroid = false,
  onInstall,
  onDismissInstall,
  onLaunchSimulator,
  onThemeToggle,
  onColorBlindCycle,
  onCloseDesktopPreview,
}) {
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'play' | 'learn' | 'practice' | 'settings'
  const [learnSubTab, setLearnSubTab] = useState('lessons'); // 'lessons' | 'games'
  const [practiceSubTab, setPracticeSubTab] = useState('songs'); // 'songs' | 'references'
  const [activeSongPlayerId, setActiveSongPlayerId] = useState(null);
  const [songStepIdx, setSongStepIdx] = useState(0);
  const [songAutoPlay, setSongAutoPlay] = useState(false);

  const [showNotifications, setShowNotifications] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [resetToast, setResetToast] = useState(false);

  // Sync theme & color-blind palette with root <html> dataset set by App.jsx
  const [themeMode, setThemeMode] = useState(
    () => document.documentElement.dataset.theme || dataLayer.getSettings()?.theme || 'dark'
  );
  const [cbMode, setCbMode] = useState(
    () => document.documentElement.dataset.cbMode || dataLayer.getSettings()?.colorBlindMode || 'standard'
  );

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setThemeMode(document.documentElement.dataset.theme || 'dark');
      setCbMode(document.documentElement.dataset.cbMode || 'standard');
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-cb-mode'],
    });
    return () => observer.disconnect();
  }, []);

  const initialSettings = useRef(dataLayer.getSettings()).current;
  const [instrumentId, setInstrumentId] = useState(() =>
    MOBILE_INSTRUMENT_IDS.includes(initialSettings?.instrument)
      ? initialSettings.instrument
      : 'acoustic'
  );
  const [volume, setVolume] = useState(initialSettings?.volume ?? 0.85);

  const [selectedChordId, setSelectedChordId] = useState('G');
  const [activeDrillId, setActiveDrillId] = useState('downstroke');
  const [selectedLessonIdx, setSelectedLessonIdx] = useState(0);
  const [lastStrumLabel, setLastStrumLabel] = useState(null);

  const dashboard = useMobileDashboardData();
  const [editName, setEditName] = useState(dashboard.profile.fullName);
  const [editSubtitle, setEditSubtitle] = useState(dashboard.profile.subtitle);

  const cbPalette = getColorBlindPalette(cbMode, themeMode);
  const activeTuning =
    TUNING_OPTIONS.find((t) => t.id === dashboard.preferences.tuningId) ||
    TUNING_OPTIONS[0];

  const ensureAudio = useCallback(async () => {
    if (!audioEngine.isReady) {
      await audioEngine.init();
      audioEngine.loadInstrument(instrumentId);
      audioEngine.setMasterVolume(volume);
    }
  }, [instrumentId, volume]);

  const strumChordWithAudio = useCallback(
    async (chordId, direction = 'down', drillId = null) => {
      await ensureAudio();
      if (chordId === 'MUTED') {
        audioEngine.playMutedStrum(direction, 0.85);
        setLastStrumLabel('Muted "chk"');
        dashboard.recordChordStrum('MUTED', drillId || 'muted-chk');
        return;
      }
      const chordObj = getChordById(chordId) || chords[0];
      if (!chordObj) return;
      const notes = audioEngine.transposeChordNotes(chordObj.strings);
      audioEngine.playStrum(notes, direction, 0.9);
      setLastStrumLabel(`${chordObj.name} (${direction})`);
      dashboard.recordChordStrum(chordObj.id, drillId);
    },
    [ensureAudio, dashboard]
  );

  const activeSongPlayer =
    MOBILE_SONGS.find((s) => s.id === activeSongPlayerId) || null;

  // Melody + chord accompaniment auto-play for active song
  useEffect(() => {
    if (!songAutoPlay || !activeSongPlayer) return undefined;
    const melody = activeSongPlayer.melody;
    if (!Array.isArray(melody) || melody.length === 0) return undefined;

    let cancelled = false;
    let noteIdx = 0;
    let lastStep = -1;
    let timerId = null;

    const scheduleNext = async () => {
      if (cancelled) return;
      if (noteIdx >= melody.length) {
        dashboard.recordSongComplete(activeSongPlayer.id);
        setSongAutoPlay(false);
        setSongStepIdx(0);
        return;
      }

      const item = melody[noteIdx];
      await ensureAudio();
      if (cancelled) return;

      if (item.stepIdx !== lastStep) {
        lastStep = item.stepIdx;
        setSongStepIdx(item.stepIdx);
        const stepChord = activeSongPlayer.steps[item.stepIdx]?.chordId;
        if (stepChord) {
          const chordObj = getChordById(stepChord);
          if (chordObj) {
            const notes = audioEngine.transposeChordNotes(chordObj.strings);
            audioEngine.playStrum(notes, 'down', 0.45);
          }
        }
      }

      audioEngine.playString(5, item.note, 0.92);
      noteIdx += 1;
      timerId = setTimeout(scheduleNext, item.ms);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [songAutoPlay, activeSongPlayer, ensureAudio, dashboard]);

  const handleThemeToggleClick = () => {
    if (typeof onThemeToggle === 'function') {
      onThemeToggle();
    } else {
      triggerCoreThemeToggle();
    }
  };

  const handleColorBlindCycleClick = () => {
    if (typeof onColorBlindCycle === 'function') {
      onColorBlindCycle();
    } else {
      triggerCoreColorBlindCycle();
    }
  };

  const handleOpenSimulator = (options = {}) => {
    try {
      sessionStorage.setItem('armonize_mobile_dashboard_open', '1');
    } catch {
      /* ignore storage errors */
    }
    dashboard.markSimulatorLaunched();
    const launchOpts = {
      chordId: options?.chordId || selectedChordId,
      instrumentId: options?.instrumentId || instrumentId,
      skipOnboarding: Boolean(options?.skipOnboarding),
    };
    if (typeof onLaunchSimulator === 'function') {
      onLaunchSimulator(launchOpts);
    } else {
      triggerLaunchARSimulator();
    }
  };

  const handleCycleTuning = () => {
    const idx = TUNING_OPTIONS.findIndex((t) => t.id === activeTuning.id);
    const next = TUNING_OPTIONS[(idx + 1) % TUNING_OPTIONS.length];
    dashboard.updatePreference('tuningId', next.id);
    try {
      audioEngine.setTuning(next.notes);
    } catch {
      /* ignore if engine uninitialized */
    }
  };

  const handleSelectInstrument = (id) => {
    setInstrumentId(id);
    dataLayer.saveSettings({ instrument: id });
    if (audioEngine.isReady) {
      audioEngine.loadInstrument(id);
    }
  };

  const handleVolumeChange = (nextVol) => {
    setVolume(nextVol);
    dataLayer.saveSettings({ volume: nextVol });
    if (audioEngine.isReady) {
      audioEngine.setMasterVolume(nextVol);
    }
  };

  // Ring geometry for Activities Progress
  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (dashboard.progressPercent / 100) * ringCircumference;

  const remainingForStreak = Math.max(0, 3 - dashboard.streak.todayStrums);
  const streakSubtitle =
    remainingForStreak > 0
      ? `Strum ${remainingForStreak} chord${remainingForStreak === 1 ? '' : 's'} today to ${
          dashboard.streak.days > 0 ? 'keep' : 'start'
        } your streak`
      : 'Daily chord goal complete! Keep it going.';

  const activeLesson = lessons[selectedLessonIdx] || lessons[0];
  const selectedChord = getChordById(selectedChordId) || chords[0];

  const cardSurface =
    'rounded-2xl bg-white/90 dark:bg-zinc-950/80 border border-slate-900/10 dark:border-white/10 backdrop-blur-xl shadow-sm dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]';
  const subSurface =
    'bg-slate-100/90 dark:bg-white/[0.04] border border-slate-900/10 dark:border-white/[0.07]';

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 text-slate-900 dark:bg-[#050508] dark:text-zinc-100 md:bg-black/80 md:backdrop-blur-md md:flex md:items-center md:justify-center md:p-4 font-sans overflow-hidden select-none transition-colors duration-300">
      {onCloseDesktopPreview && (
        <button
          type="button"
          onClick={onCloseDesktopPreview}
          className="hidden md:flex items-center gap-1.5 fixed top-4 right-4 z-50 px-3.5 py-2 rounded-full bg-white/90 dark:bg-zinc-900/90 border border-slate-900/15 dark:border-white/15 text-xs font-bold text-slate-900 dark:text-white shadow-xl hover:border-crimson/60 transition-colors"
        >
          <X className="w-3.5 h-3.5 text-crimson" />
          <span>Back to Web View</span>
        </button>
      )}

      <div className="relative w-full h-[100dvh] md:w-[400px] md:h-[min(840px,calc(100dvh-2rem))] bg-slate-50 text-slate-900 dark:bg-[#050508] dark:text-zinc-100 flex flex-col overflow-hidden md:rounded-[28px] md:border md:border-slate-900/15 md:dark:border-white/15 md:shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        {/* ── Ambient Studio Mesh Lighting (matches Web LandingPage) ── */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
          <div className="absolute -top-36 left-1/2 -translate-x-1/2 w-[520px] h-[340px] bg-gradient-to-b from-crimson/15 via-amber-500/8 dark:from-crimson/22 dark:via-amber-700/10 to-transparent blur-[110px] rounded-full" />
          <div className="absolute bottom-12 -right-28 w-[340px] h-[340px] bg-emerald-500/8 dark:bg-teal-900/15 blur-[110px] rounded-full" />
        </div>

      {/* ── Scrollable Main Content ── */}
      <main className="relative z-10 flex-1 overflow-y-auto px-4 pt-[max(0.9rem,env(safe-area-inset-top))] pb-24 max-w-lg w-full mx-auto space-y-4 no-scrollbar">
        {/* ══════════════ HOME TAB ══════════════ */}
        {activeTab === 'home' && (
          <>
            {/* Top ARmonize Brand Header */}
            <header className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-crimson to-crimson-dark p-[1.5px] shadow-md shadow-crimson/25">
                  <div className="w-full h-full rounded-full bg-white dark:bg-[#09090d] flex items-center justify-center">
                    <Guitar className="w-4 h-4 text-crimson" aria-hidden="true" />
                  </div>
                </div>
                <span className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                  AR<span className="text-crimson">monize</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleThemeToggleClick}
                  aria-label={themeMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${subSurface}`}
                >
                  {themeMode === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowNotifications((v) => !v)}
                  aria-label="Notifications"
                  className={`relative w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white transition-colors ${subSurface}`}
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {remainingForStreak > 0 && dashboard.preferences.streakReminders && (
                    <span className="absolute top-2 right-2.5 w-1.5 h-1.5 rounded-full bg-crimson" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  aria-label="Account Settings"
                  className="w-9 h-9 rounded-full bg-crimson/15 border border-crimson/40 flex items-center justify-center text-xs font-bold tracking-wide text-crimson hover:bg-crimson/25 transition-colors"
                >
                  {dashboard.profile.initials}
                </button>
              </div>
            </header>

            {showNotifications && (
              <div className={`${cardSurface} p-3.5 flex items-start justify-between gap-3`}>
                <div className="text-xs space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-crimson" />
                    <span>Daily Practice Reminder</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-400">
                    {remainingForStreak > 0
                      ? `Strum ${remainingForStreak} more chord${remainingForStreak === 1 ? '' : 's'} to start today's streak.`
                      : 'Today’s 3-chord goal is complete!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNotifications(false)}
                  aria-label="Close notifications"
                  className="p-1 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Welcome Greeting */}
            <section className="pt-0.5">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/80 dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/10 text-[10px] uppercase tracking-[0.16em] font-bold text-slate-600 dark:text-zinc-400 mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>MediaPipe Vision &bull; Tone.js DSP</span>
              </div>
              <h1 className="font-display text-[26px] font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
                Welcome, <span className="text-crimson">{dashboard.profile.firstName}</span>
              </h1>
              <p className="text-[13px] text-slate-600 dark:text-zinc-400 mt-1">
                Hold the Air. Strum real chords with your virtual guitar.
              </p>
            </section>

            {/* Primary Studio Crimson CTA: Open AR Simulator */}
            <button
              type="button"
              onClick={handleOpenSimulator}
              className="w-full rounded-2xl bg-gradient-to-r from-crimson to-crimson-dark p-4 flex items-center justify-between gap-3 text-white shadow-lg shadow-crimson/30 active:scale-[0.985] transition-transform text-left"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-11 h-11 rounded-xl bg-black/20 border border-white/15 flex items-center justify-center shrink-0">
                  <Video className="w-5 h-5 text-white" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-[15px] font-bold text-white leading-snug">
                    Open AR Simulator
                  </div>
                  <div className="text-[12px] font-medium text-white/80 truncate mt-0.5 font-mono">
                    {INSTRUMENT_SHORT[instrumentId] || 'Acoustic'} &bull; {activeTuning.label}
                  </div>
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-white shrink-0" aria-hidden="true" />
            </button>

            {/* Daily Chord Streak Card */}
            <section className={`${cardSurface} p-4 space-y-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      remainingForStreak === 0
                        ? 'bg-crimson/20 text-crimson border border-crimson/40'
                        : `${subSurface} text-slate-500 dark:text-zinc-400`
                    }`}
                  >
                    <Flame className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display text-[14px] font-bold text-slate-900 dark:text-white leading-snug">
                      Daily Chord Streak
                    </h2>
                    <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-snug mt-0.5">
                      {streakSubtitle}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold shrink-0 ${subSurface} text-slate-700 dark:text-zinc-300`}
                >
                  {dashboard.streak.days}d
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 pt-0.5">
                {WEEK_LABELS.map((dayLabel, idx) => {
                  const isToday = idx === dashboard.todayIndex;
                  const isActiveDay = dashboard.streak.weekActiveDays[idx];

                  return (
                    <div key={`${dayLabel}-${idx}`} className="flex flex-col items-center gap-1.5">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                          isActiveDay
                            ? 'bg-crimson/20 border border-crimson text-crimson'
                            : isToday
                              ? 'bg-crimson/10 border border-dashed border-crimson/70 text-crimson'
                              : `${subSurface} text-slate-400 dark:text-zinc-500`
                        }`}
                      >
                        {isToday || isActiveDay ? (
                          <Flame className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <span className="w-1 h-1 rounded-full bg-current" />
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-mono font-semibold ${
                          isToday ? 'text-crimson' : 'text-slate-500 dark:text-zinc-500'
                        }`}
                      >
                        {dayLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Activities Progress Card */}
            <section className={`${cardSurface} p-4 space-y-4`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-[14px] font-bold text-slate-900 dark:text-white leading-snug">
                    Activities Progress
                  </h2>
                  <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5">
                    {dashboard.practiceMinutes}m practice &bull;{' '}
                    {dashboard.sessions.count === 0
                      ? 'No sessions yet'
                      : `${dashboard.sessions.count} session${dashboard.sessions.count === 1 ? '' : 's'}`}
                  </p>
                </div>
                <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-zinc-400">
                  {dashboard.totalDone} / {dashboard.totalTarget} Done
                </span>
              </div>

              <div className="flex items-center gap-5">
                <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                  <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke={themeMode === 'light' ? 'rgba(15,23,42,0.1)' : 'rgba(255,255,255,0.08)'}
                      strokeWidth="8"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={ringRadius}
                      fill="none"
                      stroke={cbPalette.primaryHex}
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {dashboard.progressPercent}%
                  </span>
                </div>

                <div className="flex-1 space-y-2.5 min-w-0">
                  {[
                    { label: 'Strumming', done: dashboard.strummingDone, total: 5 },
                    { label: 'Chords', done: dashboard.chordsDone, total: 4 },
                    { label: 'Songs', done: dashboard.songsDone, total: 3 },
                  ].map((item) => {
                    const pct = Math.round((item.done / item.total) * 100);
                    return (
                      <div key={item.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-700 dark:text-zinc-300 font-medium">
                            {item.label}
                          </span>
                          <span className="text-slate-500 dark:text-zinc-400 font-mono">
                            {item.done}/{item.total}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-crimson transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Quick Access */}
            <section className="space-y-2.5 pt-1">
              <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white">
                Quick Access
              </h2>

              <button
                type="button"
                onClick={() => {
                  setPracticeSubTab('songs');
                  setActiveTab('practice');
                }}
                className={`w-full ${cardSurface} p-3.5 flex items-center justify-between gap-3 hover:border-crimson/40 active:scale-[0.99] transition-all text-left`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-crimson/15 border border-crimson/25 flex items-center justify-center shrink-0">
                    <ListMusic className="w-5 h-5 text-crimson" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                      Strum Songs by Chords
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
                      Happy Birthday, Twinkle Star &amp; more
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('learn')}
                className={`w-full ${cardSurface} p-3.5 flex items-center justify-between gap-3 hover:border-crimson/40 active:scale-[0.99] transition-all text-left`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                      Guided Guitar Lessons
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400 truncate">
                      Open chords, minors, 7ths &amp; barre drills
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
              </button>
            </section>

            {/* Compact PWA Install Card */}
            {showInstallBanner && (
              <div className={`${cardSurface} !border-crimson/40 p-3 flex items-center justify-between gap-2.5`}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src="/icons/icon-192.png"
                    alt="ARmonize App"
                    className="w-9 h-9 rounded-xl border border-white/15 shrink-0 bg-black object-cover"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      Install ARmonize App
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-zinc-400 leading-tight">
                      {canInstallNatively
                        ? 'Add to Home Screen for fullscreen AR & offline use'
                        : isIOS
                          ? isIOSSafari
                            ? 'Tap Share -> Add to Home Screen'
                            : 'Open in Safari -> Add to Home Screen'
                          : isAndroid
                            ? 'Tap menu (⋮) -> Add to Home screen'
                            : 'Save for fullscreen mobile play'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {canInstallNatively && (
                    <button
                      type="button"
                      onClick={onInstall}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-crimson text-white text-[11px] font-bold shadow-md shadow-crimson/30"
                    >
                      <Download className="w-3 h-3" />
                      <span>Install</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onDismissInstall}
                    aria-label="Dismiss install prompt"
                    className="p-1.5 text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* ══════════════ PLAY TAB ══════════════ */}
        {activeTab === 'play' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-[22px] font-bold text-slate-950 dark:text-white">
                  Play Guitar
                </h1>
                <p className="text-xs text-slate-600 dark:text-zinc-400">
                  Strum chords on touch or open the AR Camera
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenSimulator}
                className="px-3.5 py-2 rounded-xl bg-crimson text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-md shadow-crimson/30"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Launch AR</span>
              </button>
            </div>

            {/* Acoustic / Electric Guitar Selector */}
            <div className={`${cardSurface} p-1 grid grid-cols-2 gap-1`}>
              {MOBILE_INSTRUMENTS.map((inst) => {
                const active = inst.id === instrumentId;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => handleSelectInstrument(inst.id)}
                    className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-crimson text-white shadow-md shadow-crimson/30'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {inst.id === 'electric' ? (
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Guitar className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{inst.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {chords.slice(0, 12).map((c) => {
                const active = c.id === selectedChordId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedChordId(c.id);
                      strumChordWithAudio(c.id, 'down', activeDrillId);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border shrink-0 transition-colors ${
                      active
                        ? 'bg-crimson border-crimson text-white shadow-md shadow-crimson/30'
                        : `${subSurface} text-slate-700 dark:text-zinc-300`
                    }`}
                  >
                    {c.id}
                  </button>
                );
              })}
            </div>

            <div className={`${cardSurface} p-4 flex flex-col items-center gap-3`}>
              <ChordDiagram
                chord={selectedChord}
                size="md"
                colorBlindMode={cbMode}
                theme={themeMode}
                className="!bg-transparent !border-0 !shadow-none !p-0"
              />
              {selectedChord?.tip && (
                <p className="text-[11px] text-slate-600 dark:text-zinc-400 text-center leading-relaxed">
                  {selectedChord.tip}
                </p>
              )}
              {lastStrumLabel && (
                <div className="text-[11px] font-mono text-crimson font-semibold">
                  Played: {lastStrumLabel}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2 w-full pt-1">
                <button
                  type="button"
                  onClick={() => strumChordWithAudio(selectedChordId, 'down', 'downstroke')}
                  className="py-2.5 rounded-xl bg-crimson text-white font-bold text-xs flex items-center justify-center gap-1 shadow-md shadow-crimson/30 active:scale-95 transition-transform"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Strum ↓</span>
                </button>
                <button
                  type="button"
                  onClick={() => strumChordWithAudio(selectedChordId, 'up', 'upstroke')}
                  className={`py-2.5 rounded-xl font-bold text-xs active:scale-95 transition-transform ${subSurface} text-slate-900 dark:text-white`}
                >
                  Strum ↑
                </button>
                <button
                  type="button"
                  onClick={() => strumChordWithAudio('MUTED', 'down', 'muted-chk')}
                  className={`py-2.5 rounded-xl font-semibold text-xs active:scale-95 transition-transform ${subSurface} text-slate-700 dark:text-zinc-300`}
                >
                  Mute Chk
                </button>
              </div>
            </div>

            <div className={`${cardSurface} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono">
                  Strumming Drills ({dashboard.activities.strummingIds.length}/{STRUMMING_DRILLS.length})
                </h2>
                <span className="text-[10px] text-slate-500 dark:text-zinc-400">
                  Tap to practice
                </span>
              </div>
              <div className="space-y-2">
                {STRUMMING_DRILLS.map((drill) => {
                  const done = dashboard.activities.strummingIds.includes(drill.id);
                  return (
                    <button
                      key={drill.id}
                      type="button"
                      onClick={() => {
                        setActiveDrillId(drill.id);
                        dashboard.recordDrillComplete(drill.id);
                        strumChordWithAudio(
                          drill.id === 'muted-chk' ? 'MUTED' : selectedChordId,
                          drill.id === 'upstroke' ? 'up' : 'down',
                          drill.id
                        );
                      }}
                      className={`w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-left ${subSurface}`}
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {drill.label}
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-zinc-400">
                          {drill.hint}
                        </div>
                      </div>
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          done ? 'text-emerald-500' : 'text-slate-400 dark:text-zinc-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ══════════════ LEARN TAB ══════════════ */}
        {activeTab === 'learn' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-[22px] font-bold text-slate-950 dark:text-white">
                Learn &amp; Assessment
              </h1>
              <span className={`px-3 py-1 rounded-full text-[11px] font-mono font-semibold ${subSurface} text-slate-700 dark:text-zinc-300`}>
                {learnSubTab === 'lessons' ? `${lessons.length} Lessons` : '6 Questions'}
              </span>
            </div>

            {/* Segmented Control: Lessons | Assessment */}
            <div className={`${cardSurface} p-1 grid grid-cols-2 gap-1`}>
              <button
                type="button"
                onClick={() => setLearnSubTab('lessons')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
                  learnSubTab === 'lessons'
                    ? 'bg-crimson text-white shadow-md shadow-crimson/30'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Guided Lessons
              </button>
              <button
                type="button"
                onClick={() => setLearnSubTab('games')}
                className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
                  learnSubTab === 'games'
                    ? 'bg-crimson text-white shadow-md shadow-crimson/30'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Assessment
              </button>
            </div>

            {learnSubTab === 'games' && (
              <GuitarAssessment
                onStrumChord={strumChordWithAudio}
                onLaunchARAssessment={(task) =>
                  handleOpenSimulator({
                    chordId: task?.chordId,
                    instrumentId,
                    skipOnboarding: true,
                  })
                }
                cbMode={cbMode}
                themeMode={themeMode}
                cardSurface={cardSurface}
                subSurface={subSurface}
              />
            )}

            {learnSubTab === 'lessons' && (
            <div className="space-y-2.5">
              {lessons.map((lesson, idx) => {
                const isSelected = idx === selectedLessonIdx;
                return (
                  <div
                    key={lesson.id}
                    className={`${cardSurface} p-3.5 transition-colors ${
                      isSelected ? '!border-crimson/60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedLessonIdx(idx)}
                      className="w-full flex items-center justify-between gap-2 text-left"
                    >
                      <div>
                        <div className="text-[13px] font-bold text-slate-900 dark:text-white">
                          {lesson.title}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5 font-mono">
                          {lesson.chords.join(' • ')}
                        </div>
                      </div>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${subSurface} text-slate-700 dark:text-zinc-300`}>
                        Lv.{lesson.difficulty}
                      </span>
                    </button>

                    {isSelected && (
                      <div className="mt-3 pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                        <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
                          {lesson.description}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {lesson.chords.map((cid) => (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => {
                                setSelectedChordId(cid);
                                strumChordWithAudio(cid, 'down', 'chord-switch');
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${subSurface} text-slate-900 dark:text-white`}
                            >
                              <Volume2 className="w-3 h-3 text-crimson" />
                              <span>{cid}</span>
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={handleOpenSimulator}
                          className="w-full py-2.5 rounded-xl bg-crimson text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-crimson/30"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Practice {activeLesson.title} in AR</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* ══════════════ PRACTICE & SONGS TAB ══════════════ */}
        {activeTab === 'practice' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-[22px] font-bold tracking-tight text-slate-950 dark:text-white">
                Practice &amp; Songs
              </h1>
              <span className={`px-3 py-1 rounded-full text-[11px] font-mono font-semibold ${subSurface} text-slate-700 dark:text-zinc-300`}>
                {MOBILE_SONGS.length} Songs
              </span>
            </div>

            {/* Segmented Control: Strum Songs | References */}
            <div className={`${cardSurface} p-1 grid grid-cols-2 gap-1`}>
              <button
                type="button"
                onClick={() => {
                  setPracticeSubTab('songs');
                  setSongAutoPlay(false);
                }}
                className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
                  practiceSubTab === 'songs'
                    ? 'bg-crimson text-white shadow-md shadow-crimson/30'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Strum Songs
              </button>
              <button
                type="button"
                onClick={() => {
                  setPracticeSubTab('references');
                  setSongAutoPlay(false);
                }}
                className={`py-2.5 rounded-xl text-xs font-bold transition-colors ${
                  practiceSubTab === 'references'
                    ? 'bg-crimson text-white shadow-md shadow-crimson/30'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                References
              </button>
            </div>

            {practiceSubTab === 'songs' && !activeSongPlayer && (
              <div className="space-y-3.5">
                {MOBILE_SONGS.map((song) => {
                  const btnClass =
                    song.buttonVariant === 'primary'
                      ? 'bg-crimson hover:opacity-90 text-white shadow-crimson/30'
                      : song.buttonVariant === 'amber'
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/25';

                  return (
                    <article key={song.id} className={`${cardSurface} p-4 space-y-3.5`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-display text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                            {song.title}
                          </h2>
                          <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5 font-mono">
                            {song.subtitle}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold shrink-0 ${subSurface} text-slate-700 dark:text-zinc-300`}>
                          {song.strumPattern}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {song.progression.map((chordId, idx) => (
                          <React.Fragment key={`${song.id}-${chordId}-${idx}`}>
                            <button
                              type="button"
                              onClick={() => strumChordWithAudio(chordId, 'down')}
                              className={`w-9 h-8 rounded-lg text-xs font-bold flex items-center justify-center hover:border-crimson/60 active:scale-95 transition-all ${subSurface} text-slate-900 dark:text-white`}
                            >
                              {chordId}
                            </button>
                            {idx < song.progression.length - 1 && (
                              <span className="text-xs text-slate-400 dark:text-zinc-500">&rarr;</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {song.badgeText}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSongPlayerId(song.id);
                            setSongStepIdx(0);
                            setSongAutoPlay(false);
                            strumChordWithAudio(song.steps[0].chordId, 'down', 'alt-strum');
                          }}
                          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-transform ${btnClass}`}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          <span>Strum Song</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {practiceSubTab === 'songs' && activeSongPlayer && (
              <div className={`${cardSurface} p-4 space-y-4`}>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSongAutoPlay(false);
                      setActiveSongPlayerId(null);
                    }}
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>All Songs</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await ensureAudio();
                      setSongAutoPlay((v) => !v);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-crimson text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-crimson/30"
                  >
                    {songAutoPlay ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause Loop</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Auto Strum</span>
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {activeSongPlayer.title}
                  </h2>
                  <p className="text-[11px] font-mono text-slate-600 dark:text-zinc-400">
                    {activeSongPlayer.subtitle} &bull; {activeSongPlayer.strumPattern}
                  </p>
                </div>

                <div className="flex justify-center">
                  <ChordDiagram
                    chord={
                      getChordById(
                        activeSongPlayer.steps[songStepIdx]?.chordId || 'G'
                      ) || chords[0]
                    }
                    size="sm"
                    colorBlindMode={cbMode}
                    theme={themeMode}
                  />
                </div>

                <div className="space-y-2">
                  {activeSongPlayer.steps.map((step, idx) => {
                    const isCurrent = idx === songStepIdx;
                    return (
                      <button
                        key={`${activeSongPlayer.id}-step-${idx}`}
                        type="button"
                        onClick={() => {
                          strumChordWithAudio(step.chordId, 'down', 'alt-strum');
                          if (idx + 1 >= activeSongPlayer.steps.length) {
                            dashboard.recordSongComplete(activeSongPlayer.id);
                            setSongStepIdx(0);
                          } else {
                            setSongStepIdx(idx + 1);
                          }
                        }}
                        className={`w-full rounded-xl px-3 py-2.5 flex items-center justify-between gap-3 border text-left transition-all ${
                          isCurrent
                            ? 'bg-crimson/15 border-crimson text-slate-950 dark:text-white'
                            : `${subSurface} text-slate-700 dark:text-zinc-300`
                        }`}
                      >
                        <span className="text-xs font-medium">{step.lyric}</span>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 ${
                            isCurrent
                              ? 'bg-crimson text-white'
                              : 'bg-slate-200 dark:bg-white/10 text-slate-900 dark:text-white'
                          }`}
                        >
                          {step.chordId}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {practiceSubTab === 'references' && (
              <div className="space-y-3">
                <div className={`${cardSurface} p-4 space-y-2`}>
                  <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider font-mono">
                    Strum Notation Guide
                  </div>
                  <div className="text-xs text-slate-600 dark:text-zinc-400 space-y-1">
                    <div>
                      <span className="font-mono font-bold text-crimson">D</span> = Downstroke
                      (Low E &rarr; High e)
                    </div>
                    <div>
                      <span className="font-mono font-bold text-emerald-500">U</span> = Upstroke
                      (High e &rarr; Low E)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {chords.slice(0, 10).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => strumChordWithAudio(c.id, 'down')}
                      className={`${cardSurface} p-3 flex flex-col items-center hover:border-crimson/50 active:scale-[0.98] transition-all`}
                    >
                      <ChordDiagram
                        chord={c}
                        size="sm"
                        colorBlindMode={cbMode}
                        theme={themeMode}
                        className="!bg-transparent !border-0 !shadow-none !p-0 w-full"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════ SETTINGS TAB ══════════════ */}
        {activeTab === 'settings' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="font-display text-[22px] font-bold tracking-tight text-slate-950 dark:text-white">
                Settings
              </h1>
              <span className={`px-3 py-1 rounded-full text-[11px] font-mono font-semibold ${subSurface} text-slate-700 dark:text-zinc-300`}>
                Studio
              </span>
            </div>

            {/* Profile Card */}
            <section className={`${cardSurface} p-4 space-y-3`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-crimson to-crimson-dark flex items-center justify-center text-lg font-bold text-white shadow-md shadow-crimson/25 shrink-0">
                    {dashboard.profile.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-[15px] font-bold text-slate-900 dark:text-white truncate">
                      {dashboard.profile.fullName}
                    </div>
                    <div className="text-[11px] font-semibold text-crimson truncate mt-0.5">
                      {dashboard.profile.subtitle}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEditingProfile((v) => !v)}
                  aria-label="Edit Profile"
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white shrink-0 ${subSurface}`}
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {editingProfile && (
                <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2.5">
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Display Name"
                    className={`w-full rounded-xl px-3 py-2 text-xs ${subSurface} text-slate-900 dark:text-white`}
                  />
                  <input
                    type="text"
                    value={editSubtitle}
                    onChange={(e) => setEditSubtitle(e.target.value)}
                    placeholder="Role / Subtitle"
                    className={`w-full rounded-xl px-3 py-2 text-xs ${subSurface} text-slate-900 dark:text-white`}
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProfile(false)}
                      className={`px-3 py-1.5 rounded-lg text-xs ${subSurface}`}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        dashboard.updateProfile({
                          fullName: editName,
                          subtitle: editSubtitle,
                        });
                        setEditingProfile(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-crimson text-xs font-bold text-white"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* VIRTUAL GUITAR & CAMERA */}
            <section className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 px-1 font-mono">
                Virtual Guitar &amp; Camera
              </h2>
              <div className={`${cardSurface} divide-y divide-slate-900/10 dark:divide-white/[0.06]`}>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                      Virtual Guitar Overlay
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5">
                      Show 6-string fretboard when camera opens.
                    </div>
                  </div>
                  <ToggleSwitch
                    label="Virtual Guitar Overlay"
                    checked={dashboard.preferences.virtualGuitarOverlay}
                    onChange={(val) =>
                      dashboard.updatePreference('virtualGuitarOverlay', val)
                    }
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    Mirror AR Camera
                  </div>
                  <ToggleSwitch
                    label="Mirror AR Camera"
                    checked={dashboard.preferences.mirrorArCamera}
                    onChange={(val) =>
                      dashboard.updatePreference('mirrorArCamera', val)
                    }
                  />
                </div>

                <button
                  type="button"
                  onClick={handleCycleTuning}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left"
                >
                  <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    Guitar Tuning
                  </span>
                  <span className="text-xs font-mono font-semibold text-crimson">
                    {activeTuning.label}
                  </span>
                </button>

                <div className="p-4 space-y-2.5">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    Guitar Type
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {MOBILE_INSTRUMENTS.map((inst) => {
                      const active = inst.id === instrumentId;
                      return (
                        <button
                          key={inst.id}
                          type="button"
                          onClick={() => handleSelectInstrument(inst.id)}
                          className={`px-3 py-2 rounded-xl text-xs font-semibold border text-left flex items-center gap-2 transition-colors ${
                            active
                              ? 'bg-crimson/15 border-crimson text-crimson'
                              : `${subSurface} text-slate-700 dark:text-zinc-300`
                          }`}
                        >
                          {inst.id === 'electric' ? (
                            <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <Guitar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{inst.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-slate-600 dark:text-zinc-400">Master Volume</span>
                      <span className="font-mono text-slate-600 dark:text-zinc-400">
                        {Math.round(volume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      className="w-full accent-crimson"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* APPEARANCE & ACCESSIBILITY */}
            <section className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 px-1 font-mono">
                Appearance &amp; Accessibility
              </h2>
              <div className={`${cardSurface} divide-y divide-slate-900/10 dark:divide-white/[0.06]`}>
                <button
                  type="button"
                  onClick={handleThemeToggleClick}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left"
                >
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                    {themeMode === 'dark' ? (
                      <Moon className="w-4 h-4 text-crimson" />
                    ) : (
                      <Sun className="w-4 h-4 text-amber-500" />
                    )}
                    <span>Studio Theme</span>
                  </span>
                  <span className="text-xs font-mono uppercase text-slate-500 dark:text-zinc-400">
                    {themeMode}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleColorBlindCycleClick}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left"
                >
                  <span className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
                    <Eye className="w-4 h-4 text-crimson" />
                    <span>Vision Mode</span>
                  </span>
                  <span className="text-xs font-mono text-crimson font-semibold">
                    {cbPalette.shortLabel}
                  </span>
                </button>
              </div>
            </section>

            {/* STREAK & NOTIFICATIONS */}
            <section className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 px-1 font-mono">
                Streak &amp; Notifications
              </h2>
              <div className={`${cardSurface} divide-y divide-slate-900/10 dark:divide-white/[0.06]`}>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                      Daily Chord Streak Reminders
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5">
                      Alert if today&apos;s 3-chord drill isn&apos;t done.
                    </div>
                  </div>
                  <ToggleSwitch
                    label="Daily Chord Streak Reminders"
                    checked={dashboard.preferences.streakReminders}
                    onChange={(val) =>
                      dashboard.updatePreference('streakReminders', val)
                    }
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="text-[13px] font-semibold text-slate-900 dark:text-white">
                    Lesson Progress Alerts
                  </div>
                  <ToggleSwitch
                    label="Lesson Progress Alerts"
                    checked={dashboard.preferences.lessonAlerts}
                    onChange={(val) =>
                      dashboard.updatePreference('lessonAlerts', val)
                    }
                  />
                </div>
              </div>
            </section>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  dashboard.resetProgress();
                  setResetToast(true);
                  setTimeout(() => setResetToast(false), 3000);
                }}
                className="w-full py-3.5 rounded-2xl bg-crimson hover:opacity-90 text-white text-sm font-bold shadow-lg shadow-crimson/30 active:scale-[0.99] transition-all flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Session &amp; Progress</span>
              </button>
              {resetToast && (
                <p className="text-center text-[11px] text-slate-600 dark:text-zinc-400">
                  Progress reset for this session.
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ── Fixed Bottom Navigation Bar ── */}
      <nav
        aria-label="Mobile Dashboard Navigation"
        className="relative z-10 shrink-0 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-xl border-t border-slate-900/10 dark:border-white/10 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-lg mx-auto grid grid-cols-5">
          {[
            { id: 'home', label: 'Home', icon: Home },
            { id: 'play', label: 'Play', icon: Video },
            { id: 'learn', label: 'Learn', icon: BookOpen },
            { id: 'practice', label: 'Practice', icon: FileMusic },
            { id: 'settings', label: 'Settings', icon: SettingsIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl transition-colors ${
                  active
                    ? 'text-crimson'
                    : 'text-slate-500 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-zinc-200'
                }`}
              >
                {active && (
                  <span className="absolute top-0 w-6 h-0.5 rounded-full bg-crimson" />
                )}
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="text-[10px] font-semibold tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
      </div>
    </div>
  );
}

export default MobileDashboard;
